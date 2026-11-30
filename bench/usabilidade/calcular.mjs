// M6 — calcula sucesso, tempo, erros e SUS a partir dos CSV desta pasta.
// Uso: node bench/usabilidade/calcular.mjs            (tarefas.csv e sus.csv)
//      node bench/usabilidade/calcular.mjs --exemplo  (dados FICTÍCIOS, só para ver a saída)
import { existsSync, readFileSync } from "node:fs";

const exemplo = process.argv.includes("--exemplo");
const arquivo = (nome) => new URL(exemplo ? `exemplo-${nome}` : nome, import.meta.url);

function lerCsv(nome) {
  const url = arquivo(nome);
  if (!existsSync(url)) {
    console.error(`Falta bench/usabilidade/${nome}. Copie ${nome.replace(".csv", ".modelo.csv")} e preencha.`);
    process.exit(1);
  }
  const [cabecalho, ...linhas] = readFileSync(url, "utf8").trim().split(/\r?\n/);
  const campos = cabecalho.split(",");
  return linhas
    .filter((l) => l.trim())
    .map((l) => {
      const valores = l.split(",");
      return Object.fromEntries(campos.map((c, i) => [c, (valores[i] ?? "").trim()]));
    });
}

const fmt = (v, casas = 1) => (Number.isFinite(v) ? v.toFixed(casas).replace(".", ",") : "—");
const media = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const desvio = (xs) => {
  if (xs.length < 2) return NaN;
  const m = media(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
};

if (exemplo) console.log("> **Dados fictícios** (--exemplo). Não use no trabalho.\n");

// --- Tarefas ---
const tarefas = lerCsv("tarefas.csv");
const PESO = { S: 1, P: 0.5, F: 0 };
const ids = [...new Set(tarefas.map((t) => t.tarefa))].sort();
console.log("| Tarefa | Participantes | Sucesso | Tempo médio dos sucessos (s) | Erros médios |");
console.log("| --- | ---: | ---: | ---: | ---: |");
const geral = { sucesso: [], erros: [] };
for (const id of ids) {
  const linhas = tarefas.filter((t) => t.tarefa === id);
  for (const l of linhas) {
    if (!(l.sucesso.toUpperCase() in PESO)) throw new Error(`Sucesso inválido em ${l.participante}/${id}: "${l.sucesso}" (use S, P ou F)`);
  }
  const sucesso = linhas.map((l) => PESO[l.sucesso.toUpperCase()]);
  const tempos = linhas.filter((l) => l.sucesso.toUpperCase() === "S" && l.tempo_s !== "").map((l) => Number(l.tempo_s));
  const erros = linhas.map((l) => Number(l.erros || 0));
  geral.sucesso.push(...sucesso);
  geral.erros.push(...erros);
  console.log(`| ${id} | ${linhas.length} | ${fmt(media(sucesso) * 100, 0)}% | ${fmt(media(tempos))} | ${fmt(media(erros))} |`);
}
console.log(`| **Geral** | — | **${fmt(media(geral.sucesso) * 100, 0)}%** | — | **${fmt(media(geral.erros))}** |`);
console.log("\nSucesso: S = 1, P (parcial) = 0,5, F = 0.\n");

// --- SUS ---
function leituraSus(n) {
  if (n >= 85) return "Excelente";
  if (n >= 73) return "Bom";
  if (n >= 68) return "Na média";
  if (n > 50) return "OK, abaixo da média";
  return "Ruim";
}
const sus = lerCsv("sus.csv");
const notas = [];
console.log("| Participante | SUS | Leitura |");
console.log("| --- | ---: | --- |");
for (const r of sus) {
  const respostas = Array.from({ length: 10 }, (_, i) => Number(r[`q${i + 1}`]));
  if (respostas.some((v) => !Number.isInteger(v) || v < 1 || v > 5)) {
    throw new Error(`SUS de ${r.participante}: as 10 respostas devem ser inteiros de 1 a 5`);
  }
  const soma = respostas.reduce((s, v, i) => s + (i % 2 === 0 ? v - 1 : 5 - v), 0);
  const nota = soma * 2.5;
  notas.push(nota);
  console.log(`| ${r.participante} | ${fmt(nota)} | ${leituraSus(nota)} |`);
}
const m = media(notas);
console.log(`| **Média** | **${fmt(m)}** (DP ${fmt(desvio(notas))}) | **${leituraSus(m)}** |`);
console.log("\nReferência: 68 é a média de mercado (Bangor et al., 2009).");
