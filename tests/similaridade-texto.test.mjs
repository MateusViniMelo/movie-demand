import assert from "node:assert/strict";
import test from "node:test";
import { recomendar } from "../lib/recomendacoes.mjs";
import { cosseno, termos, vetoresTfIdf } from "../lib/similaridade-texto.mjs";

const filme = (dados) => ({
  id: 1,
  titulo: "F",
  posterPath: "/f.jpg",
  colecaoId: null,
  votos: 0,
  notaMedia: 0,
  generos: [],
  elenco: [],
  sinopse: "",
  ...dados,
});

test("R7-01 termos tiram acento, stopwords e cortam no radical", () => {
  assert.deepEqual(termos("A máfia e os mafiosos de Gotham"), ["mafia", "mafios", "gotham"]);
});

test("R7-02 cosseno é 1 para o mesmo texto e 0 sem palavra em comum", () => {
  const v = vetoresTfIdf([
    filme({ id: 1, sinopse: "batman protege gotham" }),
    filme({ id: 2, sinopse: "batman protege gotham" }),
    filme({ id: 3, sinopse: "uma gata perdida nas férias" }),
  ]);
  assert.ok(Math.abs(cosseno(v.get(1), v.get(2)) - 1) < 1e-9);
  assert.equal(cosseno(v.get(1), v.get(3)), 0);
});

test("R7-03 com peso de texto, enredo parecido entra mesmo sem gênero em comum", () => {
  const origem = filme({ id: 1, generos: [1], sinopse: "Batman enfrenta o crime em Gotham City" });
  const parecido = filme({ id: 2, generos: [2], sinopse: "Os vilões fogem do asilo e Batman protege Gotham City" });
  const outro = filme({ id: 3, generos: [3], sinopse: "Uma gata doméstica se perde nas férias" });
  const catalogo = [origem, parecido, outro];
  assert.deepEqual(recomendar(origem, catalogo, { pesoTexto: 0 }).map((f) => f.id), []);
  assert.deepEqual(recomendar(origem, catalogo, { pesoTexto: 0.5 }).map((f) => f.id), [2]);
});
