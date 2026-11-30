import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

export const COOKIE_SESSAO = "cineverso_sessao";
export const DURACAO_SESSAO_SEGUNDOS = 60 * 60 * 24 * 30;
export const SENHA_MINIMA = 8;

const CUSTO = { N: 16384, r: 8, p: 1 };
const TAMANHO_CHAVE = 64;

function derivar(senha, sal) {
  return new Promise((resolve, reject) => {
    scrypt(senha.normalize("NFKC"), sal, TAMANHO_CHAVE, CUSTO, (erro, chave) =>
      erro ? reject(erro) : resolve(chave),
    );
  });
}

export async function gerarHashDaSenha(senha) {
  const sal = randomBytes(16);
  const chave = await derivar(senha, sal);
  return `scrypt$${sal.toString("base64url")}$${chave.toString("base64url")}`;
}

export async function conferirSenha(senha, guardado) {
  const [esquema, sal, chave] = String(guardado).split("$");
  if (esquema !== "scrypt" || !sal || !chave) return false;
  const esperada = Buffer.from(chave, "base64url");
  const obtida = await derivar(senha, Buffer.from(sal, "base64url"));
  return esperada.length === obtida.length && timingSafeEqual(esperada, obtida);
}

export function novoToken() {
  return randomBytes(32).toString("base64url");
}

export function hashDoToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function normalizarEmail(bruto) {
  return String(bruto ?? "").trim().toLowerCase();
}

function texto(valor) {
  return typeof valor === "string" ? valor : "";
}

/** Devolve `{ dados }` ou `{ erros }`, com uma mensagem por campo. */
export function validarCadastro(entrada) {
  const nome = texto(entrada.nome).trim().replace(/\s+/g, " ");
  const email = normalizarEmail(entrada.email);
  const senha = texto(entrada.senha);
  const erros = {};

  if (nome.length < 2) erros.nome = "Digite seu nome.";
  else if (nome.length > 60) erros.nome = "Use até 60 caracteres no nome.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erros.email = "Digite um e-mail válido.";
  if (senha.length < SENHA_MINIMA) erros.senha = `Use pelo menos ${SENHA_MINIMA} caracteres na senha.`;
  else if (senha.length > 200) erros.senha = "Use até 200 caracteres na senha.";

  return Object.keys(erros).length > 0 ? { erros } : { dados: { nome, email, senha } };
}

export function validarEntrada(entrada) {
  const email = normalizarEmail(entrada.email);
  const senha = texto(entrada.senha);
  if (!email || !senha) return { erro: "Digite e-mail e senha." };
  return { dados: { email, senha } };
}

/** Só aceita caminhos internos, para o `?volta=` não virar redirecionamento aberto. */
export function destinoSeguro(bruto, padrao = "/perfil") {
  const caminho = texto(bruto);
  if (!caminho.startsWith("/") || caminho.startsWith("//") || caminho.startsWith("/\\")) return padrao;
  return caminho;
}
