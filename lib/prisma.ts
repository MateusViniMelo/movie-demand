import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function criarCliente() {
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  });
  return new PrismaClient({ adapter });
}

// Depois de `prisma generate`, o dev recompila o client e a classe muda; o cliente antigo,
// sem os models novos, não pode ser reaproveitado.
const guardado = globalForPrisma.prisma;
export const prisma = guardado instanceof PrismaClient ? guardado : criarCliente();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
