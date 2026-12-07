/**
 * Atualiza Filmes em Cartaz (`now_playing`) com a lista atual do TMDB (20).
 * Grava fichas novas no pool durável; deslocados permanecem. Uso local; CI usa fixtures.
 *
 *   node scripts/atualizar-cartaz.mjs
 */
import "dotenv/config";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  aplicarCartaz,
  fichaDoDetalhe,
  fetchTmdb,
  sleep,
} from "../lib/atualizar-cartaz.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(__dirname, "../data/tmdb");

async function enriquecer(id) {
  const detail = await fetchTmdb(`/movie/${id}`, { language: "pt-BR" });
  await sleep(40);
  const credits = await fetchTmdb(`/movie/${id}/credits`, { language: "pt-BR" });
  await sleep(40);
  const videos = await fetchTmdb(`/movie/${id}/videos`, { language: "pt-BR" });
  await sleep(40);

  if (!detail.release_date) detail.release_date = "1900-01-01";
  if (detail.runtime == null) detail.runtime = 0;

  return {
    ficha: fichaDoDetalhe(detail, videos),
    elenco: { id, cast: Array.isArray(credits.cast) ? credits.cast : [] },
  };
}

async function main() {
  const data = await fetchTmdb("/movie/now_playing", {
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
