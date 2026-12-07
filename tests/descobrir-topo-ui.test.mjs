import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const topo = readFileSync(new URL("../components/topo.tsx", import.meta.url), "utf8");
const busca = readFileSync(new URL("../components/busca.tsx", import.meta.url), "utf8");
const seletor = readFileSync(new URL("../components/seletor-generos.tsx", import.meta.url), "utf8");
const conta = readFileSync(new URL("../components/conta-topo.tsx", import.meta.url), "utf8");

test("TOPO-DESC-01 o Topo tem atalho Descobrir para /descobrir no grupo de ações", () => {
  assert.match(topo, /function AcoesNavegacao/);
  assert.match(topo, /href="\/descobrir"/);
  assert.match(topo, />\s*Descobrir\s*</);
  assert.match(topo, /<ContaTopo/);
  assert.match(topo, /data-topo-acoes="desktop"/);
  assert.match(topo, /data-topo-acoes="mobile"/);
  assert.equal(busca.includes("/descobrir"), false);
  assert.equal(seletor.includes("/descobrir"), false);
  assert.equal(conta.includes("/descobrir"), false);
});

test("TOPO-MOBILE-01 o mobile recolhe ações num menu com alvo de toque", () => {
  assert.match(topo, /aria-label=\{menuAberto \? "Fechar menu" : "Abrir menu"\}/);
  assert.match(topo, /aria-expanded=\{menuAberto\}/);
  assert.match(topo, /size-11/);
  assert.match(topo, /sm:hidden/);
  assert.match(topo, /hidden items-center gap-2 sm:flex/);
  assert.match(topo, /<Menu/);
  assert.match(topo, /<X/);
});
