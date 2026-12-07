/**
 * Coleta os 10 filmes mais populares de cada gênero (TMDB discover)
 * e grava ficha + elenco no pool durável. Uso local; CI usa fixtures.
 *
 *   node scripts/coletar-generos-top10.mjs
 */
import "dotenv/config";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  fichaDoDetalhe,
  fetchTmdb,
  garantirGenerosNaFicha,
  sleep,
  trailerUrl,
} from "../lib/atualizar-cartaz.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(__dirname, "../data/tmdb");
const FILMES_DIR = path.join(RAIZ, "filmes");
const ELENCO_DIR = path.join(RAIZ, "elenco");

async function enriquecer(id, generosEsperados) {
  const filmePath = path.join(FILMES_DIR, `${id}.json`);
  const elencoPath = path.join(ELENCO_DIR, `${id}.json`);
  if (existsSync(filmePath) && existsSync(elencoPath)) {
    const atual = JSON.parse(readFileSync(filmePath, "utf8"));
    const { ficha, mudou } = garantirGenerosNaFicha(atual, generosEsperados);
    if (mudou) {
      writeFileSync(filmePath, `${JSON.stringify(ficha, null, 2)}\n`);
    }
    return { id, skipped: true, merged: mudou };
  }

  const detail = await fetchTmdb(`/movie/${id}`, { language: "pt-BR" });
  await sleep(40);
  const credits = await fetchTmdb(`/movie/${id}/credits`, { language: "pt-BR" });
  await sleep(40);
  let videos = await fetchTmdb(`/movie/${id}/videos`, { language: "pt-BR" });
  await sleep(40);
  if (!trailerUrl(videos)) {
    videos = await fetchTmdb(`/movie/${id}/videos`);
    await sleep(40);
  }

  // release_date obrigatório na seed (coluna date NOT NULL) — fallback raro
  if (!detail.release_date) {
    detail.release_date = "1900-01-01";
  }
  if (detail.runtime == null) detail.runtime = 0;

  const base = fichaDoDetalhe(detail, videos);
  const { ficha } = garantirGenerosNaFicha(base, generosEsperados);
  writeFileSync(filmePath, `${JSON.stringify(ficha, null, 2)}\n`);
  writeFileSync(
    elencoPath,
    `${JSON.stringify({ id, cast: Array.isArray(credits.cast) ? credits.cast : [] }, null, 2)}\n`,
  );
  return { id, skipped: false, merged: false };
}

async function main() {
  mkdirSync(FILMES_DIR, { recursive: true });
  mkdirSync(ELENCO_DIR, { recursive: true });

  const generos = JSON.parse(readFileSync(path.join(RAIZ, "generos.json"), "utf8")).genres;
  const nomePorId = new Map(generos.map((g) => [g.id, g.name]));
  const top10 = {};
  const generosPorFilme = new Map();

  for (const genero of generos) {
    const data = await fetchTmdb("/discover/movie", {
      with_genres: genero.id,
      sort_by: "popularity.desc",
      language: "pt-BR",
      include_adult: "false",
      page: 1,
    });
    const ids = (data.results ?? []).slice(0, 10).map((r) => r.id);
    if (ids.length !== 10) {
      throw new Error(`gênero ${genero.id} (${genero.name}): discover devolveu ${ids.length}`);
    }
    top10[String(genero.id)] = ids;
    for (const id of ids) {
      if (!generosPorFilme.has(id)) generosPorFilme.set(id, new Set());
      generosPorFilme.get(id).add(genero.id);
    }
    console.log(`gênero ${genero.id} ${genero.name}: ${ids.join(",")}`);
    await sleep(80);
  }

  writeFileSync(path.join(RAIZ, "generos-top10.json"), `${JSON.stringify(top10, null, 2)}\n`);
  console.log(`unicos: ${generosPorFilme.size}`);

  let novos = 0;
  let pulados = 0;
  let mesclados = 0;
  for (const [id, generoIds] of generosPorFilme) {
    const esperados = [...generoIds].map((gid) => ({ id: gid, name: nomePorId.get(gid) ?? String(gid) }));
    const r = await enriquecer(id, esperados);
    if (r.skipped) {
      pulados += 1;
      if (r.merged) mesclados += 1;
    } else {
      novos += 1;
      console.log(`+ filme ${id}`);
    }
  }
  console.log(`feitos: novos=${novos} existentes=${pulados} generos_mesclados=${mesclados}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
