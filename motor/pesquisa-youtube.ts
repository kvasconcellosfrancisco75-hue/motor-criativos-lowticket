/**
 * Pesquisa de voz do cliente no YouTube: busca a palavra-chave do nicho ordenada por popularidade,
 * fica só com vídeos que performaram em canais pequenos e coleta os comentários deles.
 *
 *   npm run pesquisa-youtube                                   # usa pesquisa/youtube.json
 *   npm run pesquisa-youtube -- --termo "outra palavra" --saida pasta
 *   [--config arquivo.json] [--min-visualizacoes 10000] [--max-inscritos 100000] [--videos 7]
 *   [--de-arquivo videos.json]                                 # refaz o filtro sem nova busca (sem custo)
 *
 * Roda dois Actors do Apify na sua conta (cobrança por resultado):
 *   1. streamers/youtube-scraper: busca + dados do vídeo e do canal (visualizações, curtidas, inscritos)
 *   2. streamers/youtube-comments-scraper: comentários dos vídeos escolhidos
 * Veja docs/pesquisa-youtube.md.
 */
import fs from "node:fs";
import path from "node:path";
import { ApifyClient } from "apify-client";
import { args, lerJSON, salvarJSON } from "./util";

const a = args();
const cfg = lerJSON(path.resolve(a.config ?? "pesquisa/youtube.json"));
const termo: string = a.termo ?? cfg.termo;
const minViews = Number(a["min-visualizacoes"] ?? cfg.min_visualizacoes ?? 10000);
const maxInscritos = Number(a["max-inscritos"] ?? cfg.max_inscritos_do_canal ?? 100000);
const minEng = Number(a["min-engajamento"] ?? cfg.min_engajamento ?? 0);
const nVideos = Number(a.videos ?? cfg.videos ?? 7);
const nBusca = Number(a.busca ?? cfg.resultados_da_busca ?? 150);
const nComent = Number(a.comentarios ?? cfg.comentarios_por_video ?? 60);
const teto = Number(cfg.teto_custo_usd ?? 2);
const dia = new Date().toISOString().slice(0, 10);
const slug = termo.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
const saida = path.resolve(a.saida ?? path.join("saida", "pesquisa-youtube", `${slug}-${dia}`));

const client = new ApifyClient({ token: process.env.APIFY_TOKEN ?? "injetado-pelo-ambiente" });

async function rodar(actor: string, input: any, maxItems: number) {
  console.log(`\n${actor}: até ${maxItems} itens (teto US$ ${teto.toFixed(2)})...`);
  const run = await client.actor(actor).call(input, { maxItems, maxTotalChargeUsd: teto } as any);
  if (run.status !== "SUCCEEDED") console.log(`  terminou com status ${run.status}; seguindo com o que foi coletado.`);
  const { items } = await client.dataset(run.defaultDatasetId).listItems({ clean: true });
  console.log(`  ${items.length} itens (custo: US$ ${Number((run as any).usageTotalUsd ?? 0).toFixed(2)}).`);
  return items as any[];
}

const num = (v: any) => (v == null || v === "" ? NaN : Number(v));

(async () => {
  fs.mkdirSync(saida, { recursive: true });

  // 1. Busca por popularidade
  let brutos: any[];
  if (a["de-arquivo"]) brutos = lerJSON(path.resolve(a["de-arquivo"]));
  else {
    brutos = await rodar(
      "streamers/youtube-scraper",
      {
        searchQueries: [termo],
        sortingOrder: cfg.ordenacao ?? "views",
        maxResults: nBusca,
        maxResultsShorts: cfg.incluir_shorts ? nBusca : 0,
        maxResultStreams: 0,
      },
      nBusca + (cfg.incluir_shorts ? nBusca : 0),
    );
    salvarJSON(path.join(saida, "videos-brutos.json"), brutos);
  }

  // 2. Filtro: visualizações mínimas, canal pequeno, engajamento
  const videos = brutos
    .map((v) => {
      const views = num(v.viewCount);
      const likes = num(v.likes);
      const coment = num(v.commentsCount);
      const eng = views > 0 ? ((isNaN(likes) ? 0 : likes) + (isNaN(coment) ? 0 : coment)) / views : NaN;
      return {
        url: v.url,
        titulo: v.title,
        canal: v.channelName,
        canal_url: v.channelUrl,
        inscritos: num(v.numberOfSubscribers),
        visualizacoes: views,
        curtidas: likes,
        comentarios: coment,
        engajamento: eng,
        views_por_inscrito: num(v.numberOfSubscribers) > 0 ? views / num(v.numberOfSubscribers) : NaN,
        data: v.date,
        duracao: v.duration,
      };
    })
    .filter((v) => v.url);

  const motivo = (v: any) =>
    isNaN(v.visualizacoes) ? "sem visualizações"
    : v.visualizacoes < minViews ? "poucas visualizações"
    : isNaN(v.inscritos) ? "inscritos ocultos"
    : v.inscritos > maxInscritos ? "canal grande"
    : !(v.comentarios > 0) ? "sem comentários"
    : v.engajamento < minEng ? "engajamento baixo"
    : "";
  const aprovados = videos.filter((v) => !motivo(v)).sort((x, y) => y.engajamento - x.engajamento);
  const escolhidos: any[] = [];
  const canais = new Set<string>();
  for (const v of aprovados) {
    if (cfg.um_video_por_canal !== false && canais.has(v.canal)) continue;
    canais.add(v.canal);
    escolhidos.push(v);
    if (escolhidos.length >= nVideos) break;
  }

  const contagem: Record<string, number> = {};
  for (const v of videos) { const m = motivo(v) || "aprovado"; contagem[m] = (contagem[m] ?? 0) + 1; }
  console.log(`\nFiltro (${videos.length} vídeos da busca):`, contagem);
  console.log(`Escolhidos (${escolhidos.length}), por engajamento:`);
  for (const v of escolhidos)
    console.log(`  ${(v.engajamento * 100).toFixed(1)}% | ${v.visualizacoes} views | ${v.inscritos} inscritos | ${v.canal} | ${v.titulo}`);
  salvarJSON(path.join(saida, "videos-escolhidos.json"), { termo, criterios: { minViews, maxInscritos, minEng }, contagem, escolhidos });
  if (!escolhidos.length || a["sem-comentarios"]) return;

  // 3. Comentários
  const coments = await rodar(
    "streamers/youtube-comments-scraper",
    { startUrls: escolhidos.map((v) => ({ url: v.url })), maxComments: nComent, commentsSortBy: "0" },
    escolhidos.length * nComent,
  );
  const porVideo = escolhidos.map((v) => ({
    ...v,
    // Fica fora o que o próprio canal escreveu (respostas e comentário fixado com link de venda).
    // O autor não é guardado: a pesquisa usa o texto, não a pessoa.
    textos: coments
      .filter((c) => c.videoId === new URL(v.url).searchParams.get("v") && !c.authorIsChannelOwner)
      .map((c) => ({ texto: c.comment, curtidas: c.voteCount, resposta: c.type === "reply" || !!c.replyToCid })),
  }));
  salvarJSON(path.join(saida, "comentarios.json"), porVideo);
  console.log(`\nSalvo em ${saida}`);
})().catch((e) => { console.error(e.message ?? e); process.exit(1); });
