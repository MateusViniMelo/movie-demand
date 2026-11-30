import assert from "node:assert/strict";
import test from "node:test";
import {
  conferirSenha,
  destinoSeguro,
  gerarHashDaSenha,
  hashDoToken,
  normalizarEmail,
  novoToken,
  validarCadastro,
  validarEntrada,
} from "../lib/conta.mjs";

test("CON-01 o hash da senha confere só com a senha certa", async () => {
  const hash = await gerarHashDaSenha("segredo-forte");
  assert.match(hash, /^scrypt\$[\w-]+\$[\w-]+$/);
  assert.equal(await conferirSenha("segredo-forte", hash), true);
  assert.equal(await conferirSenha("segredo-fraco", hash), false);
});

test("CON-02 dois hashes da mesma senha têm sal diferente", async () => {
  assert.notEqual(await gerarHashDaSenha("mesma-senha"), await gerarHashDaSenha("mesma-senha"));
});

test("CON-03 hash guardado em formato desconhecido não confere", async () => {
  assert.equal(await conferirSenha("x", "md5$abc"), false);
  assert.equal(await conferirSenha("x", ""), false);
});

test("CON-04 o token é aleatório e o banco guarda só o SHA-256", () => {
  const token = novoToken();
  assert.notEqual(token, novoToken());
  assert.ok(token.length >= 43);
  assert.match(hashDoToken(token), /^[0-9a-f]{64}$/);
  assert.notEqual(hashDoToken(token), token);
});

test("CON-05 o cadastro normaliza nome e e-mail", () => {
  const { dados } = validarCadastro({ nome: "  Ana   Lima ", email: " Ana@Exemplo.COM ", senha: "12345678" });
  assert.deepEqual(dados, { nome: "Ana Lima", email: "ana@exemplo.com", senha: "12345678" });
  assert.equal(normalizarEmail(" X@Y.Z "), "x@y.z");
});

test("CON-06 o cadastro aponta o erro de cada campo", () => {
  const { erros } = validarCadastro({ nome: "A", email: "sem-arroba", senha: "curta" });
  assert.deepEqual(Object.keys(erros).sort(), ["email", "nome", "senha"]);
});

test("CON-07 entrar exige e-mail e senha", () => {
  assert.equal(validarEntrada({ email: "", senha: "x" }).erro, "Digite e-mail e senha.");
  assert.deepEqual(validarEntrada({ email: "A@B.C", senha: "x" }).dados, { email: "a@b.c", senha: "x" });
});

test("CON-08 o destino depois de entrar só aceita caminho interno", () => {
  assert.equal(destinoSeguro("/filme/10"), "/filme/10");
  assert.equal(destinoSeguro("https://mal.com"), "/perfil");
  assert.equal(destinoSeguro("//mal.com"), "/perfil");
  assert.equal(destinoSeguro("/\\mal.com"), "/perfil");
  assert.equal(destinoSeguro(null), "/perfil");
});
