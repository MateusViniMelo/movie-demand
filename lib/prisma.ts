import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { urlDoPoolerTransacao } from "@/lib/pooler-db.mjs";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function criarCliente() {
  // Na Vercel (serverless), o pooler em session mode limita ~15 clientes.
  // Um Pool padrão (max=10) por instância esgota rápido; max=1 + idle curto libera slots.
  // Session→transaction (6543) evita EMAXCONNSESSION sem precisar regravar o secret.
  const naVercel = Boolean(process.env.VERCEL);
  const adapter = new PrismaPg({
    connectionString: urlDoPoolerTransacao(process.env.DATABASE_URL, { vercel: naVercel }),
    ...(naVercel ? { max: 1, idleTimeoutMillis: 20_000 } : {}),
  });
  return new PrismaClient({ adapter });
}

// Depois de `prisma generate`, o dev recompila o client e a classe muda; o cliente antigo,
// sem os models novos, não pode ser reaproveitado.
const guardado = globalForPrisma.prisma;
export const prisma = guardado instanceof PrismaClient ? guardado : criarCliente();

if (process.env.NODE_ENV !== "production" || process.env.VERCEL) {
  globalForPrisma.prisma = prisma;
}
