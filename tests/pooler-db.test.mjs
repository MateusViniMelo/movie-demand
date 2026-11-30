import assert from "node:assert/strict";
import test from "node:test";
import { urlDoPoolerTransacao } from "../lib/pooler-db.mjs";

const session =
  "postgresql://postgres.abc:s3cret@aws-0-sa-east-1.pooler.supabase.com:5432/postgres";

test("POOL-01 fora da Vercel mantém a URL", () => {
  assert.equal(urlDoPoolerTransacao(session, { vercel: false }), session);
  assert.equal(urlDoPoolerTransacao(session), session);
});

test("POOL-02 na Vercel troca session 5432 por transaction 6543 com pgbouncer", () => {
  const out = urlDoPoolerTransacao(session, { vercel: true });
  const url = new URL(out);
  assert.equal(url.port, "6543");
  assert.equal(url.searchParams.get("pgbouncer"), "true");
  assert.equal(url.hostname, "aws-0-sa-east-1.pooler.supabase.com");
  assert.equal(url.username, "postgres.abc");
  assert.equal(url.password, "s3cret");
});

test("POOL-03 não altera URL que já está em 6543", () => {
  const tx =
    "postgresql://postgres.abc:s3cret@aws-0-sa-east-1.pooler.supabase.com:6543/postgres?pgbouncer=true";
  assert.equal(urlDoPoolerTransacao(tx, { vercel: true }), tx);
});

test("POOL-04 não altera host direto ou local", () => {
  const direto = "postgresql://postgres:s3cret@db.abc.supabase.co:5432/postgres";
  const local = "postgresql://catalogo:catalogo@localhost:5432/catalogo";
  assert.equal(urlDoPoolerTransacao(direto, { vercel: true }), direto);
  assert.equal(urlDoPoolerTransacao(local, { vercel: true }), local);
});
