import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { autenticacaoTmdb } from "./tmdb-imagens.mjs";

export function trailerUrl(videos) {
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

export function fichaDoDetalhe(detail, videos) {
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

/** Headers + query params para chamadas autenticadas à API v3 do TMDB. */
export function authHeadersTmdb(env = process.env) {
  const auth = autenticacaoTmdb(env);
  if (!auth) {
    throw new Error(
      "defina READ_TOKEN_MOVIE-DB (ou READ_TOKEN_MOVIE) ou API_KEY_MOVIE-DB (ou API_KEY_MOVIE_DB)",
    );
  }
  const headers = { Accept: "application/json" };
  const params = new URLSearchParams();
  if (auth.tipo === "bearer") {
    headers.Authorization = `Bearer ${auth.valor}`;
  } else {
    params.set("api_key", auth.valor);
  }
  return { headers, params };
}

export async function fetchTmdb(pathname, query = {}, env = process.env, fetchFn = fetch) {
  const { headers, params } = authHeadersTmdb(env);
  for (const [k, v] of Object.entries(query)) params.set(k, String(v));
  const url = `https://api.themoviedb.org/3${pathname}?${params}`;
  const res = await fetchFn(url, { headers });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`TMDB ${pathname} → ${res.status}: ${body.slice(0, 200)}`);
  }
  return res.json();
}

export function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Garante que a ficha liste os gêneros esperados (ex.: ids do discover top-10).
 * Útil quando o filme já existe no pool sem o gênero que o colocou na lista.
 * @returns {{ ficha, mudou: boolean }}
 */
export function garantirGenerosNaFicha(ficha, generosEsperados) {
  const atuais = Array.isArray(ficha?.genres) ? [...ficha.genres] : [];
  let mudou = false;
  for (const esperado of generosEsperados ?? []) {
    const id = Number(esperado.id);
    if (!Number.isFinite(id)) continue;
    if (atuais.some((g) => Number(g.id) === id)) continue;
    atuais.push({ id, name: esperado.name ?? String(id) });
    mudou = true;
  }
  if (!mudou) return { ficha, mudou: false };
  return { ficha: { ...ficha, genres: atuais }, mudou: true };
}

/**
 * Grava fichas/elenco novos no pool e reescreve `now_playing.json`.
 * Filmes que saem de cartaz permanecem em `filmes/` e `elenco/`.
 */
export function aplicarCartaz(raiz, { ids, fichas, elencos }) {
  if (!Array.isArray(ids) || ids.length !== 20) {
    throw new Error("now_playing precisa ter 20 filmes");
  }
  const filmesDir = path.join(raiz, "filmes");
  const elencoDir = path.join(raiz, "elenco");
  mkdirSync(filmesDir, { recursive: true });
  mkdirSync(elencoDir, { recursive: true });

  const results = [];
  for (const id of ids) {
    const filmePath = path.join(filmesDir, `${id}.json`);
    let filme;
    if (fichas?.has(id)) {
      filme = fichas.get(id);
      writeFileSync(filmePath, `${JSON.stringify(filme, null, 2)}\n`);
    } else if (existsSync(filmePath)) {
      filme = JSON.parse(readFileSync(filmePath, "utf8"));
    } else {
      throw new Error(`filme ${id} ausente do pool`);
    }

    const elencoPath = path.join(elencoDir, `${id}.json`);
    if (elencos?.has(id)) {
      writeFileSync(elencoPath, `${JSON.stringify(elencos.get(id), null, 2)}\n`);
    } else if (!existsSync(elencoPath)) {
      throw new Error(`elenco/${id}.json ausente`);
    }

    results.push(filme);
  }

  writeFileSync(path.join(raiz, "now_playing.json"), `${JSON.stringify({ results }, null, 2)}\n`);
  return { ids, totalCartaz: ids.length };
}
