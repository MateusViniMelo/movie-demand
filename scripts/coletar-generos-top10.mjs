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
import { autenticacaoTmdb } from "../lib/tmdb-imagens.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(__dirname, "../data/tmdb");
const FILMES_DIR = path.join(RAIZ, "filmes");
const ELENCO_DIR = path.join(RAIZ, "elenco");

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

function trailerUrl(videos) {
  const results = Array.isArray(videos?.results) ? videos.results : [];
  const youtube = results.filter((v) => v.site === "YouTube" && v.key);
  const prefer = (pred) => youtube.find(pred);
  const clip =
    prefer((v) => v.type === "Trailer" && v.official && v.iso_639_1 === "pt") ||
    prefer((v) => v.type === "Trailer" && v.iso_639_1 === "pt") ||
    prefer((v) => v.type === "Trailer" && v.official && v.iso_639_1 === "en") ||
    prefer((v) => v.type === "Trailer" && v.official) ||
    prefer((v) => v.type === "Trailer") ||
    prefer((v) => v.type === "Teaser") ||
    youtube[0];
  return clip ? `https://www.youtube.com/watch?v=${clip.key}` : null;
}

function fichaDoDetalhe(detail, videos) {
  return {
    adult: detail.adult ?? false,
    backdrop_path: detail.backdrop_path ?? null,
    belongs_to_collection: detail.belongs_to_collection ?? null,
    budget: detail.budget ?? 0,
    genres: detail.genres ?? [],
    homepage: detail.homepage || null,
    id: detail.id,
    imdb_id: detail.imdb_id ?? null,
    origin_country: detail.origin_country ?? [],
    original_language: detail.original_language ?? "",
    original_title: detail.original_title ?? "",
    overview: detail.overview ?? "",
    popularity: detail.popularity ?? 0,
    poster_path: detail.poster_path ?? null,
    production_companies: detail.production_companies ?? [],
    production_countries: detail.production_countries ?? [],
    release_date: detail.release_date || null,
    revenue: detail.revenue ?? 0,
    runtime: detail.runtime ?? 0,
    softcore: false,
    spoken_languages: detail.spoken_languages ?? [],
    status: detail.status ?? "Released",
    tagline: detail.tagline || null,
    title: detail.title ?? "",
    video: detail.video ?? false,
    vote_average: detail.vote_average ?? 0,
    vote_count: detail.vote_count ?? 0,
    trailer_url: trailerUrl(videos),
  };
}

async function enriquecer(id) {
  const filmePath = path.join(FILMES_DIR, `${id}.json`);
  const elencoPath = path.join(ELENCO_DIR, `${id}.json`);
  if (existsSync(filmePath) && existsSync(elencoPath)) {
    return { id, skipped: true };
  }

  const detail = await tmdb(`/movie/${id}`, { language: "pt-BR" });
  await sleep(40);
  const credits = await tmdb(`/movie/${id}/credits`, { language: "pt-BR" });
  await sleep(40);
  let videos = await tmdb(`/movie/${id}/videos`, { language: "pt-BR" });
  await sleep(40);
  if (!trailerUrl(videos)) {
    videos = await tmdb(`/movie/${id}/videos`);
    await sleep(40);
  }

  // release_date obrigatório na seed (coluna date NOT NULL) — fallback raro
  if (!detail.release_date) {
    detail.release_date = "1900-01-01";
  }
  if (detail.runtime == null) detail.runtime = 0;

  writeFileSync(filmePath, `${JSON.stringify(fichaDoDetalhe(detail, videos), null, 2)}\n`);
  writeFileSync(
    elencoPath,
    `${JSON.stringify({ id, cast: Array.isArray(credits.cast) ? credits.cast : [] }, null, 2)}\n`,
  );
  return { id, skipped: false };
}

async function main() {
  mkdirSync(FILMES_DIR, { recursive: true });
  mkdirSync(ELENCO_DIR, { recursive: true });

  const generos = JSON.parse(readFileSync(path.join(RAIZ, "generos.json"), "utf8")).genres;
  const top10 = {};
  const unicos = new Set();

  for (const genero of generos) {
    const data = await tmdb("/discover/movie", {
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
    for (const id of ids) unicos.add(id);
    console.log(`gênero ${genero.id} ${genero.name}: ${ids.join(",")}`);
    await sleep(80);
  }

  writeFileSync(path.join(RAIZ, "generos-top10.json"), `${JSON.stringify(top10, null, 2)}\n`);
  console.log(`unicos: ${unicos.size}`);

  let novos = 0;
  let pulados = 0;
  for (const id of unicos) {
    const r = await enriquecer(id);
    if (r.skipped) pulados += 1;
    else {
      novos += 1;
      console.log(`+ filme ${id}`);
    }
  }
  console.log(`feitos: novos=${novos} existentes=${pulados}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
