import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("typecheck executa prisma generate, next typegen e tsc --noEmit nessa ordem", () => {
  assert.equal(pkg.scripts.typecheck, "prisma generate && next typegen && tsc --noEmit");
});
