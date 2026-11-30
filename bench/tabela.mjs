// Junta os JSON de bench/resultados numa tabela Markdown (seção 10.1 do experimento).
// Uso: node bench/tabela.mjs
import { readdirSync, readFileSync } from "node:fs";

const pasta = new URL("./resultados/", import.meta.url);
const arquivos = readdirSync(pasta).filter((nome) => nome.endsWith(".json")).sort();
if (arquivos.length === 0) {
  console.log("Nenhum resultado em bench/resultados. Rode o k6 antes.");
  process.exit(0);
}

const n = (valor, casas = 1) => (typeof valor === "number" ? valor.toFixed(casas) : "—");
console.log("| Operação | Cenário | VUs | Média (ms) | Mediana (ms) | P95 (ms) | Servidor média (ms) | Throughput (req/s) | Hit rate |");
console.log("| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
for (const arquivo of arquivos) {
  const r = JSON.parse(readFileSync(new URL(arquivo, pasta), "utf8"));
  const hit = r.cache?.hit_rate == null ? "—" : `${n(r.cache.hit_rate)}%`;
  for (const op of r.operacoes) {
    console.log(
      `| ${op.operacao} | ${r.cenario} | ${r.vus} | ${n(op.media_ms)} | ${n(op.mediana_ms)} | ${n(op.p95_ms)} | ${n(op.servidor_media_ms)} | ${n(op.throughput_rps)} | ${hit} |`,
    );
  }
}
