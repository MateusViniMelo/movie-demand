import assert from "node:assert/strict";
import test from "node:test";
import {
  generosDoPerfil,
  partesDaNota,
  partesDaNotaDoPerfil,
  perfilDosFavoritos,
  recomendar,
  recomendarPeloPerfil,
} from "../lib/recomendacoes.mjs";

function filme(dados) {
  return {
    posterPath: "/p.jpg",
    colecaoId: null,
    votos: 0,
    notaMedia: 0,
    generos: [],
    elenco: [],
    ...dados,
  };
}

const catalogo = [
  filme({ id: 1, generos: [10, 20] }),
  filme({ id: 2, generos: [10] }),
  filme({ id: 3, generos: [20, 30], votos: 50 }),
  filme({ id: 4, generos: [30] }),
  filme({ id: 5, generos: [10, 30], colecaoId: 7 }),
  filme({ id: 6, generos: [40], colecaoId: 7 }),
  filme({ id: 7, generos: [40], elenco: [{ pessoaId: 99, ordem: 0 }] }),
  filme({ id: 8, generos: [10], posterPath: null }),
];

test("RPF-01 com um favorito a nota e a lista são as mesmas de recomendar", () => {
  for (const origem of catalogo) {
    const perfil = perfilDosFavoritos([origem]);
    for (const candidato of catalogo) {
      const antes = partesDaNota(origem, candidato);
      const agora = partesDaNotaDoPerfil(perfil, candidato);
      assert.ok(Math.abs(antes.nota - agora.nota) < 1e-12, `${origem.id}→${candidato.id}`);
      assert.equal(agora.entra, antes.entra);
    }
    assert.deepEqual(
      recomendarPeloPerfil([origem], catalogo).map((item) => item.id),
      recomendar(origem, catalogo).map((item) => item.id),
    );
  }
});

test("RPF-02 o peso de cada gênero é a fração das aparições e soma 1", () => {
  const perfil = perfilDosFavoritos([catalogo[0], catalogo[1], catalogo[1]]);
  assert.deepEqual([...perfil.generos.entries()].sort(), [
    [10, 2 / 3],
    [20, 1 / 3],
  ]);
  const soma = [...perfil.generos.values()].reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(soma - 1) < 1e-12);
});

test("RPF-03 nenhum favorito volta como recomendação", () => {
  const favoritos = [catalogo[0], catalogo[1], catalogo[2]];
  const ids = recomendarPeloPerfil(favoritos, catalogo).map((item) => item.id);
  for (const favorito of favoritos) assert.equal(ids.includes(favorito.id), false);
});

test("RPF-04 o gênero mais favoritado pesa mais", () => {
  // Pesos: gênero 10 = 2/3, gênero 30 = 1/3. Notas: 5 = 0.5, 1 = 1/3, 3 = 1/6.
  const ids = recomendarPeloPerfil([catalogo[1], filme({ id: 20, generos: [10] }), catalogo[3]], catalogo).map(
    (item) => item.id,
  );
  assert.deepEqual(ids, [5, 1, 3]);
});

test("RPF-05 coleção de qualquer favorito entra; elenco sozinho não", () => {
  const ids = recomendarPeloPerfil([catalogo[4], filme({ id: 30, generos: [50], elenco: [{ pessoaId: 99, ordem: 0 }] })], catalogo).map(
    (item) => item.id,
  );
  assert.equal(ids.includes(6), true);
  assert.equal(ids.includes(7), false);
});

test("RPF-06 sem favorito não há recomendação; sem pôster fica de fora", () => {
  assert.deepEqual(recomendarPeloPerfil([], catalogo), []);
  assert.equal(
    recomendarPeloPerfil([catalogo[1]], catalogo).some((item) => item.id === 8),
    false,
  );
});

test("RPF-07 os gêneros do perfil vêm por peso e depois pelo menor id", () => {
  const perfil = perfilDosFavoritos([catalogo[0], catalogo[1], catalogo[3]]);
  assert.deepEqual(generosDoPerfil(perfil), [10, 20, 30]);
  assert.deepEqual(generosDoPerfil(perfil, 1), [10]);
});
