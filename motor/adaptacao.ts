/**
 * Critério "Adaptação para low ticket" (radar/criterio-adaptacao.md).
 *
 * Pergunta central: a dor desta oferta pode ser resolvida, em parte, com um produto digital barato?
 * Vale para ofertas nutra (suplemento ou produto de saúde e beleza) e para ofertas mais caras que a faixa low ticket.
 * Seis itens, 1 ponto cada, só com evidência encontrada no texto (anúncios e página de vendas).
 * Item sem evidência vale 0 e fica "não verificado". 5 ou 6: testar · 3 ou 4: ajustar · 0 a 2: descartar.
 *
 * As evidências são trechos achados por regras de texto, não leitura humana: servem para conferir, não para copiar.
 */

const sem = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Dores (sem acento, minúsculas). A 1ª que mais aparece nos textos da oferta é a dor principal. */
export const DORES: [string, RegExp][] = [
  ["Sono e insónia", /\b(insonia|dormir|noites? mal dormidas?|acorda(r)? (de|a|durante a) noite|sono profundo|qualidade do sono)\b/],
  ["Emagrecimento", /\b(emagrec\w*|perder peso|perda de peso|gordura (abdominal|localizada|teimosa)|queimar gordura|barriga|quilos a menos|kg a menos|celulite|metabolismo)\b/],
  ["Cabelo", /\b(queda de cabelo|queda capilar|calvicie|cabelos? (ralo|fino|fraco|quebradico)s?|crescimento capilar|alopecia)\b/],
  ["Pele e anti-idade", /\b(rugas|manchas (na pele|no rosto|escuras)|flacidez|pele (seca|oleosa|madura|flacida)|acne|espinhas|anti-?idade|antienvelhecimento|colageno|colagenio|olheiras)\b/],
  ["Energia e cansaço", /\b(cansaco|fadiga|falta de energia|mais energia|sem energia|disposicao|esgotad[oa])\b/],
  ["Articulações e dores", /\b(dor(es)? (nas|no|na|de) (costas|joelhos?|articulac\w*|coluna|ombros?|lombar)|articulac\w*|artrose|artrite|ciatic[oa]|dores? cronicas?|fibromialgia|tendinite)\b/],
  ["Ansiedade e stress", /\b(ansiedade|ansios[oa]|stress|estresse|crises? de panico|nervosismo|esgotamento)\b/],
  ["Digestão e intestino", /\b(intestino|prisao de ventre|gases|inchaco|barriga inchada|digestao|azia|refluxo|figado gordo|flora intestinal)\b/],
  ["Menopausa", /\b(menopausa|afrontamentos|ondas de calor|calores da menopausa)\b/],
  ["Diabetes e glicemia", /\b(diabet\w*|glicemia|acucar no sangue|glicose|resistencia a insulina)\b/],
  ["Colesterol e tensão", /\b(colesterol|tensao alta|pressao alta|hipertens\w*|triglicerideos)\b/],
  ["Próstata", /\b(prostata|urinar (de|a|durante a) noite)\b/],
  ["Libido e desempenho", /\b(libido|desempenho sexual|disfuncao eretil|erecao|impotencia)\b/],
  ["Memória e foco", /\b(perda de memoria|memoria fraca|falhas de memoria|falta de foco|falta de concentracao|esquecimentos?|nevoa mental)\b/],
  ["Visão", /\b(visao|vista cansada|catarata|olhos cansados)\b/],
  ["Circulação e varizes", /\b(varizes|ma circulacao|pernas pesadas|pernas inchadas)\b/],
  ["Unhas e fungos", /\b(fungos?|micose|onicomicose|unhas? (amarelad|fraca|encravad)\w*)\b/],
  ["Imunidade", /\b(imunidade|sistema imunitario|sistema imunologico|defesas do organismo)\b/],
];

/** Sinais de produto nutra (suplemento, cosmético) na página. Precisa de 2 diferentes, ou 1 se a página já for de produto físico. */
const NUTRA = /\b(suplementos?|capsulas?|frascos?|potes?|gomas?|gotas|colageno|colagenio|serum|comprimidos|anvisa|infarmed|po soluvel|saquetas?|saches?|formula natural|100% natural)\b/g;

export function nutraDe(texto: string, fisico: boolean): string[] | undefined {
  const achados = [...new Set([...sem(texto).matchAll(NUTRA)].map((m) => m[1]))];
  return achados.length >= 2 || (fisico && achados.length >= 1) ? achados.slice(0, 5) : undefined;
}

/** Dor principal: a que aparece em mais textos (anúncios e página). */
export function dorDe(textos: string[]): string | undefined {
  const cont = new Map<string, number>();
  for (const t of textos) {
    const s = sem(t);
    for (const [nome, re] of DORES) if (re.test(s)) cont.set(nome, (cont.get(nome) ?? 0) + 1);
  }
  return [...cont.entries()].sort((p, q) => q[1] - p[1])[0]?.[0];
}

export const reDor = (nome: string) => DORES.find(([n]) => n === nome)?.[1];

const RESULTADO = /\b(dormir|durma|emagrec\w*|perder|perca|eliminar|elimine|acabar com|acabe com|reduz\w*|recuper\w*|alivi\w*|livre d[aeo]s?|sem dor(es)?|crescer|fortalec\w*|rejuvenesc\w*|controla\w*|melhora\w*|regula\w*|aumenta\w*|voltar a|nunca mais|adeus|diga adeus|desinch\w*|firm\w*)\b/;
const NUM = "(1|2|3|4|5|6|7|um|uma|dois|duas|tres|quatro|cinco|seis|sete)";
const NUMEROS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7 };
const RAPIDO = new RegExp(
  `\\b(?:(?:em|nos primeiros|apos|depois de|logo nos primeiros|a partir do)\\s+${NUM}\\s+dias|primeir[ao]s? (?:noite|semana|dose|toma|aplicacao|uso)|(?:ja|logo) (?:na|nesta|esta) (?:primeira )?noite|no primeiro dia|em (\\d{1,3}) (?:minutos|horas))\\b`,
  "g",
);
/** Antes do prazo: garantia, entrega ou envio não são resultado. */
const NAO_RESULTADO = /(garantia|devol|reembols|prazo|entrega|envio|receb|chega|portes|frete|enviamos|acesso|suporte|teste)\W*(\w+\W+){0,3}$/;
const BLOQUEIO = /\b(mentoria|consultoria|consultas? (individua\w*|online|presencia\w*)|atendimento individual|sessao individual|sessoes individuais|turma|inscricoes|lancamento|vagas limitadas|ao vivo|imersao|evento presencial|agende)\b/;
const DIGITAL = /\b(acesso imediato|download|descarreg\w*|pdf|aplicativo|app|videoaulas?|curso online|area de membros)\b/;

export type Tipo = "nutra" | "produto físico" | "mais cara";
export type Item = { item: string; ok: boolean; evidencia: string };
export type Adaptacao = { dor?: string; tipo: Tipo; nota: number; decisao: "Testar" | "Ajustar" | "Descartar"; itens: Item[] };

const frases = (t: string) => t.split(/(?<=[.!?])\s+|\n+/).map((x) => x.replace(/\s+/g, " ").trim()).filter((x) => x.length >= 20 && x.length <= 220);

export function pontuar(o: {
  tipo: Tipo;
  nutra?: string[];
  dor?: string;
  /** Anunciantes (página e 1 anúncio de cada) que falam da mesma dor na coleta inteira. */
  anunciantesDaDor: { nome: string; link: string }[];
  diasNoAr: number;
  inicio: string;
  textoPagina: string;
  textosAnuncios: string[];
  bumps: { nome?: string }[];
  cfg: { min_anunciantes: number; min_dias: number; resultado_dias: number };
}): Adaptacao {
  const nv = "não verificado";
  const tudo = [o.textoPagina, ...o.textosAnuncios];
  const itens: Item[] = [];

  // 1. Demanda
  const n = o.anunciantesDaDor.length;
  itens.push({
    item: "Demanda",
    ok: !!o.dor && n >= o.cfg.min_anunciantes,
    evidencia: o.dor ? `${n} anunciante(s) falam de "${o.dor}": ${o.anunciantesDaDor.slice(0, 3).map((x) => `${x.nome} (${x.link})`).join("; ")}` : `${nv}: dor não identificada no texto`,
  });

  // 2. Persistência
  itens.push({
    item: "Persistência",
    ok: o.diasNoAr >= o.cfg.min_dias,
    evidencia: o.diasNoAr ? `anúncio ativo desde ${o.inicio} (${o.diasNoAr} dias; mínimo ${o.cfg.min_dias})` : `${nv}: sem data de início`,
  });

  // 3. Promessa específica: uma frase com a dor e um resultado
  const re = o.dor ? reDor(o.dor) : undefined;
  // O resultado não pode vir negado ("não consegue controlar" descreve a dor, não promete resultado).
  const temResultado = (f: string) => {
    const t = sem(f);
    const m = t.match(RESULTADO);
    return !!m && !/\bnao (\w+ ){0,2}$/.test(t.slice(0, m.index));
  };
  const promessa = re ? tudo.flatMap(frases).find((f) => re.test(sem(f)) && temResultado(f)) : undefined;
  itens.push({ item: "Promessa específica", ok: !!promessa, evidencia: promessa ? `"${promessa}"` : `${nv}: nenhuma frase com a dor e um resultado` });

  // 4. Resultado rápido: algum avanço em até N dias
  let rapido: string | undefined;
  busca: for (const f of tudo.flatMap(frases)) {
    const s = sem(f);
    for (const m of s.matchAll(RAPIDO)) {
      const dias = m[1] ? Number(NUMEROS[m[1]] ?? m[1]) : 0;
      if (m[1] && dias > o.cfg.resultado_dias) continue;
      if (NAO_RESULTADO.test(s.slice(Math.max(0, (m.index ?? 0) - 40), m.index))) continue;
      rapido = f;
      break busca;
    }
  }
  itens.push({ item: "Resultado rápido", ok: !!rapido, evidencia: rapido ? `"${rapido}"` : `${nv}: nenhum prazo de até ${o.cfg.resultado_dias} dias no texto` });

  // 5. Cabe na rotina: começa hoje, sem atendimento individual nem lançamento
  const sp = sem(o.textoPagina);
  const bloqueio = sp.match(BLOQUEIO)?.[0];
  const formato = o.tipo === "nutra" ? o.nutra?.join(", ") : sp.match(DIGITAL)?.[0];
  itens.push({
    item: "Cabe na rotina",
    ok: !bloqueio && !!formato,
    evidencia: bloqueio ? `a página fala em "${bloqueio}"` : formato ? `formato: ${formato}; sem atendimento individual nem lançamento na página` : `${nv}: formato do produto não identificado`,
  });

  // 6. Continuidade: order bump (o upsell só aparece depois da compra)
  itens.push({
    item: "Continuidade",
    ok: o.bumps.length > 0,
    evidencia: o.bumps.length ? `order bump: ${o.bumps.map((b) => b.nome || "sem nome").join("; ")}` : `${nv}: sem order bump no checkout (upsell só aparece depois da compra)`,
  });

  const nota = itens.filter((i) => i.ok).length;
  return { dor: o.dor, tipo: o.tipo, nota, decisao: nota >= 5 ? "Testar" : nota >= 3 ? "Ajustar" : "Descartar", itens };
}
