// SPEC_DEVIATION: the seed writes with `pg` instead of PrismaClient.
// Reason: generated/prisma/client.ts imports extensionless TypeScript, which `node prisma/seed.mjs` cannot load.

import "dotenv/config";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import pg from "pg";

const LISTAS = ["popular", "now_playing", "upcoming", "top_rated"];

function validarFilme(filme, generoIds, raiz) {
  for (const genero of filme.genres ?? []) {
    if (!generoIds.has(genero.id)) {
      throw new Error(`genero ${genero.id} não está no catálogo`);
    }
  }
  const elencoPath = path.join(raiz, "elenco", `${filme.id}.json`);
  if (!existsSync(elencoPath)) {
    throw new Error(`elenco/${filme.id}.json ausente`);
  }
  const elenco = JSON.parse(readFileSync(elencoPath, "utf8"));
  if (!Array.isArray(elenco.cast)) {
    throw new Error(`elenco/${filme.id}.json sem array cast`);
  }
  return elenco.cast;
}

export function carregarCatalogo(raiz) {
  const generos = JSON.parse(readFileSync(path.join(raiz, "generos.json"), "utf8")).genres;
  const generoIds = new Set(generos.map((genero) => genero.id));
  const filmes = new Map();
  const colecoes = new Map();
  const posicoes = [];

  const poolDir = path.join(raiz, "filmes");
  if (!existsSync(poolDir)) {
    throw new Error("pool filmes/ ausente");
  }
  for (const nome of readdirSync(poolDir)) {
    if (!nome.endsWith(".json")) continue;
    const filme = JSON.parse(readFileSync(path.join(poolDir, nome), "utf8"));
    const cast = validarFilme(filme, generoIds, raiz);
    filmes.set(filme.id, { filme, cast });
    if (filme.belongs_to_collection && !colecoes.has(filme.belongs_to_collection.id)) {
      colecoes.set(filme.belongs_to_collection.id, filme.belongs_to_collection);
    }
  }

  for (const slug of LISTAS) {
    const data = JSON.parse(readFileSync(path.join(raiz, `${slug}.json`), "utf8"));
    if (!Array.isArray(data.results) || data.results.length !== 20) {
      throw new Error(`lista ${slug} precisa ter 20 filmes`);
    }
    data.results.forEach((entrada, index) => {
      if (!filmes.has(entrada.id)) {
        throw new Error(`filme ${entrada.id} ausente do pool`);
      }
      posicoes.push({ slug, filmeId: entrada.id, posicao: index + 1 });
    });
  }

  const pessoas = new Map();
  const creditos = [];
  for (const { filme, cast } of filmes.values()) {
    for (const credito of cast) {
      if (!pessoas.has(credito.id)) pessoas.set(credito.id, credito);
      creditos.push({ filmeId: filme.id, credito });
    }
  }

  return { generos, colecoes: [...colecoes.values()], filmes: [...filmes.values()], pessoas: [...pessoas.values()], creditos, posicoes };
}

async function insertMany(client, table, columns, rows, casts = [], onConflict = "") {
  if (rows.length === 0) return;
  for (let offset = 0; offset < rows.length; offset += 200) {
    const slice = rows.slice(offset, offset + 200);
    const values = [];
    const tuples = slice.map((row) => {
      const marks = row.map((value, column) => {
        values.push(value);
        const mark = `$${values.length}`;
        return casts[column] ? `${mark}::${casts[column]}` : mark;
      });
      return `(${marks.join(", ")})`;
    });
    await client.query(
      `INSERT INTO ${table} (${columns.join(", ")}) VALUES ${tuples.join(", ")}${onConflict ? ` ${onConflict}` : ""}`,
      values,
    );
  }
}

const FILME_COLS = [
  "id",
  "titulo",
  "titulo_original",
  "sinopse",
  "tagline",
  "data_lancamento",
  "duracao_min",
  "popularidade",
  "adulto",
  "video",
  "softcore",
  "idioma_original",
  "imdb_id",
  "homepage",
  "poster_path",
  "backdrop_path",
  "orcamento",
  "receita",
  "status",
  "paises_origem",
  "empresas",
  "paises_producao",
  "idiomas",
  "colecao_id",
  "trailer_url",
];

const FILME_UPDATE = `ON CONFLICT (id) DO UPDATE SET ${FILME_COLS.filter((c) => c !== "id")
  .map((c) => `${c} = EXCLUDED.${c}`)
  .join(", ")}`;

const FILME_CASTS = [
  null, null, null, null, null, null, null, null, null, null,
  null, null, null, null, null, null, null, null, null,
  "jsonb", "jsonb", "jsonb", "jsonb", null, null,
];

function linhaFilme(filme) {
  return [
    filme.id,
    filme.title,
    filme.original_title,
    filme.overview ?? "",
    filme.tagline,
    filme.release_date,
    filme.runtime,
    filme.popularity,
    filme.adult,
    filme.video,
    filme.softcore,
    filme.original_language,
    filme.imdb_id,
    filme.homepage,
    filme.poster_path,
    filme.backdrop_path,
    filme.budget,
    String(filme.revenue),
    filme.status,
    JSON.stringify(filme.origin_country),
    JSON.stringify(filme.production_companies),
    JSON.stringify(filme.production_countries),
    JSON.stringify(filme.spoken_languages),
    filme.belongs_to_collection?.id ?? null,
    filme.trailer_url ?? null,
  ];
}

export async function semear(client, raiz) {
  const catalogo = carregarCatalogo(raiz);
  await client.query("BEGIN");
  try {
    await insertMany(
      client,
      "listas",
      ["slug"],
      LISTAS.map((slug) => [slug]),
      [],
      "ON CONFLICT (slug) DO NOTHING",
    );
    await insertMany(
      client,
      "generos",
      ["id", "nome"],
      catalogo.generos.map((genero) => [genero.id, genero.name]),
      [],
      "ON CONFLICT (id) DO UPDATE SET nome = EXCLUDED.nome",
    );
    await insertMany(
      client,
      "colecoes",
      ["id", "nome", "poster_path", "backdrop_path"],
      catalogo.colecoes.map((colecao) => [colecao.id, colecao.name, colecao.poster_path, colecao.backdrop_path]),
      [],
      "ON CONFLICT (id) DO UPDATE SET nome = EXCLUDED.nome, poster_path = EXCLUDED.poster_path, backdrop_path = EXCLUDED.backdrop_path",
    );
    await insertMany(
      client,
      "filmes",
      FILME_COLS,
      catalogo.filmes.map(({ filme }) => linhaFilme(filme)),
      FILME_CASTS,
      FILME_UPDATE,
    );
    const vinculos = [];
    const vinculosVistos = new Set();
    for (const { filme } of catalogo.filmes) {
      for (const genero of filme.genres ?? []) {
        const chave = `${filme.id}:${genero.id}`;
        if (vinculosVistos.has(chave)) continue;
        vinculosVistos.add(chave);
        vinculos.push([filme.id, genero.id]);
      }
    }
    await insertMany(
      client,
      "filme_generos",
      ["filme_id", "genero_id"],
      vinculos,
      [],
      "ON CONFLICT (filme_id, genero_id) DO NOTHING",
    );
    await insertMany(
      client,
      "pessoas",
      ["id", "nome", "nome_original", "sexo", "departamento", "popularidade", "adulto", "foto_path"],
      catalogo.pessoas.map((pessoa) => [
        pessoa.id,
        pessoa.name,
        pessoa.original_name,
        pessoa.gender,
        pessoa.known_for_department,
        pessoa.popularity,
        pessoa.adult,
        pessoa.profile_path,
      ]),
      [],
      "ON CONFLICT (id) DO UPDATE SET nome = EXCLUDED.nome, nome_original = EXCLUDED.nome_original, sexo = EXCLUDED.sexo, departamento = EXCLUDED.departamento, popularidade = EXCLUDED.popularidade, adulto = EXCLUDED.adulto, foto_path = EXCLUDED.foto_path",
    );
    await insertMany(
      client,
      "elenco",
      ["credit_id", "filme_id", "pessoa_id", "personagem", "ordem", "cast_id"],
      catalogo.creditos.map(({ filmeId, credito }) => [
        credito.credit_id,
        filmeId,
        credito.id,
        credito.character ?? "",
        credito.order,
        credito.cast_id,
      ]),
      [],
      "ON CONFLICT (credit_id) DO UPDATE SET filme_id = EXCLUDED.filme_id, pessoa_id = EXCLUDED.pessoa_id, personagem = EXCLUDED.personagem, ordem = EXCLUDED.ordem, cast_id = EXCLUDED.cast_id",
    );
    await client.query("DELETE FROM lista_filmes");
    await insertMany(
      client,
      "lista_filmes",
      ["lista_slug", "filme_id", "posicao"],
      catalogo.posicoes.map((posicao) => [posicao.slug, posicao.filmeId, posicao.posicao]),
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

const entry = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : "";
if (import.meta.url === entry) {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await semear(client, path.join(path.dirname(fileURLToPath(import.meta.url)), "../data/tmdb"));
  } finally {
    await client.end();
  }
}
