// M5 — qualidade da recomendação por item contra bench/gabarito-recomendacao.json.
// Usa a mesma função da rota (/api/recomendacoes): lib/recomendacoes.mjs → recomendar.
// Compara com uma linha de base: os mais votados que dividem ao menos um gênero com a origem.
// Uso: node bench/avaliar-recomendacao.mjs   (Postgres no ar e semeado)
import { readFileSync } from "node:fs";
import { filmeDaLinha, recomendar } from "../lib/recomendacoes.mjs";
import { acertoEm, conectar, fmt, media, ndcgEm, precisaoEm, reciproco, revocacaoEm } from "./metricas.mjs";

const LIMITE = 12;
const { origens } = JSON.parse(readFileSync(new URL("./gabarito-recomendacao.json", import.meta.url), "utf8"));

const banco = await conectar();
const { rows } = await banco.query(`
  SELECT f.id, f.titulo, f.titulo_original AS "tituloOriginal", f.sinopse, f.poster_path AS "posterPath", f.colecao_id AS "colecaoId", f.popularidade,
    COALESCE((SELECT json_agg(json_build_object('generoId', fg.genero_id)) FROM filme_generos fg WHERE fg.filme_id = f.id), '[]') AS generos,
    COALESCE((SELECT json_agg(json_build_object('pessoaId', e.pessoa_id, 'ordem', e.ordem)) FROM elenco e WHERE e.filme_id = f.id), '[]') AS elencos
  FROM filmes f`);
await banco.end();
const catalogo = rows.map((linha) => ({ ...filmeDaLinha(linha), popularidade: linha.popularidade }));
const porId = new Map(catalogo.map((f) => [f.id, f]));

/** Linha de base: popularidade TMDB entre quem divide ao menos um gênero com a origem. */
function linhaDeBase(origem) {
  const generos = new Set(origem.generos);
  return catalogo
    .filter((f) => f.id !== origem.id && f.posterPath && f.generos.some((g) => generos.has(g)))
    .sort((a, b) => b.popularidade - a.popularidade || a.id - b.id)
    .slice(0, LIMITE);
}

// R7 + regra de gênero: varia o peso do enredo e a regra do termo de gênero.
const PESOS = (process.env.PESOS ?? "0,0.5").split(",").map(Number);
const REGRAS = (process.env.REGRAS ?? "atual,jaccard,cosseno").split(",");
const algoritmos = {
  ...Object.fromEntries(
    REGRAS.flatMap((regra) =>
      PESOS.map((peso) => [
        `Gênero ${regra} · texto ${String(peso).replace(".", ",")}`,
        (origem) => recomendar(origem, catalogo, { pesoTexto: peso, regraGenero: regra }),
      ]),
    ),
  ),
  "Base: populares do gênero": linhaDeBase,
};

// Similaridade de gêneros (Jaccard) para a diversidade intra-lista.
function jaccard(a, b) {
  const A = new Set(a.generos);
  const B = new Set(b.generos);
  const inter = [...A].filter((g) => B.has(g)).length;
  const uniao = new Set([...A, ...B]).size;
  return uniao === 0 ? 0 : inter / uniao;
}
function diversidade(lista) {
  const pares = [];
  for (let i = 0; i < lista.length; i += 1)
    for (let j = i + 1; j < lista.length; j += 1) pares.push(1 - jaccard(lista[i], lista[j]));
  return pares.length ? media(pares) : 0;
}

const qualidade = [];
const porOrigem = [];
for (const [nome, recomendarCom] of Object.entries(algoritmos)) {
  const m = { p5: [], r12: [], ndcg: [], acerto5: [], rr: [] };
  for (const { origem, titulo, relevantes } of origens) {
    const filme = porId.get(origem);
    if (!filme) throw new Error(`Origem ${origem} (${titulo}) não está no catálogo`);
    const ids = recomendarCom(filme).map((f) => f.id);
    const rel = new Set(relevantes);
    m.p5.push(precisaoEm(ids, rel, 5));
    m.r12.push(revocacaoEm(ids, rel, LIMITE));
    m.ndcg.push(ndcgEm(ids, rel, LIMITE));
    m.acerto5.push(acertoEm(ids, rel, 5));
    m.rr.push(reciproco(ids, rel));
    if (nome === (process.env.DETALHE ?? "Gênero atual · texto 0")) {
      porOrigem.push({ titulo, achados: ids.filter((id) => rel.has(id)).length, total: rel.size, rr: reciproco(ids, rel) });
    }
  }

  // Métricas sem gabarito, sobre todas as origens do catálogo.
  const listas = catalogo.map((f) => recomendarCom(f));
  const recomendados = new Set(listas.flat().map((f) => f.id));
  const tempos = [];
  for (let rep = 0; rep < 20; rep += 1) {
    const inicio = performance.now();
    for (const f of catalogo) recomendarCom(f);
    tempos.push((performance.now() - inicio) / catalogo.length);
  }
  qualidade.push({
    nome,
    p5: media(m.p5),
    r12: media(m.r12),
    ndcg: media(m.ndcg),
    acerto5: media(m.acerto5),
    mrr: media(m.rr),
    cobertura: recomendados.size / catalogo.length,
    diversidade: media(listas.filter((l) => l.length > 1).map(diversidade)),
    popularidade: media(listas.flat().map((f) => f.popularidade)),
    tamanho: media(listas.map((l) => l.length)),
    vazias: listas.filter((l) => l.length === 0).length,
    ms: media(tempos),
  });
}

console.log(`Catálogo: ${catalogo.length} filmes · origens no gabarito: ${origens.length} · lista de até ${LIMITE}\n`);
console.log("| Algoritmo | P@5 | R@12 | nDCG@12 | Acerto@5 | MRR |");
console.log("| --- | ---: | ---: | ---: | ---: | ---: |");
for (const q of qualidade)
  console.log(`| ${q.nome} | ${fmt(q.p5)} | ${fmt(q.r12)} | ${fmt(q.ndcg)} | ${fmt(q.acerto5)} | ${fmt(q.mrr)} |`);

console.log("\n| Algoritmo | Cobertura | Diversidade | Popularidade média | Tamanho médio | Listas vazias | Tempo/lista (ms) |");
console.log("| --- | ---: | ---: | ---: | ---: | ---: | ---: |");
for (const q of qualidade)
  console.log(
    `| ${q.nome} | ${fmt(q.cobertura * 100, 0)}% | ${fmt(q.diversidade)} | ${fmt(q.popularidade, 1)} | ${fmt(q.tamanho, 1)} | ${q.vazias} | ${fmt(q.ms, 3)} |`,
  );

console.log("\nPor origem (algoritmo atual):\n");
console.log("| Origem | Relevantes achados no top 12 | RR |");
console.log("| --- | ---: | ---: |");
for (const o of porOrigem) console.log(`| ${o.titulo} | ${o.achados}/${o.total} | ${fmt(o.rr)} |`);
