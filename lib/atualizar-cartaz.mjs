import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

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
  return { ids, totalPool: ids.length };
}
