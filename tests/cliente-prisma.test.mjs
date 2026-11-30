import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../lib/prisma.ts", import.meta.url), "utf8");

test("DB-14 exporta um único prisma com PrismaPg e DATABASE_URL", () => {
  const exports = [...source.matchAll(/export const (\w+)/g)].map((match) => match[1]);
  assert.deepEqual(exports, ["prisma"]);
  assert.match(source, /new PrismaPg\(\{/);
  assert.match(source, /urlDoPoolerTransacao\(process\.env\.DATABASE_URL/);
  assert.match(source, /new PrismaClient\(\{\s*adapter\s*,?\s*\}\)/);
});

test("DB-15 guarda o cliente em globalThis fora de production ou na Vercel", () => {
  assert.match(source, /globalThis/);
  assert.match(source, /process\.env\.NODE_ENV !== "production" \|\| process\.env\.VERCEL/);
  assert.match(source, /globalForPrisma\.prisma = prisma/);
});

test("DB-17 na Vercel limita o pool pg a 1 conexão com idle curto", () => {
  assert.match(source, /process\.env\.VERCEL/);
  assert.match(source, /max:\s*1/);
  assert.match(source, /idleTimeoutMillis:\s*20_000/);
});
