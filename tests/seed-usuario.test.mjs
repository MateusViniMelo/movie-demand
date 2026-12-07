import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { assertSomenteLocal, USUARIO_LOCAL } from "../prisma/seed-usuario.mjs";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const seedUsuario = readFileSync(new URL("../prisma/seed-usuario.mjs", import.meta.url), "utf8");
const seedDebug = readFileSync(new URL("../prisma/seed-debug.mjs", import.meta.url), "utf8");
const seedCatalogo = readFileSync(new URL("../prisma/seed.mjs", import.meta.url), "utf8");
const prismaConfig = readFileSync(new URL("../prisma.config.ts", import.meta.url), "utf8");
const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");

test("seed-usuario recusa Vercel e produção, libera desenvolvimento", () => {
  assert.throws(() => assertSomenteLocal({ VERCEL: "1" }), /só local/);
  assert.throws(() => assertSomenteLocal({ NODE_ENV: "production" }), /só local/);
  assert.doesNotThrow(() => assertSomenteLocal({ NODE_ENV: "development" }));
  assert.doesNotThrow(() => assertSomenteLocal({}));
});

test("seed-usuario expõe a conta local fixa para /entrar", () => {
  assert.equal(USUARIO_LOCAL.email, "cine@test.com");
  assert.equal(USUARIO_LOCAL.senhaPadrao, "cine12345");
  assert.match(USUARIO_LOCAL.nome, /Cine/);
});

test("seed-usuario e seed-debug ficam fora do seed de catálogo e do vercel-build", () => {
  assert.equal(pkg.scripts["db:seed:usuario"], "node prisma/seed-usuario.mjs");
  assert.equal(pkg.scripts["db:seed:debug"], "node prisma/seed-debug.mjs");
  assert.match(prismaConfig, /seed:\s*"node prisma\/seed\.mjs"/);
  assert.equal(pkg.scripts["vercel-build"].includes("seed-usuario"), false);
  assert.equal(pkg.scripts["vercel-build"].includes("seed-debug"), false);
  assert.equal(pkg.scripts["vercel-build"].includes("db:seed:usuario"), false);
  assert.equal(seedCatalogo.includes("seed-usuario"), false);
  assert.equal(seedCatalogo.includes("cine@test.com"), false);
});

test("seed-debug reutiliza o guard e a conta do seed-usuario", () => {
  assert.match(seedDebug, /assertSomenteLocal/);
  assert.match(seedDebug, /semearUsuarioLocal/);
  assert.match(seedDebug, /from "\.\/seed-usuario\.mjs"/);
  assert.match(seedUsuario, /assertSomenteLocal/);
  assert.match(seedUsuario, /semearUsuarioLocal/);
});

test("README documenta a conta local sem misturar com o seed de produção", () => {
  assert.match(readme, /npm run db:seed:usuario/);
  assert.match(readme, /cine@test\.com/);
  assert.match(readme, /cine12345/);
});
