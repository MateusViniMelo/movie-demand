import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { cp, mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import pg from "pg";
import { semear } from "../prisma/seed.mjs";

const env = readFileSync(new URL("../.env", import.meta.url), "utf8");
const databaseUrl = env
  .split("\n")
  .find((line) => line.startsWith("DATABASE_URL="))
  ?.slice("DATABASE_URL=".length)
  .trim();

const raiz = new URL("../data/tmdb/", import.meta.url).pathname;
const ESPERADO = {
  filmes: 173,
  generos: 19,
  colecoes: 40,
  pessoas: 6885,
  elenco: 7477,
  listas: 4,
  lista_filmes: 80,
};

async function contagens(client) {
  const totais = {};
  for (const table of Object.keys(ESPERADO)) {
    const rows = await client.query(`SELECT COUNT(*)::int AS total FROM ${table}`);
    totais[table] = rows.rows[0].total;
  }
  return totais;
}

async function limparCatalogo(client) {
  await client.query("DELETE FROM lista_filmes");
  await client.query("DELETE FROM elenco");
  await client.query("DELETE FROM filme_generos");
  await client.query("DELETE FROM filmes");
  await client.query("DELETE FROM pessoas");
  await client.query("DELETE FROM colecoes");
  await client.query("DELETE FROM generos");
  await client.query("DELETE FROM listas");
}

const LISTAS = ["popular", "now_playing", "upcoming", "top_rated"];

function urlsDoRecorte(dir) {
  const urls = new Map();
  const poolDir = path.join(dir, "filmes");
  for (const nome of readdirSync(poolDir)) {
    if (!nome.endsWith(".json")) continue;
    const filme = JSON.parse(readFileSync(path.join(poolDir, nome), "utf8"));
    urls.set(filme.id, filme.trailer_url ?? null);
  }
  return urls;
}

function filmeMinimo(id, generoId = 28) {
  return {
    id,
    title: `Filme ${id}`,
    original_title: `Film ${id}`,
    overview: "",
    tagline: null,
    release_date: "2020-01-01",
    runtime: 90,
    popularity: 1,
    adult: false,
    video: false,
    softcore: false,
    original_language: "en",
    imdb_id: null,
    homepage: null,
    poster_path: null,
    backdrop_path: null,
    budget: 0,
    revenue: 0,
    status: "Released",
    origin_country: [],
    production_companies: [],
    production_countries: [],
    spoken_languages: [],
    belongs_to_collection: null,
    genres: [{ id: generoId, name: "Ação" }],
    trailer_url: null,
  };
}

function creditoMinimo(filmeId) {
  return {
    id: 800000 + filmeId,
    name: `Pessoa ${filmeId}`,
    original_name: `Person ${filmeId}`,
    gender: 0,
    known_for_department: "Acting",
    popularity: 1,
    adult: false,
    profile_path: null,
    cast_id: 1,
    character: "Protagonista",
    credit_id: `cred-${filmeId}`,
    order: 0,
  };
}

async function escreverPoolEElenco(dir, filmes) {
  await mkdir(path.join(dir, "filmes"), { recursive: true });
  await mkdir(path.join(dir, "elenco"), { recursive: true });
  for (const filme of filmes) {
    await writeFile(path.join(dir, "filmes", `${filme.id}.json`), JSON.stringify(filme));
    await writeFile(
      path.join(dir, "elenco", `${filme.id}.json`),
      JSON.stringify({ cast: [creditoMinimo(filme.id)] }),
    );
  }
}

async function diretorio({ listas, poolExtra = [] } = {}) {
  const dir = await mkdtemp(path.join(tmpdir(), "catalogo-"));
  await writeFile(
    path.join(dir, "generos.json"),
    JSON.stringify({ genres: [{ id: 28, name: "Ação" }] }),
  );
  const listFilmes = {};
  const todos = new Map();
  for (const slug of LISTAS) {
    const results = listas?.[slug] ?? Array.from({ length: 20 }, (_, index) => filmeMinimo(1000 + index));
    listFilmes[slug] = results;
    await writeFile(path.join(dir, `${slug}.json`), JSON.stringify({ results: results.map((f) => ({ id: f.id })) }));
    for (const filme of results) todos.set(filme.id, filme);
  }
  for (const filme of poolExtra) todos.set(filme.id, filme);
  await escreverPoolEElenco(dir, [...todos.values()]);
  return dir;
}

let cadeia = Promise.resolve();

function emSerie(run) {
  const resultado = cadeia.then(run, run);
  cadeia = resultado.then(
    () => {},
    () => {},
  );
  return resultado;
}

async function comCliente(run) {
  return emSerie(async () => {
    const client = new pg.Client({ connectionString: databaseUrl });
    await client.connect();
    try {
      return await run(client);
    } finally {
      await client.end();
    }
  });
}

test("CAT o seed persiste o recorte de data/tmdb", async (t) => {
  await emSerie(async () => {
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await t.test("CAT-21 as contagens do recorte", async () => {
      await limparCatalogo(client);
      await semear(client, raiz);
      assert.deepEqual(await contagens(client), ESPERADO);
    });

    await t.test("CAT-22 o filme 969681 guarda ficha, receita e coleção", async () => {
      const rows = await client.query(
        `SELECT titulo, duracao_min, orcamento, receita::text AS receita,
                data_lancamento::text AS data_lancamento, colecao_id, empresas
         FROM filmes WHERE id = 969681`,
      );
      const filme = rows.rows[0];
      assert.equal(filme.titulo, "Homem-Aranha: Um Novo Dia");
      assert.equal(filme.duracao_min, 143);
      assert.equal(filme.orcamento, 225000000);
      assert.equal(filme.receita, "2517281128");
      assert.equal(filme.data_lancamento, "2026-07-29");
      assert.equal(filme.colecao_id, 531241);
      assert.equal(filme.empresas.some((empresa) => empresa.name === "Marvel Studios"), true);
    });

    await t.test("CAT-23 filmes não guarda nota_media nem votos da seed", async () => {
      const cols = await client.query(
        `SELECT column_name FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'filmes'
           AND column_name IN ('nota_media', 'votos')
         ORDER BY column_name`,
      );
      assert.deepEqual(cols.rows, []);
    });

    await t.test("CAT-24 o filme 1712451 tem sinopse vazia", async () => {
      const rows = await client.query("SELECT sinopse FROM filmes WHERE id = 1712451");
      assert.equal(rows.rows[0].sinopse, "");
    });

    await t.test("CAT-25 o gênero 28 se chama Ação", async () => {
      const rows = await client.query("SELECT nome FROM generos WHERE id = 28");
      assert.equal(rows.rows[0].nome, "Ação");
    });

    await t.test("CAT-26 Christian Bale interpreta Bruce Wayne no filme 155", async () => {
      const rows = await client.query(
        `SELECT e.filme_id, e.pessoa_id, e.personagem, e.ordem, p.nome
         FROM elenco e
         JOIN pessoas p ON p.id = e.pessoa_id
         WHERE e.credit_id = '52fe4220c3a36847f8005d17'`,
      );
      const credito = rows.rows[0];
      assert.equal(credito.filme_id, 155);
      assert.equal(credito.pessoa_id, 3894);
      assert.equal(credito.nome, "Christian Bale");
      assert.equal(credito.personagem, "Bruce Wayne");
      assert.equal(credito.ordem, 0);
    });

    await t.test("CAT-27 a posição 1 de cada lista", async () => {
      const rows = await client.query(
        `SELECT lista_slug, filme_id FROM lista_filmes WHERE posicao = 1 ORDER BY lista_slug`,
      );
      assert.deepEqual(
        rows.rows.map((row) => [row.lista_slug, row.filme_id]),
        [
          ["now_playing", 1300968],
          ["popular", 969681],
          ["top_rated", 1560520],
          ["upcoming", 1232569],
        ],
      );
    });

    await t.test("CAT-28 cada lista vai de 1 a 20 e onze filmes se repetem", async () => {
      const faixas = await client.query(
        `SELECT lista_slug, COUNT(*)::int AS total, MIN(posicao) AS minima, MAX(posicao) AS maxima
         FROM lista_filmes GROUP BY lista_slug ORDER BY lista_slug`,
      );
      assert.deepEqual(
        faixas.rows.map((row) => [row.lista_slug, row.total, row.minima, row.maxima]),
        [
          ["now_playing", 20, 1, 20],
          ["popular", 20, 1, 20],
          ["top_rated", 20, 1, 20],
          ["upcoming", 20, 1, 20],
        ],
      );
      const repetidos = await client.query(
        `SELECT COUNT(*)::int AS total FROM (
           SELECT filme_id FROM lista_filmes GROUP BY filme_id HAVING COUNT(*) > 1
         ) repetidos`,
      );
      assert.equal(repetidos.rows[0].total, 11);
    });

    await t.test("CAT-29 a segunda execução mantém filmes, elenco e 80 lista_filmes", async () => {
      await semear(client, raiz);
      const totais = await contagens(client);
      assert.equal(totais.filmes, ESPERADO.filmes);
      assert.equal(totais.elenco, ESPERADO.elenco);
      assert.equal(totais.lista_filmes, 80);
    });

    await t.test("CAT-30 lista sem 20 filmes não altera o banco", async () => {
      for (const total of [0, 21]) {
        const dir = await diretorio({
          listas: {
            popular: Array.from({ length: total }, (_, index) => filmeMinimo(3000 + index)),
          },
        });
        try {
          await assert.rejects(() => semear(client, dir), (error) => {
            assert.equal(error.message.includes("popular"), true);
            assert.equal(error.message.includes("20"), true);
            return true;
          });
          const totais = await contagens(client);
          assert.equal(totais.filmes, ESPERADO.filmes);
          assert.equal(totais.elenco, ESPERADO.elenco);
          assert.equal(totais.lista_filmes, 80);
        } finally {
          await rm(dir, { recursive: true, force: true });
        }
      }
    });

    await t.test("CAT-31 elenco ausente não altera o banco", async () => {
      const vinte = Array.from({ length: 20 }, (_, index) => filmeMinimo(index + 1));
      const dir = await diretorio({
        listas: {
          popular: vinte,
          now_playing: vinte,
          upcoming: vinte,
          top_rated: vinte,
        },
      });
      try {
        await rm(path.join(dir, "elenco", "1.json"), { force: true });
        await assert.rejects(() => semear(client, dir), (error) => {
          assert.match(error.message, /elenco\/1\.json/);
          return true;
        });
        const totais = await contagens(client);
        assert.equal(totais.filmes, ESPERADO.filmes);
        assert.equal(totais.elenco, ESPERADO.elenco);
        assert.equal(totais.lista_filmes, 80);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    });

    await t.test("CAT-32 gênero fora do catálogo não altera o banco", async () => {
      const vinte = Array.from({ length: 20 }, (_, index) => filmeMinimo(index + 1));
      vinte[0] = filmeMinimo(1, 99999);
      const dir = await diretorio({
        listas: {
          popular: vinte,
          now_playing: vinte,
          upcoming: vinte,
          top_rated: vinte,
        },
      });
      try {
        await assert.rejects(() => semear(client, dir), (error) => {
          assert.equal(error.message.includes("99999"), true);
          return true;
        });
        const totais = await contagens(client);
        assert.equal(totais.filmes, ESPERADO.filmes);
        assert.equal(totais.elenco, ESPERADO.elenco);
        assert.equal(totais.lista_filmes, 80);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    });
  } finally {
    await client.end();
  }
  });
});

test("CAT-33 filme só no pool entra no banco sem estar nas listas", async () => {
  await comCliente(async (client) => {
    await limparCatalogo(client);
    const base = Array.from({ length: 20 }, (_, index) => filmeMinimo(5000 + index));
    const soPool = filmeMinimo(5999);
    const dir = await diretorio({
      listas: {
        popular: base,
        now_playing: base,
        upcoming: base,
        top_rated: base,
      },
      poolExtra: [soPool],
    });
    try {
      await semear(client, dir);
      const rows = await client.query("SELECT id, titulo FROM filmes WHERE id = 5999");
      assert.equal(rows.rows.length, 1);
      assert.equal(rows.rows[0].titulo, "Filme 5999");
      const nasListas = await client.query(
        "SELECT COUNT(*)::int AS total FROM lista_filmes WHERE filme_id = 5999",
      );
      assert.equal(nasListas.rows[0].total, 0);
      const totais = await contagens(client);
      assert.equal(totais.filmes, 21);
      assert.equal(totais.lista_filmes, 80);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

test("CAT-34 segundo seed não reduz filmes quando o pool encolhe", async () => {
  await comCliente(async (client) => {
    await limparCatalogo(client);
    const base = Array.from({ length: 20 }, (_, index) => filmeMinimo(6000 + index));
    const extra = filmeMinimo(6999);
    const dirCheio = await diretorio({
      listas: {
        popular: base,
        now_playing: base,
        upcoming: base,
        top_rated: base,
      },
      poolExtra: [extra],
    });
    const dirMenor = await diretorio({
      listas: {
        popular: base,
        now_playing: base,
        upcoming: base,
        top_rated: base,
      },
    });
    try {
      await semear(client, dirCheio);
      const depoisDoPrimeiro = await client.query("SELECT COUNT(*)::int AS total FROM filmes");
      assert.equal(depoisDoPrimeiro.rows[0].total, 21);

      await semear(client, dirMenor);
      const depoisDoSegundo = await client.query("SELECT COUNT(*)::int AS total FROM filmes");
      assert.equal(depoisDoSegundo.rows[0].total, 21);
      const retido = await client.query("SELECT id FROM filmes WHERE id = 6999");
      assert.equal(retido.rows.length, 1);
    } finally {
      await rm(dirCheio, { recursive: true, force: true });
      await rm(dirMenor, { recursive: true, force: true });
    }
  });
});

test("CAT-35 filme que sai da lista permanece no banco", async () => {
  await comCliente(async (client) => {
    await limparCatalogo(client);
    const comExtraNaLista = Array.from({ length: 19 }, (_, index) => filmeMinimo(7000 + index));
    const deslocado = filmeMinimo(7099);
    const primeira = [...comExtraNaLista, deslocado];
    const substituto = filmeMinimo(7088);
    const segunda = [...comExtraNaLista, substituto];

    const dir1 = await diretorio({
      listas: {
        popular: primeira,
        now_playing: primeira,
        upcoming: primeira,
        top_rated: primeira,
      },
    });
    const dir2 = await diretorio({
      listas: {
        popular: segunda,
        now_playing: segunda,
        upcoming: segunda,
        top_rated: segunda,
      },
      poolExtra: [deslocado],
    });
    try {
      await semear(client, dir1);
      await semear(client, dir2);

      const filme = await client.query("SELECT id FROM filmes WHERE id = 7099");
      assert.equal(filme.rows.length, 1);
      const naLista = await client.query(
        "SELECT COUNT(*)::int AS total FROM lista_filmes WHERE filme_id = 7099",
      );
      assert.equal(naLista.rows[0].total, 0);
      const substitutoNasListas = await client.query(
        "SELECT COUNT(*)::int AS total FROM lista_filmes WHERE filme_id = 7088",
      );
      assert.equal(substitutoNasListas.rows[0].total, 4);
      const totais = await client.query("SELECT COUNT(*)::int AS total FROM filmes");
      assert.equal(totais.rows[0].total, 21);
    } finally {
      await rm(dir1, { recursive: true, force: true });
      await rm(dir2, { recursive: true, force: true });
    }
  });
});

test("TRL-03 o filme 969681 guarda a URL do trailer", async () => {
  await comCliente(async (client) => {
    await limparCatalogo(client);
    await semear(client, raiz);
    const rows = await client.query("SELECT trailer_url FROM filmes WHERE id = 969681");
    assert.equal(rows.rows[0].trailer_url, "https://www.youtube.com/watch?v=bwt2-nyEP0A");
  });
});

test("TRL-04 o filme 155 guarda a URL do trailer", async () => {
  await comCliente(async (client) => {
    await limparCatalogo(client);
    await semear(client, raiz);
    const rows = await client.query("SELECT trailer_url FROM filmes WHERE id = 155");
    assert.equal(rows.rows[0].trailer_url, "https://www.youtube.com/watch?v=oFJ7Yry2p18");
  });
});

test("TRL-05 o filme 1770234 fica com trailer nulo", async () => {
  await comCliente(async (client) => {
    await limparCatalogo(client);
    await semear(client, raiz);
    const rows = await client.query("SELECT trailer_url FROM filmes WHERE id = 1770234");
    assert.equal(rows.rows[0].trailer_url, null);

    const dir = await mkdtemp(path.join(tmpdir(), "trailer-"));
    try {
      await cp(raiz, dir, { recursive: true });
      const arquivo = path.join(dir, "filmes", "1058424.json");
      const filme = JSON.parse(await readFile(arquivo, "utf8"));
      delete filme.trailer_url;
      await writeFile(arquivo, JSON.stringify(filme));
      await semear(client, dir);
      const ausente = await client.query("SELECT trailer_url FROM filmes WHERE id = 1058424");
      assert.equal(ausente.rows[0].trailer_url, null);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

test("TRL-06 o segundo seed mantém a URL do filme 969681", async () => {
  await comCliente(async (client) => {
    await limparCatalogo(client);
    await semear(client, raiz);
    await semear(client, raiz);
    const rows = await client.query("SELECT trailer_url FROM filmes WHERE id = 969681");
    assert.equal(rows.rows[0].trailer_url, "https://www.youtube.com/watch?v=bwt2-nyEP0A");
  });
});

test("TRL-07 trailers YouTube batem com o pool", async () => {
  await comCliente(async (client) => {
    await limparCatalogo(client);
    await semear(client, raiz);
    const esperado = urlsDoRecorte(raiz);
    const youtubeEsperado = [...esperado.values()].filter((url) =>
      typeof url === "string" && url.startsWith("https://www.youtube.com/watch?v="),
    ).length;
    const rows = await client.query(
      "SELECT COUNT(*)::int AS total FROM filmes WHERE starts_with(trailer_url, 'https://www.youtube.com/watch?v=')",
    );
    assert.equal(rows.rows[0].total, youtubeEsperado);
    const gravados = await client.query("SELECT id, trailer_url FROM filmes");
    assert.equal(gravados.rows.length, esperado.size);
    for (const row of gravados.rows) {
      assert.equal(row.trailer_url, esperado.get(row.id));
    }
  });
});

test("TRL-08 trailers nulos batem com o pool", async () => {
  await comCliente(async (client) => {
    await limparCatalogo(client);
    await semear(client, raiz);
    const esperado = urlsDoRecorte(raiz);
    const nulosEsperados = [...esperado.values()].filter((url) => url == null).length;
    const rows = await client.query("SELECT COUNT(*)::int AS total FROM filmes WHERE trailer_url IS NULL");
    assert.equal(rows.rows[0].total, nulosEsperados);
  });
});

test("CAT-36 cada gênero tem seus 10 mais populares no pool e no banco", async () => {
  const generos = JSON.parse(readFileSync(path.join(raiz, "generos.json"), "utf8")).genres;
  assert.equal(generos.length, 19);

  const top10 = JSON.parse(readFileSync(path.join(raiz, "generos-top10.json"), "utf8"));
  assert.equal(Object.keys(top10).length, 19);

  const idsEsperados = new Set();
  const vinculosEsperados = [];
  for (const genero of generos) {
    const ids = top10[String(genero.id)];
    assert.ok(Array.isArray(ids), `gênero ${genero.id} ausente de generos-top10.json`);
    assert.equal(ids.length, 10, `gênero ${genero.id} deve ter 10 ids`);
    for (const id of ids) {
      assert.equal(typeof id, "number");
      idsEsperados.add(id);
      vinculosEsperados.push({ filmeId: id, generoId: genero.id });
      const fichaPath = path.join(raiz, "filmes", `${id}.json`);
      assert.ok(existsSync(fichaPath), `filmes/${id}.json ausente (gênero ${genero.id})`);
      assert.ok(
        existsSync(path.join(raiz, "elenco", `${id}.json`)),
        `elenco/${id}.json ausente (gênero ${genero.id})`,
      );
      const ficha = JSON.parse(readFileSync(fichaPath, "utf8"));
      assert.ok(
        (ficha.genres ?? []).some((g) => Number(g.id) === genero.id),
        `filme ${id} no top-10 de ${genero.name} (${genero.id}) sem esse gênero na ficha`,
      );
    }
  }

  await comCliente(async (client) => {
    await limparCatalogo(client);
    await semear(client, raiz);
    const rows = await client.query("SELECT id FROM filmes");
    const noBanco = new Set(rows.rows.map((row) => row.id));
    for (const id of idsEsperados) {
      assert.equal(noBanco.has(id), true, `filme ${id} do top-10 por gênero ausente do banco`);
    }
    const vinculos = await client.query("SELECT filme_id, genero_id FROM filme_generos");
    const chaves = new Set(vinculos.rows.map((row) => `${row.filme_id}:${row.genero_id}`));
    for (const { filmeId, generoId } of vinculosEsperados) {
      assert.equal(
        chaves.has(`${filmeId}:${generoId}`),
        true,
        `filme_generos sem vínculo filme ${filmeId} ↔ gênero ${generoId}`,
      );
    }
  });
});

test("CAT-40 Filmes em Cartaz usa o now_playing atual (20 posições)", async () => {
  await comCliente(async (client) => {
    await limparCatalogo(client);
    await semear(client, raiz);
    const rows = await client.query(
      `SELECT filme_id FROM lista_filmes WHERE lista_slug = 'now_playing' ORDER BY posicao`,
    );
    assert.equal(rows.rows.length, 20);
    assert.deepEqual(
      rows.rows.map((row) => row.filme_id),
      [
        1300968, 969681, 1765072, 1538497, 693134, 438631, 1078446, 656908, 1400336, 940009, 1567605,
        1381071, 791523, 1117898, 1286656, 1244523, 1452168, 891621, 1280738, 1437511,
      ],
    );
    const outras = await client.query(
      `SELECT lista_slug, filme_id FROM lista_filmes
       WHERE lista_slug != 'now_playing' AND posicao = 1 ORDER BY lista_slug`,
    );
    assert.deepEqual(
      outras.rows.map((row) => [row.lista_slug, row.filme_id]),
      [
        ["popular", 969681],
        ["top_rated", 1560520],
        ["upcoming", 1232569],
      ],
    );
  });
});

test("CAT-41 filme deslocado de Filmes em Cartaz permanece no pool e no banco", async () => {
  const deslocados = [
    1058424, 1101412, 1400940, 1423191, 1153576, 1400837, 1187326, 1255833, 1375646, 1248832, 1284046,
    1204680, 1263337, 299534, 1281331, 1503762, 1283515, 1465063, 1130948, 1380417,
  ];
  for (const id of deslocados) {
    assert.equal(
      existsSync(path.join(raiz, "filmes", `${id}.json`)),
      true,
      `pool filmes/${id}.json ausente`,
    );
    assert.equal(
      existsSync(path.join(raiz, "elenco", `${id}.json`)),
      true,
      `elenco/${id}.json ausente`,
    );
  }
  await comCliente(async (client) => {
    await limparCatalogo(client);
    await semear(client, raiz);
    const rows = await client.query(
      `SELECT id FROM filmes WHERE id = ANY($1::int[]) ORDER BY id`,
      [deslocados],
    );
    assert.equal(rows.rows.length, deslocados.length);
    const aindaEmCartaz = await client.query(
      `SELECT COUNT(*)::int AS total FROM lista_filmes
       WHERE lista_slug = 'now_playing' AND filme_id = ANY($1::int[])`,
      [deslocados],
    );
    assert.equal(aindaEmCartaz.rows[0].total, 0);
  });
});
