/**
 * Atualiza Filmes em Cartaz (`now_playing`) com a lista atual do TMDB (20).
 * Grava fichas novas no pool durável; deslocados permanecem. Uso local; CI usa fixtures.
 *
 *   node scripts/atualizar-cartaz.mjs
 */
import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { aplicarCartaz, fichaDoDetalhe } from "../lib/atualizar-cartaz.mjs";
import { autenticacaoTmdb } from "../lib/tmdb-imagens.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(__dirname, "../data/tmdb");

function authHeaders() {
  const auth = autenticacaoTmdb(process.env);
  if (!auth) throw new Error("defina READ_TOKEN_MOVIE-DB ou API_KEY_MOVIE-DB");
  const headers = { Accept: "application/json" };
  const params = new URLSearchParams();
  if (auth.tipo === "bearer") {
    headers.Authorization = `Bearer ${auth.valor}`;
  } else {
    params.set("api_key", auth.valor);
  }
  return { headers, params };
}

async function tmdb(pathname, query = {}) {
  const { headers, params } = authHeaders();
  for (const [k, v] of Object.entries(query)) params.set(k, String(v));
  const url = `https://api.themoviedb.org/3${pathname}?${params}`;
  const res = await fetch(url, { headers });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`TMDB ${pathname} → ${res.status}: ${body.slice(0, 200)}`);
  }
  return res.json();
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function enriquecer(id) {
  const detail = await tmdb(`/movie/${id}`, { language: "pt-BR" });
  await sleep(40);
  const credits = await tmdb(`/movie/${id}/credits`, { language: "pt-BR" });
  await sleep(40);
  const videos = await tmdb(`/movie/${id}/videos`, { language: "pt-BR" });
  await sleep(40);

  if (!detail.release_date) detail.release_date = "1900-01-01";
  if (detail.runtime == null) detail.runtime = 0;

  return {
    ficha: fichaDoDetalhe(detail, videos),
    elenco: { id, cast: Array.isArray(credits.cast) ? credits.cast : [] },
  };
}

async function main() {
  const data = await tmdb("/movie/now_playing", {
    language: "pt-BR",
    region: "BR",
    page: 1,
  });
  const ids = (data.results ?? []).slice(0, 20).map((r) => r.id);
  if (ids.length !== 20) {
    throw new Error(`now_playing devolveu ${ids.length} filmes`);
  }
  console.log(`now_playing: ${ids.join(",")}`);

  const fichas = new Map();
  const elencos = new Map();
  const { existsSync } = await import("node:fs");
  for (const id of ids) {
    const filmePath = path.join(RAIZ, "filmes", `${id}.json`);
    const elencoPath = path.join(RAIZ, "elenco", `${id}.json`);
    if (existsSync(filmePath) && existsSync(elencoPath)) {
      console.log(`= filme ${id} (pool)`);
      continue;
    }
    const { ficha, elenco } = await enriquecer(id);
    fichas.set(id, ficha);
    elencos.set(id, elenco);
    console.log(`+ filme ${id} ${ficha.title}`);
  }

  aplicarCartaz(RAIZ, { ids, fichas, elencos });
  console.log("now_playing.json atualizado; pool preserva deslocados");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
