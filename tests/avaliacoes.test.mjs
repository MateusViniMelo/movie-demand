import assert from "node:assert/strict";
import test from "node:test";
import {
  criarRepositorioEmMemoria,
  gravarAvaliacao,
  lerMediaDoFilme,
  lerNotaDoUsuario,
  mediaAposAvaliacao,
  removerAvaliacao,
} from "../lib/avaliacoes.mjs";
const U1 = "aaaaaaaa-0000-4000-8000-000000000001";
const U2 = "bbbbbbbb-0000-4000-8000-000000000002";
const FILME = 969681;

test("AVA-01 pessoa autenticada grava nota 1–5 e lê de volta", async () => {
  const repo = criarRepositorioEmMemoria();
  const resultado = await gravarAvaliacao(repo, { usuarioId: U1, filmeId: FILME, nota: 4 });
  assert.deepEqual(resultado, { ok: true, nota: 4 });
  assert.equal(await lerNotaDoUsuario(repo, { usuarioId: U1, filmeId: FILME }), 4);
});

test("AVA-02 repetir a mesma nota é idempotente", async () => {
  const repo = criarRepositorioEmMemoria();
  await gravarAvaliacao(repo, { usuarioId: U1, filmeId: FILME, nota: 3 });
  const deNovo = await gravarAvaliacao(repo, { usuarioId: U1, filmeId: FILME, nota: 3 });
  assert.deepEqual(deNovo, { ok: true, nota: 3 });
  assert.equal(await lerNotaDoUsuario(repo, { usuarioId: U1, filmeId: FILME }), 3);
  assert.deepEqual(await lerMediaDoFilme(repo, { filmeId: FILME }), { media: 3, quantidade: 1 });
});

test("AVA-03 upsert altera a nota existente", async () => {
  const repo = criarRepositorioEmMemoria();
  await gravarAvaliacao(repo, { usuarioId: U1, filmeId: FILME, nota: 2 });
  const alterada = await gravarAvaliacao(repo, { usuarioId: U1, filmeId: FILME, nota: 5 });
  assert.deepEqual(alterada, { ok: true, nota: 5 });
  assert.equal(await lerNotaDoUsuario(repo, { usuarioId: U1, filmeId: FILME }), 5);
});

test("AVA-04 remover apaga a nota e a média ignora essa avaliação", async () => {
  const repo = criarRepositorioEmMemoria();
  await gravarAvaliacao(repo, { usuarioId: U1, filmeId: FILME, nota: 5 });
  await gravarAvaliacao(repo, { usuarioId: U2, filmeId: FILME, nota: 3 });
  const remocao = await removerAvaliacao(repo, { usuarioId: U1, filmeId: FILME });
  assert.deepEqual(remocao, { ok: true });
  assert.equal(await lerNotaDoUsuario(repo, { usuarioId: U1, filmeId: FILME }), null);
  assert.deepEqual(await lerMediaDoFilme(repo, { filmeId: FILME }), { media: 3, quantidade: 1 });
});

test("AVA-05 sem sessão rejeita gravação e remoção sem gravar", async () => {
  const repo = criarRepositorioEmMemoria();
  const gravacao = await gravarAvaliacao(repo, { usuarioId: null, filmeId: FILME, nota: 4 });
  assert.equal(gravacao.ok, false);
  assert.match(gravacao.erro, /conta/i);
  const remocao = await removerAvaliacao(repo, { usuarioId: undefined, filmeId: FILME });
  assert.equal(remocao.ok, false);
  assert.equal(await lerNotaDoUsuario(repo, { usuarioId: null, filmeId: FILME }), null);
  assert.equal(await lerMediaDoFilme(repo, { filmeId: FILME }), null);
});

test("AVA-06 nota fora de 1–5 (não inteira / fora do intervalo) é rejeitada", async () => {
  const repo = criarRepositorioEmMemoria();
  for (const nota of [0, 6, 3.5, "4", NaN, null]) {
    const resultado = await gravarAvaliacao(repo, { usuarioId: U1, filmeId: FILME, nota });
    assert.equal(resultado.ok, false, `deveria rejeitar ${String(nota)}`);
  }
  assert.equal(await lerNotaDoUsuario(repo, { usuarioId: U1, filmeId: FILME }), null);
  assert.equal(await lerMediaDoFilme(repo, { filmeId: FILME }), null);
});

test("AVA-07 sem avaliações a média é ausência", async () => {
  const repo = criarRepositorioEmMemoria();
  assert.equal(await lerMediaDoFilme(repo, { filmeId: FILME }), null);
});

test("AVA-08 média com uma avaliação é a própria nota", async () => {
  const repo = criarRepositorioEmMemoria();
  await gravarAvaliacao(repo, { usuarioId: U1, filmeId: FILME, nota: 4 });
  assert.deepEqual(await lerMediaDoFilme(repo, { filmeId: FILME }), { media: 4, quantidade: 1 });
});

test("AVA-09 média com N avaliações é a aritmética", async () => {
  const repo = criarRepositorioEmMemoria();
  await gravarAvaliacao(repo, { usuarioId: U1, filmeId: FILME, nota: 5 });
  await gravarAvaliacao(repo, { usuarioId: U2, filmeId: FILME, nota: 3 });
  assert.deepEqual(await lerMediaDoFilme(repo, { filmeId: FILME }), { media: 4, quantidade: 2 });
});

test("AVA-10 média otimista reflete gravar, alterar e remover", () => {
  assert.deepEqual(mediaAposAvaliacao(null, { notaAnterior: null, notaNova: 4 }), {
    media: 4,
    quantidade: 1,
  });
  assert.deepEqual(
    mediaAposAvaliacao({ media: 4, quantidade: 2 }, { notaAnterior: null, notaNova: 2 }),
    { media: 10 / 3, quantidade: 3 },
  );
  assert.deepEqual(
    mediaAposAvaliacao({ media: 4, quantidade: 2 }, { notaAnterior: 5, notaNova: 3 }),
    { media: 3, quantidade: 2 },
  );
  assert.deepEqual(
    mediaAposAvaliacao({ media: 4, quantidade: 2 }, { notaAnterior: 5, notaNova: null }),
    { media: 3, quantidade: 1 },
  );
  assert.equal(
    mediaAposAvaliacao({ media: 5, quantidade: 1 }, { notaAnterior: 5, notaNova: null }),
    null,
  );
});