import assert from "node:assert/strict";
import test from "node:test";
import {
  decidirRecomendacao,
  filmesComMotivo,
  motivosDaRecomendacao,
  motivosDoPerfil,
  perfilDosFavoritos,
  textoDoMotivo,
} from "../lib/recomendacoes.mjs";

const filme = (dados) => ({
  id: 1,
  titulo: "F",
  posterPath: "/f.jpg",
  colecaoId: null,
  votos: 0,
  notaMedia: 0,
  generos: [],
  elenco: [],
  ...dados,
});
const nomes = new Map([
  [28, "Ação"],
  [53, "Thriller"],
  [80, "Crime"],
]);

test("R4-01 motivos trazem coleção, elenco e gêneros em comum", () => {
  const origem = filme({ id: 1, colecaoId: 9, generos: [28, 80], elenco: [{ pessoaId: 5, ordem: 0 }] });
  const candidato = filme({ id: 2, colecaoId: 9, generos: [53, 80, 28], elenco: [{ pessoaId: 5, ordem: 3 }] });
  assert.deepEqual(motivosDaRecomendacao(origem, candidato), { enredo: false, colecao: true, elenco: true, generos: [80, 28] });
});

test("R4-02 o texto tem no máximo duas partes, coleção e elenco primeiro", () => {
  assert.equal(textoDoMotivo({ colecao: true, elenco: true, generos: [28] }, nomes), "Mesma coleção · Elenco em comum");
  assert.equal(textoDoMotivo({ colecao: true, elenco: false, generos: [28, 80] }, nomes), "Mesma coleção · Ação");
  assert.equal(textoDoMotivo({ colecao: false, elenco: false, generos: [28, 53, 80] }, nomes), "Ação · Thriller");
  assert.equal(textoDoMotivo({ colecao: false, elenco: false, generos: [99] }, nomes), "");
  assert.equal(textoDoMotivo({ enredo: true, colecao: false, elenco: false, generos: [28] }, nomes), "Enredo parecido · Ação");
});

test("R4-03 no perfil, o gênero de maior peso vem primeiro", () => {
  const perfil = perfilDosFavoritos([
    filme({ id: 10, generos: [80] }),
    filme({ id: 11, generos: [80, 28] }),
  ]);
  const motivo = motivosDoPerfil(perfil, filme({ id: 12, generos: [28, 80] }));
  assert.deepEqual(motivo.generos, [80, 28]);
  assert.equal(textoDoMotivo(motivo, nomes), "Crime · Ação");
});

test("R4-04 a resposta só ganha motivos quando há nomes de gênero", () => {
  const origem = filme({ id: 1, generos: [28] });
  const outro = filme({ id: 2, generos: [28] });
  assert.equal(decidirRecomendacao("1", [origem, outro]).corpo.motivos, undefined);
  assert.deepEqual(decidirRecomendacao("1", [origem, outro], nomes).corpo.motivos, { 2: "Ação" });
});

test("R4-05 filmesComMotivo junta só textos válidos", () => {
  const lista = [
    { id: 2, titulo: "A", src: "/a" },
    { id: 3, titulo: "B", src: "/b" },
  ];
  assert.deepEqual(filmesComMotivo(lista, { motivos: { 2: "Ação", 3: "" } }), [
    { id: 2, titulo: "A", src: "/a", motivo: "Ação" },
    { id: 3, titulo: "B", src: "/b" },
  ]);
  assert.deepEqual(filmesComMotivo(lista, null), lista);
});
