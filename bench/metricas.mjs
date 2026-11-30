// Métricas de recuperação (Manning et al., Introduction to Information Retrieval).
import pg from "pg";

export function precisaoEm(ids, relevantes, k) {
  const topo = ids.slice(0, k);
  return topo.filter((id) => relevantes.has(id)).length / k;
}

export function revocacaoEm(ids, relevantes, k) {
  if (relevantes.size === 0) return 0;
  return ids.slice(0, k).filter((id) => relevantes.has(id)).length / relevantes.size;
}

export function acertoEm(ids, relevantes, k) {
  return ids.slice(0, k).some((id) => relevantes.has(id)) ? 1 : 0;
}

/** 1/posição do primeiro relevante; 0 se nenhum aparece. */
export function reciproco(ids, relevantes) {
  const posicao = ids.findIndex((id) => relevantes.has(id));
  return posicao === -1 ? 0 : 1 / (posicao + 1);
}

/** nDCG@k com relevância binária. */
export function ndcgEm(ids, relevantes, k) {
  let dcg = 0;
  ids.slice(0, k).forEach((id, i) => {
    if (relevantes.has(id)) dcg += 1 / Math.log2(i + 2);
  });
  let ideal = 0;
  for (let i = 0; i < Math.min(k, relevantes.size); i += 1) ideal += 1 / Math.log2(i + 2);
  return ideal === 0 ? 0 : dcg / ideal;
}

export const media = (valores) => (valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : 0);
export const fmt = (valor, casas = 2) => valor.toFixed(casas).replace(".", ",");

/** Conecta no PostgreSQL do .env (o mesmo do app). */
export async function conectar() {
  try {
    process.loadEnvFile(new URL("../.env", import.meta.url));
  } catch {
    // sem .env: usa o ambiente
  }
  const cliente = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await cliente.connect();
  return cliente;
}
