import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import {
  aplicarCartaz,
  fichaDoDetalhe,
  garantirGenerosNaFicha,
  trailerUrl,
} from "../lib/atualizar-cartaz.mjs";

function filme(id, titulo = `Filme ${id}`) {
  return {
    adult: false,
    backdrop_path: null,
    belongs_to_collection: null,
    budget: 0,
    genres: [{ id: 28, name: "Ação" }],
    homepage: null,
    id,
    imdb_id: null,
    origin_country: [],
    original_language: "en",
    original_title: titulo,
    overview: "",
    popularity: 1,
    poster_path: null,
    production_companies: [],
    production_countries: [],
    release_date: "2020-01-01",
    revenue: 0,
    runtime: 90,
    softcore: false,
    spoken_languages: [],
    status: "Released",
    tagline: null,
    title: titulo,
    video: false,
    vote_average: 0,
    vote_count: 0,
    trailer_url: null,
  };
}

test("CART-01 trailer oficial em pt tem preferência", () => {
  assert.equal(
    trailerUrl({
      results: [
        { site: "YouTube", key: "en1", type: "Trailer", official: true, iso_639_1: "en" },
        { site: "YouTube", key: "pt1", type: "Trailer", official: true, iso_639_1: "pt" },
      ],
    }),
    "https://www.youtube.com/watch?v=pt1",
  );
});

test("CART-02 fichaDoDetalhe inclui softcore false e trailer_url", () => {
  const ficha = fichaDoDetalhe(
    {
      id: 9,
      title: "X",
      original_title: "X",
      overview: "sinopse",
      adult: false,
      video: false,
      budget: 1,
      revenue: 2,
      runtime: 100,
      genres: [],
      release_date: "2024-01-01",
    },
    { results: [{ site: "YouTube", key: "abc", type: "Trailer", official: true, iso_639_1: "en" }] },
  );
  assert.equal(ficha.softcore, false);
  assert.equal(ficha.trailer_url, "https://www.youtube.com/watch?v=abc");
  assert.equal(ficha.id, 9);
});

test("CART-03 aplicarCartaz atualiza now_playing e mantém deslocados no pool", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "cartaz-"));
  try {
    await mkdir(path.join(dir, "filmes"), { recursive: true });
    await mkdir(path.join(dir, "elenco"), { recursive: true });
    const antigo = filme(100, "Antigo");
    await writeFile(path.join(dir, "filmes", "100.json"), JSON.stringify(antigo));
    await writeFile(path.join(dir, "elenco", "100.json"), JSON.stringify({ id: 100, cast: [] }));
    await writeFile(
      path.join(dir, "now_playing.json"),
      JSON.stringify({ results: [antigo, ...Array.from({ length: 19 }, (_, i) => filme(200 + i))] }),
    );

    const ids = Array.from({ length: 20 }, (_, i) => 1000 + i);
    const fichas = new Map(ids.map((id) => [id, filme(id)]));
    const elencos = new Map(ids.map((id) => [id, { id, cast: [] }]));
    const saida = aplicarCartaz(dir, { ids, fichas, elencos });
    assert.equal(saida.totalCartaz, 20);
    assert.equal("totalPool" in saida, false);

    const lista = JSON.parse(readFileSync(path.join(dir, "now_playing.json"), "utf8"));
    assert.equal(lista.results.length, 20);
    assert.equal(lista.results[0].id, 1000);
    assert.equal(existsSync(path.join(dir, "filmes", "100.json")), true);
    assert.equal(existsSync(path.join(dir, "elenco", "100.json")), true);
    assert.equal(lista.results.some((f) => f.id === 100), false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("CART-04 garantirGenerosNaFicha mescla gênero ausente sem duplicar", () => {
  const base = filme(9, "X");
  const { ficha, mudou } = garantirGenerosNaFicha(base, [
    { id: 28, name: "Ação" },
    { id: 16, name: "Animação" },
  ]);
  assert.equal(mudou, true);
  assert.deepEqual(
    ficha.genres.map((g) => g.id),
    [28, 16],
  );
  const deNovo = garantirGenerosNaFicha(ficha, [{ id: 16, name: "Animação" }]);
  assert.equal(deNovo.mudou, false);
});
