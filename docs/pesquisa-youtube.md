# Pesquisa de voz do cliente no YouTube

Esta pesquisa coleta o que o público de um nicho diz nos comentários de vídeos que deram certo **em canais pequenos**.

A ideia é que um vídeo com muitas visualizações num canal sem grande base de inscritos chegou a quem não conhecia o criador. Por isso, os comentários dele tendem a ser mais orgânicos do que os de um canal grande, cuja audiência já é fiel.

## Como rodar

```bash
npm run pesquisa-youtube                                  # usa pesquisa/youtube.json
npm run pesquisa-youtube -- --termo "palavra-chave do nicho"
npm run pesquisa-youtube -- --de-arquivo <pasta>/videos-brutos.json   # refaz o filtro sem pagar nova busca
npm run pesquisa-youtube -- --sem-comentarios             # só busca e filtra, para conferir os vídeos antes
```

A coleta roda na conta do Apify configurada no ambiente. O token é injetado nas chamadas a api.apify.com e não fica no código.

## Parâmetros (`pesquisa/youtube.json`)

| Parâmetro | O que faz |
|---|---|
| `termo` | A palavra-chave do nicho, igual a uma busca no YouTube |
| `ordenacao` | `views` ordena por popularidade (número de visualizações), e não por relevância |
| `resultados_da_busca` | Quantos vídeos da busca entram no filtro |
| `min_visualizacoes` | Mínimo de visualizações do vídeo |
| `max_inscritos_do_canal` | Máximo de inscritos do canal, para ficar só com canais pequenos |
| `min_engajamento` | Mínimo de (curtidas + comentários) ÷ visualizações. Com 0, o engajamento só ordena |
| `videos` | Quantos vídeos têm os comentários coletados |
| `um_video_por_canal` | Evita que um único canal domine a amostra |
| `comentarios_por_video` | Quantos comentários são lidos de cada vídeo |
| `incluir_shorts` | Inclui ou não os Shorts na busca |
| `teto_custo_usd` | Gasto máximo por etapa no Apify |

## O que acontece

1. A busca do `termo` roda ordenada por visualizações, pelo Actor `streamers/youtube-scraper`. Ele traz visualizações, curtidas, número de comentários e inscritos do canal.
2. O filtro descarta, nesta ordem:
   - vídeos abaixo do mínimo de visualizações;
   - canais com inscritos ocultos;
   - canais acima do máximo de inscritos;
   - vídeos sem comentários;
   - vídeos com engajamento abaixo do mínimo.
3. Os aprovados são ordenados por engajamento, e o script escolhe os `videos` primeiros, um por canal.
4. Os comentários são coletados pelo Actor `streamers/youtube-comments-scraper`. O que o próprio canal escreveu fica fora, como respostas e o comentário fixado com link de venda. O nome do autor não é guardado.

## Saída

A saída vai para `saida/pesquisa-youtube/<termo>-<data>/`, uma pasta fora do Git:
- `videos-brutos.json`: tudo o que a busca trouxe;
- `videos-escolhidos.json`: os critérios, a contagem de cada motivo de descarte e os vídeos escolhidos;
- `comentarios.json`: os comentários de cada vídeo escolhido.

## Custo

O preço é por resultado, no plano da conta. No plano FREE, uma rodada com 150 vídeos e 7 × 60 comentários custou cerca de US$ 1,30.

## Cuidados na leitura

- **Isca de comentário.** Um vídeo que pede ao público uma frase pronta ("comente: eu decido…") tem engajamento alto, mas os comentários repetem a frase. Leia antes de contar.
- **Idioma e país.** A busca não separa os países que falam o mesmo idioma. Confira de onde é cada canal.
- **Uso das frases.** As frases servem para entender o público. Não devem ser copiadas em anúncio.
