import assert from "node:assert/strict";
import test from "node:test";
import { deuMatch, idDePessoa, ordenarCandidatos, rotuloDaAfinidade } from "../lib/match.mjs";

const filme = (id, generos) => ({ id, titulo: `F${id}`, posterPath: "/p.jpg", colecaoId: null, votos: 0, notaMedia: 0, generos, elenco: [] });

const A = "aaaaaaaa-0000-4000-8000-000000000001";
const B = "bbbbbbbb-0000-4000-8000-000000000002";
const C = "cccccccc-0000-4000-8000-000000000003";

test("MAT-01 maior afinidade de gêneros vem primeiro", () => {
  const meus = [filme(1, [28]), filme(2, [28, 53])];
  const ordem = ordenarCandidatos(meus, [
    { id: A, nome: "Drama", filmes: [filme(3, [18])] },
    { id: B, nome: "Ação", filmes: [filme(4, [28, 53])] },
  ]);
  assert.deepEqual(ordem.map((c) => c.nome), ["Ação", "Drama"]);
  assert.ok(ordem[0].afinidade > ordem[1].afinidade);
});

test("MAT-02 empate de afinidade: mais favoritos em comum, depois id", () => {
  const meus = [filme(1, [28]), filme(2, [28])];
  const ordem = ordenarCandidatos(meus, [
    { id: C, nome: "Sem comum", filmes: [filme(9, [28])] },
    { id: B, nome: "Um comum", filmes: [filme(1, [28])] },
    { id: A, nome: "Outro sem comum", filmes: [filme(8, [28])] },
  ]);
  assert.deepEqual(ordem.map((c) => c.nome), ["Um comum", "Outro sem comum", "Sem comum"]);
  assert.deepEqual(ordem[0].emComum, [1]);
});

test("MAT-03 sem favoritos, de nenhum lado, ninguém aparece", () => {
  assert.deepEqual(ordenarCandidatos([], [{ id: A, nome: "X", filmes: [filme(1, [28])] }]), []);
  assert.deepEqual(ordenarCandidatos([filme(1, [28])], [{ id: A, nome: "X", filmes: [] }]), []);
});

test("MAT-04 match só quando os dois curtiram", () => {
  assert.equal(deuMatch(true, true), true);
  assert.equal(deuMatch(true, false), false);
  assert.equal(deuMatch(false, true), false);
});

test("MAT-05 id de pessoa aceita só UUID", () => {
  assert.equal(idDePessoa(A.toUpperCase()), A);
  assert.equal(idDePessoa("1; drop table"), null);
  assert.equal(idDePessoa(42), null);
});

test("MAT-06 rótulo acompanha a afinidade", () => {
  assert.equal(rotuloDaAfinidade(90), "Almas gêmeas do cinema");
  assert.equal(rotuloDaAfinidade(0), "Nada em comum ainda");
});
