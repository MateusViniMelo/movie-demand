// Conta autenticável só para desenvolvimento/testes locais.
// Uso: npm run db:seed:usuario
//   - E-mail cine@test.com, senha "cine12345" (ou SENHA_DEBUG).
//   - Idempotente: se a conta já existe, redefine a senha e o nome.
// Nunca entra em `prisma db seed` / `vercel-build`. Recusa Vercel e NODE_ENV=production.
import "dotenv/config";
import { pathToFileURL } from "node:url";
import pg from "pg";
import { gerarHashDaSenha } from "../lib/conta.mjs";

export const USUARIO_LOCAL = {
  email: "cine@test.com",
  nome: "Cine Local",
  senhaPadrao: "cine12345",
};

/** Bloqueia execução em deploy/produção. Seguro chamar no início de qualquer seed de conta. */
export function assertSomenteLocal(env = process.env) {
  if (env.VERCEL) {
    throw new Error("seed de usuário é só local: VERCEL está definido");
  }
  if (env.NODE_ENV === "production") {
    throw new Error("seed de usuário é só local: NODE_ENV=production");
  }
}

/**
 * Cria ou atualiza a conta local de testes.
 * @param {import("pg").Client} cliente
 * @param {{ senha?: string, nome?: string, email?: string }} [opcoes]
 */
export async function semearUsuarioLocal(cliente, opcoes = {}) {
  const email = String(opcoes.email ?? USUARIO_LOCAL.email).trim().toLowerCase();
  const nome = String(opcoes.nome ?? USUARIO_LOCAL.nome).trim() || USUARIO_LOCAL.nome;
  const senha = String(opcoes.senha ?? process.env.SENHA_DEBUG ?? USUARIO_LOCAL.senhaPadrao);
  const hash = await gerarHashDaSenha(senha);
  const { rows } = await cliente.query(
    `INSERT INTO usuarios (id, email, nome, senha_hash, descobrivel)
     VALUES (gen_random_uuid(), $1, $2, $3, false)
     ON CONFLICT (email) DO UPDATE SET
       nome = EXCLUDED.nome,
       senha_hash = EXCLUDED.senha_hash
     RETURNING id, email, nome`,
    [email, nome, hash],
  );
  return { id: rows[0].id, email: rows[0].email, nome: rows[0].nome, senha };
}

async function main() {
  assertSomenteLocal();
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL ausente — use o Postgres local do Docker Compose");
  }

  const cliente = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await cliente.connect();
  try {
    const conta = await semearUsuarioLocal(cliente);
    console.log(`Conta local pronta: ${conta.email} / senha "${conta.senha}" (entre em /entrar).`);
  } finally {
    await cliente.end();
  }
}

const isMain =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  main().catch((erro) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exitCode = 1;
  });
}
