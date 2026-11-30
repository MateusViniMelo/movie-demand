// M4 — precisão da busca textual contra bench/gabarito-busca.json.
// Usa a mesma função da rota (/api/busca): lib/busca.mjs → executarBusca, direto no PostgreSQL.
// Uso: node bench/avaliar-busca.mjs   (Postgres no ar e semeado)
import { readFileSync } from "node:fs";
import { executarBusca } from "../lib/busca.mjs";
import { acertoEm, conectar, fmt, media, precisaoEm, reciproco, revocacaoEm } from "./metricas.mjs";

const { consultas } = JSON.parse(readFileSync(new URL("./gabarito-busca.json", import.meta.url), "utf8"));
const banco = await conectar();
const executor = (sql, params) => banco.query(sql, params).then((r) => r.rows);

const linhas = [];
for (const { consulta, tipo, relevantes } of consultas) {
  const rel = new Set(relevantes);
  const tempos = [];
  let ids = [];
  for (let i = 0; i < 5; i += 1) {
    const inicio = performance.now();
    const r = await executarBusca(executor, { texto: consulta, pagina: 1, tamanho: 10 });
    tempos.push(performance.now() - inicio);
    ids = r.filmes.map((f) => f.id);
  }
  tempos.sort((a, b) => a - b);
  linhas.push({
    consulta,
    tipo,
    devolvidos: ids.length,
    prec: ids.length ? ids.filter((id) => rel.has(id)).length / ids.length : 0,
    p5: precisaoEm(ids, rel, 5),
    r10: revocacaoEm(ids, rel, 10),
    acerto5: acertoEm(ids, rel, 5),
    rr: reciproco(ids, rel),
    ms: tempos[2],
  });
}
await banco.end();

console.log("| Consulta | Tipo | Devolvidos | Precisão | P@5 | R@10 | Acerto@5 | RR | Tempo (ms) |");
console.log("| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
for (const l of linhas) {
  console.log(
    `| ${l.consulta} | ${l.tipo} | ${l.devolvidos} | ${fmt(l.prec)} | ${fmt(l.p5)} | ${fmt(l.r10)} | ${l.acerto5} | ${fmt(l.rr)} | ${fmt(l.ms, 1)} |`,
  );
}

const resumo = (grupo, nome) =>
  `| ${nome} | ${grupo.length} | ${fmt(media(grupo.map((l) => l.prec)))} | ${fmt(media(grupo.map((l) => l.p5)))} | ${fmt(media(grupo.map((l) => l.r10)))} | ${fmt(media(grupo.map((l) => l.acerto5)))} | ${fmt(media(grupo.map((l) => l.rr)))} | ${fmt(media(grupo.map((l) => l.ms)), 1)} |`;
console.log("\n| Grupo | Consultas | Precisão | P@5 | R@10 | Acerto@5 | MRR | Tempo médio (ms) |");
console.log("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
console.log(resumo(linhas, "**Todas**"));
for (const tipo of [...new Set(linhas.map((l) => l.tipo))]) {
  console.log(resumo(linhas.filter((l) => l.tipo === tipo), tipo));
}
console.log("\nP@5 tem teto < 1 quando a consulta tem menos de 5 relevantes; por isso R@10 e MRR pesam mais.");
