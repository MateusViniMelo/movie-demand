import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const prePushPath = new URL("../.husky/pre-push", import.meta.url);
const preCommitPath = new URL("../.husky/pre-commit", import.meta.url);

test("prepare instala husky no npm install", () => {
  assert.equal(pkg.scripts.prepare, "husky");
  assert.ok(pkg.devDependencies?.husky, "husky deve ser devDependency");
});

test("postinstall do prisma permanece ao lado do prepare", () => {
  assert.equal(pkg.scripts.postinstall, "prisma generate");
});

test("pre-push invoca npm run typecheck", () => {
  assert.equal(existsSync(prePushPath), true);
  const prePush = readFileSync(prePushPath, "utf8");
  assert.match(prePush, /npm run typecheck/);
  assert.doesNotMatch(prePush, /\btsc\b/);
});

test("não há pre-commit com typecheck de projeto inteiro", () => {
  if (!existsSync(preCommitPath)) return;
  const preCommit = readFileSync(preCommitPath, "utf8");
  assert.doesNotMatch(preCommit, /typecheck/);
  assert.doesNotMatch(preCommit, /\btsc\b/);
});

test("não adiciona prettier nem lint-staged", () => {
  assert.equal(pkg.dependencies?.prettier, undefined);
  assert.equal(pkg.devDependencies?.prettier, undefined);
  assert.equal(pkg.dependencies?.["lint-staged"], undefined);
  assert.equal(pkg.devDependencies?.["lint-staged"], undefined);
  assert.equal(pkg["lint-staged"], undefined);
});
