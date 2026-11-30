import assert from "node:assert/strict";
import test from "node:test";
import { compararGostos, recomendarParaDois, recomendarPeloPerfil } from "../lib/recomendacoes.mjs";

function filme(dados) {
  return { posterPath: "/p.jpg", colecaoId: null, votos: 0, notaMedia: 0, generos: [], elenco: [], ...dados };
}

const catalogo = [
  filme({ id: 1, generos: [10] }),
  filme({ id: 2, generos: [10, 20] }),
  filme({ id: 3, generos: [20] }),
  filme({ id: 4, generos: [30] }),
  filme({ id: 5, generos: [10, 30] }),
  filme({ id: 6, generos: [10, 20], votos: 9 }),
  filme({ id: 7, generos: [20, 30] }),
  filme({ id: 8, generos: [40] }),
];
const [f1, f2, f3, f4, f5] = catalogo;

test("AFI-01 a mesma lista tem afinidade 100 e todos os favoritos em comum", () => {
  const { afinidade, emComum } = compararGostos([f1, f2], [f2, f1]);
  assert.equal(afinidade, 100);
  assert.deepEqual(emComum.sort(), [1, 2]);
});

test("AFI-02 a mesma proporção de gêneros vale 100 mesmo sem filme em comum", () => {
  assert.equal(compararGostos([f1, f3], [f2]).afinidade, 100);
  assert.deepEqual(compararGostos([f1, f3], [f2]).emComum, []);
});

test("AFI-03 gêneros sem interseção valem 0", () => {
  const { afinidade, generos } = compararGostos([f1], [f4]);
  assert.equal(afinidade, 0);
  assert.deepEqual(generos, []);
});

test("AFI-04 afinidade é o cosseno dos pesos de gênero, arredondado", () => {
  // A = {10: 1}; B = {10: 1/2, 30: 1/2} → cos = 0.5 / (1 · √0.5) ≈ 0.7071
  assert.equal(compararGostos([f1], [f5]).afinidade, 71);
  assert.equal(compararGostos([f5], [f1]).afinidade, 71);
});

test("AFI-05 sem favorito de um dos lados a afinidade é 0", () => {
  assert.equal(compararGostos([], [f1]).afinidade, 0);
  assert.equal(compararGostos([f1], []).afinidade, 0);
});

test("AFI-06 os gêneros em comum vêm pelo menor peso entre os dois", () => {
  // A = {10: 2/3, 20: 1/3}; B = {20: 2/3, 10: 1/3} → empate 1/3, menor id primeiro
  assert.deepEqual(compararGostos([f1, f2], [f3, f2]).generos, [10, 20]);
  // A = {10: 1}; B = {10: 1/2, 30: 1/2} → só 10 em comum
  assert.deepEqual(compararGostos([f1], [f5]).generos, [10]);
});

test("JUN-01 juntos só entra o que agrada aos dois", () => {
  // A = {10: 1}, B = {20: 1}. 2 e 6 valem √(0.5 · 0.5) = 0.5 (6 tem mais votos);
  // 5 e 7 só agradam a um lado e ficam de fora.
  assert.deepEqual(
    recomendarParaDois([f1], [f3], catalogo).map((item) => item.id),
    [6, 2],
  );
});

test("JUN-02 nenhum favorito de qualquer um dos dois volta", () => {
  const ids = recomendarParaDois([f1, f2], [f3, catalogo[5]], catalogo).map((item) => item.id);
  for (const id of [1, 2, 3, 6]) assert.equal(ids.includes(id), false);
});

test("JUN-03 com o mesmo gosto, juntos é a recomendação de um só", () => {
  assert.deepEqual(
    recomendarParaDois([f2], [f2], catalogo).map((item) => item.id),
    recomendarPeloPerfil([f2], catalogo).map((item) => item.id),
  );
});

test("JUN-04 sem favorito de um dos lados não há recomendação", () => {
  assert.deepEqual(recomendarParaDois([], [f1], catalogo), []);
  assert.deepEqual(recomendarParaDois([f1], [], catalogo), []);
});
