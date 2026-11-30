import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("..", import.meta.url));
const workflowPath = join(raiz, ".github", "workflows", "typecheck-lint.yml");

test("workflow de CI existe e referencia typecheck e lint", () => {
  assert.equal(existsSync(workflowPath), true, "esperado .github/workflows/typecheck-lint.yml");
  const yaml = readFileSync(workflowPath, "utf8");
  assert.match(yaml, /npm run typecheck/);
  assert.match(yaml, /npm run lint/);
});

test("workflow dispara em pull_request e push para main", () => {
  const yaml = readFileSync(workflowPath, "utf8");
  assert.match(yaml, /pull_request/);
  assert.match(yaml, /push:/);
  assert.match(yaml, /\bmain\b/);
});
