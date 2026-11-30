// Experimento Tema 10 — PostgreSQL × PostgreSQL + Redis.
//
// Uso (servidor já rodando em build de produção):
//   k6 run -e BASE=http://localhost:3000 -e CENARIO=pg      bench/catalogo.k6.js
//   k6 run -e BASE=http://localhost:3000 -e CENARIO=redis-frio  bench/catalogo.k6.js
//   k6 run -e BASE=http://localhost:3000 -e CENARIO=redis-quente bench/catalogo.k6.js
//
// Variáveis opcionais: VUS (padrão 10), DURACAO (padrão 1m).
// Cada execução grava bench/resultados/<CENARIO>-<data>.json com as métricas por operação.

import http from "k6/http";
import { check } from "k6";
import { Counter, Trend } from "k6/metrics";

const BASE = __ENV.BASE || "http://localhost:3000";
const CENARIO = __ENV.CENARIO || "sem-nome";
// Pasta onde o JSON é gravado. No Docker use -e RESULTADOS=/bench/resultados.
const RESULTADOS = __ENV.RESULTADOS || "bench/resultados";

// Filmes gravados pelo seed (data/tmdb). Ordem fixa para todas as rodadas repetirem os mesmos pedidos.
const IDS = [
  969681, 1058424, 1101412, 1368337, 1400940, 687163, 1291595, 1514026, 1148365, 1423191, 1232569,
  1561726, 1228834, 1153576, 791523, 1003596, 1236045, 1712451, 1302904, 1657630, 1560520, 980431,
  1007757, 1632181, 1311031, 1621552, 278, 238, 1232449, 936075, 389, 240, 424, 1630423, 1218925, 155,
  129, 497, 122, 1400837, 1187326, 1255833, 1375646, 1248832, 1284046, 1204680, 1263337, 299534,
  1281331, 1503762, 1283515, 1465063, 1130948, 1380417, 1377237, 858035, 1244523, 1284186, 1511171,
  1381071, 1562642, 1300968, 891621, 1117898, 1567605, 1397485, 1437696, 1437511, 1330421, 1649403,
  1770234, 587357,
];
const TERMOS = ["guerra", "amor", "vingador", "espaço", "família", "morte", "cidade", "anel", "poder", "noite"];

// Tempo medido dentro do servidor (Server-Timing), sem a rede até o k6.
const servidor = {
  C1C2: new Trend("servidor_filme", true),
  C4: new Trend("servidor_listas", true),
  REC: new Trend("servidor_rec", true),
  BUSCA: new Trend("servidor_busca", true),
};
const hits = new Counter("cache_hit");
const misses = new Counter("cache_miss");

export const options = {
  vus: Number(__ENV.VUS || 10),
  duration: __ENV.DURACAO || "1m",
  summaryTrendStats: ["avg", "med", "p(95)", "min", "max"],
  thresholds: { checks: ["rate>0.99"] },
};

function lerServerTiming(resposta, operacao) {
  const cabecalho = resposta.headers["Server-Timing"] || "";
  const dur = /dur=([\d.]+)/.exec(cabecalho);
  if (dur) servidor[operacao].add(Number(dur[1]));
  if (cabecalho.includes('desc="hit"')) hits.add(1);
  if (cabecalho.includes('desc="miss"')) misses.add(1);
}

function pedir(operacao, url) {
  const resposta = http.get(url, { tags: { operacao } });
  check(resposta, { [`${operacao} 200`]: (r) => r.status === 200 });
  lerServerTiming(resposta, operacao);
}

export default function () {
  const i = __ITER + __VU * 7;
  const id = IDS[i % IDS.length];
  const termo = TERMOS[i % TERMOS.length];

  pedir("C1C2", `${BASE}/api/filme/${id}`);
  pedir("C4", `${BASE}/api/listas`);
  pedir("REC", `${BASE}/api/recomendacoes?filme=${id}`);
  pedir("BUSCA", `${BASE}/api/busca?q=${encodeURIComponent(termo)}&tamanho=10`);
}

// A rodada "fria" precisa começar com o cache vazio: rode `npm run cache:limpar` antes.
export function setup() {
  const r = http.get(`${BASE}/api/listas`);
  if (r.status !== 200) throw new Error(`Servidor não respondeu em ${BASE} (status ${r.status})`);
}

export function handleSummary(dados) {
  const m = dados.metrics;
  const linha = (nome) => {
    const t = m[`http_req_duration{operacao:${nome}}`]?.values;
    const s = m[`servidor_${{ C1C2: "filme", C4: "listas", REC: "rec", BUSCA: "busca" }[nome]}`]?.values;
    const n = m[`http_reqs{operacao:${nome}}`]?.values;
    return {
      operacao: nome,
      media_ms: t?.avg,
      mediana_ms: t?.med,
      p95_ms: t?.["p(95)"],
      servidor_media_ms: s?.avg,
      servidor_p95_ms: s?.["p(95)"],
      throughput_rps: n?.rate,
    };
  };
  const h = m.cache_hit?.values.count ?? 0;
  const ms = m.cache_miss?.values.count ?? 0;
  const resumo = {
    cenario: CENARIO,
    vus: options.vus,
    duracao: options.duration,
    operacoes: ["C1C2", "C4", "REC", "BUSCA"].map(linha),
    cache: { hits: h, misses: ms, hit_rate: h + ms > 0 ? (100 * h) / (h + ms) : null },
  };
  const data = new Date().toISOString().replace(/[:.]/g, "-");
  const texto = JSON.stringify(resumo, null, 2);
  return {
    [`${RESULTADOS}/${CENARIO}-vus${options.vus}-${data}.json`]: texto,
    stdout: `\n${texto}\n`,
  };
}

// Sub-métricas por operação, para o handleSummary encontrar.
for (const op of ["C1C2", "C4", "REC", "BUSCA"]) {
  options.thresholds[`http_req_duration{operacao:${op}}`] = ["max>=0"];
  options.thresholds[`http_reqs{operacao:${op}}`] = ["count>=0"];
}
