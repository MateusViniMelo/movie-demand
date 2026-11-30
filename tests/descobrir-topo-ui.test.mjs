import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const topo = readFileSync(new URL("../components/topo.tsx", import.meta.url), "utf8");
const busca = readFileSync(new URL("../components/busca.tsx", import.meta.url), "utf8");
const seletor = readFileSync(new URL("../components/seletor-generos.tsx", import.meta.url), "utf8");
const conta = readFileSync(new URL("../components/conta-topo.tsx", import.meta.url), "utf8");

function trecho(fonte, inicio, fim) {
  const de = fonte.indexOf(inicio);
  const ate = fonte.indexOf(fim, de);
  assert.ok(de >= 0 && ate > de);
  return fonte.slice(de, ate);
}

test("TOPO-DESC-01 o Topo tem atalho Descobrir para /descobrir no grupo de ações", () => {
  const acoes = trecho(topo, 'className="col-start-2 row-start-1 flex items-center gap-2', "</div>");
  assert.match(acoes, /href="\/descobrir"/);
  assert.match(acoes, />\s*Descobrir\s*</);
  assert.match(acoes, /<ContaTopo/);
  assert.equal(busca.includes("/descobrir"), false);
  assert.equal(seletor.includes("/descobrir"), false);
  assert.equal(conta.includes("/descobrir"), false);
});
