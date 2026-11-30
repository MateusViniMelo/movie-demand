import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import pg from "pg";
import { urlDoPoster } from "../lib/cartaz.mjs";
import { caminhoDoFilme, fichaDoFilme, idDoFilme } from "../lib/filme.mjs";

const env = readFileSync(new URL("../.env", import.meta.url), "utf8");
const databaseUrl = env
  .split("\n")
  .find((line) => line.startsWith("DATABASE_URL="))
  ?.slice("DATABASE_URL=".length)
  .trim();

test("PAG-04 backdrop não vazio vira still w1280 e o título da linha", async () => {
  const ficha = fichaDoFilme({
    titulo: "O Farol",
    posterPath: "/poster.jpg",
    backdropPath: "/fundo.jpg",
  });
  assert.equal(ficha.titulo, "O Farol");
  assert.equal(ficha.fundo, "https://image.tmdb.org/t/p/w1280/fundo.jpg");
  assert.equal(caminhoDoFilme(155), "/filme/155");

  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const rows = await client.query(
      "SELECT titulo, poster_path, backdrop_path FROM filmes WHERE id = 969681",
    );
    const linha = rows.rows[0];
    const semeada = fichaDoFilme({
      titulo: linha.titulo,
      posterPath: linha.poster_path,
      backdropPath: linha.backdrop_path,
    });
    assert.equal(semeada.titulo, "Homem-Aranha: Um Novo Dia");
    assert.equal(semeada.fundo, urlDoPoster(linha.backdrop_path, "w1280"));
    assert.equal(linha.backdrop_path.startsWith("/"), true);
  } finally {
    await client.end();
  }
});

test("PAG-05 sem backdrop o still é o pôster w1280", () => {
  const nulo = fichaDoFilme({
    titulo: "Sem fundo",
    posterPath: "/poster.jpg",
    backdropPath: null,
  });
  assert.equal(nulo.titulo, "Sem fundo");
  assert.equal(nulo.fundo, "https://image.tmdb.org/t/p/w1280/poster.jpg");

  const vazio = fichaDoFilme({
    titulo: "Sem fundo",
    posterPath: "/poster.jpg",
    backdropPath: "",
  });
  assert.equal(vazio.fundo, "https://image.tmdb.org/t/p/w1280/poster.jpg");
});

test("PAG-06 sem backdrop e sem pôster o fundo é nulo e o título fica", () => {
  const nulos = fichaDoFilme({
    titulo: "Só o nome",
    posterPath: null,
    backdropPath: null,
  });
  assert.equal(nulos.titulo, "Só o nome");
  assert.equal(nulos.fundo, null);

  const vazios = fichaDoFilme({
    titulo: "Só o nome",
    posterPath: "",
    backdropPath: "",
  });
  assert.equal(vazios.titulo, "Só o nome");
  assert.equal(vazios.fundo, null);
});

test("a leitura pede still, meta, sinopse, trailerUrl e elencos (sem player/dump)", () => {
  const fonte = readFileSync(new URL("../lib/filme-db.ts", import.meta.url), "utf8");
  assert.match(fonte, /prisma\.filme\.findUnique/);
  assert.match(fonte, /where:\s*\{\s*id\s*\}/);
  const inicio = fonte.indexOf("const selectFilme");
  const fim = fonte.indexOf("} as const;", inicio);
  assert.ok(inicio >= 0 && fim > inicio, "selectFilme");
  const select = fonte.slice(inicio, fim);
  assert.match(select, /id:\s*true/);
  assert.match(select, /titulo:\s*true/);
  assert.match(select, /posterPath:\s*true/);
  assert.match(select, /backdropPath:\s*true/);
  assert.match(select, /dataLancamento:\s*true/);
  assert.match(select, /duracaoMin:\s*true/);
  assert.match(select, /notaMedia:\s*true/);
  assert.match(select, /votos:\s*true/);
  assert.match(select, /sinopse:\s*true/);
  assert.match(select, /trailerUrl:\s*true/);
  assert.match(
    select,
    /generos:\s*\{\s*select:\s*\{\s*genero:\s*\{\s*select:\s*\{\s*id:\s*true,\s*nome:\s*true/,
  );
  assert.match(select, /elencos:\s*\{/);
  assert.match(select, /personagem:\s*true/);
  assert.match(select, /ordem:\s*true/);
  assert.match(select, /pessoaId:\s*true/);
  assert.match(select, /pessoa:\s*\{\s*select:\s*\{\s*nome:\s*true,\s*fotoPath:\s*true/);
  for (const campo of [
    "player",
    "orcamento",
    "receita",
    "tagline",
    "popularidade",
    "homepage",
    "empresas",
    "softcore",
    "tituloOriginal",
  ]) {
    assert.equal(select.includes(campo), false, campo);
  }
});

test("PAG-16 a ficha expõe a sinopse do catálogo e omite vazia", () => {
  const comTexto = fichaDoFilme({
    titulo: "O Farol",
    sinopse: "  Dois faroleiros numa ilha remota.  ",
  });
  assert.equal(comTexto.sinopse, "Dois faroleiros numa ilha remota.");

  const vazia = fichaDoFilme({
    titulo: "Sem texto",
    sinopse: "   ",
  });
  assert.equal(vazia.sinopse, "");

  const ausente = fichaDoFilme({
    titulo: "Sem campo",
  });
  assert.equal(ausente.sinopse, "");
});

test("PAG-21 a ficha lista pôster e fundo sem duplicar o mesmo arquivo", () => {
  const ambos = fichaDoFilme({
    titulo: "O Farol",
    posterPath: "/poster.jpg",
    backdropPath: "/fundo.jpg",
  });
  assert.deepEqual(
    ambos.imagens.map((item) => item.tipo),
    ["poster", "fundo"],
  );
  assert.equal(ambos.imagens[0].src, "https://image.tmdb.org/t/p/w780/poster.jpg");
  assert.equal(ambos.imagens[0].alt, "Pôster de O Farol");
  assert.equal(ambos.imagens[1].src, "https://image.tmdb.org/t/p/w1280/fundo.jpg");
  assert.equal(ambos.imagens[1].alt, "Cena de O Farol");

  const soPoster = fichaDoFilme({
    titulo: "Só pôster",
    posterPath: "/p.jpg",
    backdropPath: null,
  });
  assert.deepEqual(
    soPoster.imagens.map((item) => item.tipo),
    ["poster"],
  );

  const soFundo = fichaDoFilme({
    titulo: "Só fundo",
    posterPath: null,
    backdropPath: "/b.jpg",
  });
  assert.deepEqual(
    soFundo.imagens.map((item) => item.tipo),
    ["fundo"],
  );

  const nenhum = fichaDoFilme({
    titulo: "Nada",
    posterPath: "",
    backdropPath: null,
  });
  assert.deepEqual(nenhum.imagens, []);
});

test("PAG-18 a ficha expõe URL e embed do trailer ou null", () => {
  const comTrailer = fichaDoFilme({
    titulo: "Batman",
    trailerUrl: "https://www.youtube.com/watch?v=oFJ7Yry2p18",
  });
  assert.equal(comTrailer.trailerUrl, "https://www.youtube.com/watch?v=oFJ7Yry2p18");
  assert.equal(
    comTrailer.trailerEmbed,
    "https://www.youtube-nocookie.com/embed/oFJ7Yry2p18",
  );

  const curto = fichaDoFilme({
    titulo: "Curto",
    trailerUrl: "https://youtu.be/bwt2-nyEP0A",
  });
  assert.equal(curto.trailerEmbed, "https://www.youtube-nocookie.com/embed/bwt2-nyEP0A");

  const nulo = fichaDoFilme({ titulo: "Sem trailer", trailerUrl: null });
  assert.equal(nulo.trailerUrl, null);
  assert.equal(nulo.trailerEmbed, null);

  const ausente = fichaDoFilme({ titulo: "Sem campo" });
  assert.equal(ausente.trailerUrl, null);
  assert.equal(ausente.trailerEmbed, null);

  const vazio = fichaDoFilme({ titulo: "Vazio", trailerUrl: "" });
  assert.equal(vazio.trailerUrl, null);
  assert.equal(vazio.trailerEmbed, null);

  const espacos = fichaDoFilme({ titulo: "Espaços", trailerUrl: "   " });
  assert.equal(espacos.trailerUrl, null);
  assert.equal(espacos.trailerEmbed, null);

  const invalido = fichaDoFilme({
    titulo: "Inválido",
    trailerUrl: "https://example.com/watch?v=abc",
  });
  assert.equal(invalido.trailerUrl, "https://example.com/watch?v=abc");
  assert.equal(invalido.trailerEmbed, null);
});

test("PAG-14 a meta junta ano, duração e gêneros sem a nota da seed", () => {
  const ficha = fichaDoFilme({
    titulo: "O Farol",
    posterPath: "/poster.jpg",
    backdropPath: "/fundo.jpg",
    dataLancamento: new Date("2019-10-18T00:00:00.000Z"),
    duracaoMin: 109,
    notaMedia: 7.5,
    votos: 1200,
    generos: [
      { genero: { id: 27, nome: "Terror" } },
      { genero: { id: 18, nome: "Drama" } },
    ],
  });
  assert.equal(ficha.meta, "2019 · 1 h e 49 min · Terror · Drama");
  assert.equal(ficha.detalhe, "1 h e 49 min · 18/10/2019");
  assert.equal(ficha.ano, "2019");
  assert.equal(ficha.data, "18/10/2019");
  assert.equal(ficha.duracao, "1 h e 49 min");
  assert.equal(ficha.mediaComunidade, null);
  assert.equal(ficha.notaDoUsuario, null);
  assert.equal("nota" in ficha, false);
  assert.deepEqual(ficha.generos, [
    { id: 27, nome: "Terror" },
    { id: 18, nome: "Drama" },
  ]);
});

test("PAG-15 a meta omite partes inválidas e só separa o que existe", () => {
  const semGeneros = fichaDoFilme({
    titulo: "X",
    dataLancamento: new Date("2024-01-01T00:00:00.000Z"),
    duracaoMin: 90,
    notaMedia: 8,
    votos: 10,
    generos: [],
  });
  assert.equal(semGeneros.meta, "2024 · 1 h e 30 min");
  assert.equal(semGeneros.mediaComunidade, null);

  const soTitulo = fichaDoFilme({
    titulo: "Vazio",
    dataLancamento: null,
    duracaoMin: 0,
    notaMedia: 0,
    votos: 0,
    generos: [
      { genero: { id: 1, nome: "" } },
      { genero: { id: 2, nome: "   " } },
      { genero: { id: 0, nome: "Inválido" } },
      { genero: { nome: "Sem id" } },
    ],
  });
  assert.equal(soTitulo.meta, "");
  assert.equal(soTitulo.detalhe, "");
  assert.deepEqual(soTitulo.generos, []);

  const comGenero = fichaDoFilme({
    titulo: "Sem votos",
    dataLancamento: new Date("2020-05-01T00:00:00.000Z"),
    duracaoMin: 100,
    notaMedia: 9.1,
    votos: 0,
    generos: [{ genero: { id: 28, nome: "Ação" } }],
  });
  assert.equal(comGenero.meta, "2020 · 1 h e 40 min · Ação");
  assert.deepEqual(comGenero.generos, [{ id: 28, nome: "Ação" }]);

  const anoInvalido = fichaDoFilme({
    titulo: "Sem ano",
    dataLancamento: new Date("invalid"),
    duracaoMin: 45,
    notaMedia: 6,
    votos: 1,
    generos: [{ genero: { id: 53, nome: "Suspense" } }],
  });
  assert.equal(anoInvalido.meta, "45 min · Suspense");
});

test("PAG-24 a ficha recebe média da comunidade e nota do usuário", () => {
  const comAvaliacoes = fichaDoFilme(
    { titulo: "O Farol", dataLancamento: new Date("2019-10-18T00:00:00.000Z"), duracaoMin: 109 },
    { mediaComunidade: { media: 4, quantidade: 2 }, notaDoUsuario: 5 },
  );
  assert.deepEqual(comAvaliacoes.mediaComunidade, { media: "4,0", quantidade: 2 });
  assert.equal(comAvaliacoes.notaDoUsuario, 5);
  assert.equal(comAvaliacoes.meta.includes("4,0"), false);
  assert.equal(comAvaliacoes.meta.includes("7,5"), false);

  const semAvaliacoes = fichaDoFilme(
    { titulo: "X", notaMedia: 8.5, votos: 999 },
    { mediaComunidade: null, notaDoUsuario: null },
  );
  assert.equal(semAvaliacoes.mediaComunidade, null);
  assert.equal(semAvaliacoes.notaDoUsuario, null);

  const mediaSozinha = fichaDoFilme(
    { titulo: "Y" },
    { mediaComunidade: { media: 3.5, quantidade: 1 } },
  );
  assert.deepEqual(mediaSozinha.mediaComunidade, { media: "3,5", quantidade: 1 });
  assert.equal(mediaSozinha.notaDoUsuario, null);

  const zeroAvaliacoes = fichaDoFilme(
    { titulo: "Z" },
    { mediaComunidade: { media: 0, quantidade: 0 }, notaDoUsuario: 3 },
  );
  assert.equal(zeroAvaliacoes.mediaComunidade, null);
  assert.equal(zeroAvaliacoes.notaDoUsuario, 3);

  const notaInvalida = fichaDoFilme({ titulo: "W" }, { notaDoUsuario: 6 });
  assert.equal(notaInvalida.notaDoUsuario, null);
});
test("PAG-19 o elenco principal ordena por ordem, desempata por pessoaId e corta em 8", () => {
  const ficha = fichaDoFilme({
    titulo: "O Farol",
    elencos: [
      {
        pessoaId: 20,
        ordem: 2,
        personagem: "Wake",
        pessoa: { nome: "Willem Dafoe", fotoPath: "/w.jpg" },
      },
      {
        pessoaId: 10,
        ordem: 1,
        personagem: "Winslow",
        pessoa: { nome: "Robert Pattinson", fotoPath: "/r.jpg" },
      },
      { pessoaId: 5, ordem: 1, personagem: "Extra", pessoa: { nome: "Antes no empate" } },
      { pessoaId: 31, ordem: 9, personagem: "Nove", pessoa: { nome: "Fora do teto" } },
      { pessoaId: 32, ordem: 3, personagem: "Três", pessoa: { nome: "A", fotoPath: "" } },
      { pessoaId: 33, ordem: 4, personagem: "Quatro", pessoa: { nome: "B", fotoPath: null } },
      { pessoaId: 34, ordem: 5, personagem: "Cinco", pessoa: { nome: "C" } },
      { pessoaId: 35, ordem: 6, personagem: "Seis", pessoa: { nome: "D" } },
      { pessoaId: 36, ordem: 7, personagem: "Sete", pessoa: { nome: "E" } },
      { pessoaId: 37, ordem: 8, personagem: "Oito", pessoa: { nome: "F" } },
    ],
  });
  assert.deepEqual(ficha.elenco, [
    { pessoaId: 5, nome: "Antes no empate", personagem: "Extra", foto: null },
    {
      pessoaId: 10,
      nome: "Robert Pattinson",
      personagem: "Winslow",
      foto: "https://image.tmdb.org/t/p/w185/r.jpg",
    },
    {
      pessoaId: 20,
      nome: "Willem Dafoe",
      personagem: "Wake",
      foto: "https://image.tmdb.org/t/p/w185/w.jpg",
    },
    { pessoaId: 32, nome: "A", personagem: "Três", foto: null },
    { pessoaId: 33, nome: "B", personagem: "Quatro", foto: null },
    { pessoaId: 34, nome: "C", personagem: "Cinco", foto: null },
    { pessoaId: 35, nome: "D", personagem: "Seis", foto: null },
    { pessoaId: 36, nome: "E", personagem: "Sete", foto: null },
  ]);
  assert.equal(ficha.elenco.length, 8);
  assert.equal(
    ficha.elenco.some((pessoa) => pessoa.nome === "Fora do teto" || pessoa.nome === "F"),
    false,
  );
});

test("PAG-20 sem linhas de elenco a ficha devolve lista vazia", () => {
  assert.deepEqual(fichaDoFilme({ titulo: "Vazio" }).elenco, []);
  assert.deepEqual(fichaDoFilme({ titulo: "Vazio", elencos: [] }).elenco, []);
  assert.deepEqual(
    fichaDoFilme({
      titulo: "Só nome em branco",
      elencos: [{ pessoaId: 1, ordem: 0, personagem: "X", pessoa: { nome: "   " } }],
    }).elenco,
    [],
  );
});

test("PAG-08 id fora do catálogo não é inteiro positivo seguro", () => {
  assert.equal(idDoFilme("155"), 155);
  assert.equal(idDoFilme("969681"), 969681);
  assert.equal(idDoFilme("0"), null);
  assert.equal(idDoFilme("01"), null);
  assert.equal(idDoFilme("1.5"), null);
  assert.equal(idDoFilme("-3"), null);
  assert.equal(idDoFilme("abc"), null);
  assert.equal(idDoFilme(""), null);
  assert.equal(idDoFilme(" 12"), null);
  assert.equal(idDoFilme("9007199254740993"), null);
  assert.equal(idDoFilme("2147483647"), 2147483647);
  assert.equal(idDoFilme("2147483648"), null);
});
