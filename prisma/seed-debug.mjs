// Deixa a conta de DEBUG pronta para testar tudo (só desenvolvimento).
// Uso: npm run db:seed:debug
//   - Conta cine@test.com, senha "cine12345" (ou SENHA_DEBUG). Se a conta já existe, a senha é redefinida.
//   - 8 favoritos variados (alimentam "Recomendados para você" e as afinidades).
//   - Ligada no Descobrir.
//   - 20 personas de demonstração (seed-pessoas); 7 já curtem esta conta.
//   - 2 matches prontos (Bruno Heróis e Kátia Suspense), para testar /matches.
//   - Zera as curtidas dadas por esta conta, para o Descobrir recomeçar do primeiro cartão.
import "dotenv/config";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { gerarHashDaSenha } from "../lib/conta.mjs";

const EMAIL = "cine@test.com";
const SENHA = process.env.SENHA_DEBUG ?? "cine12345";
const FAVORITOS = [155, 238, 129, 687163, 1330421, 1283515, 299534, 1291595];
const MATCHES = ["demo2@demo.cineverso.test", "demo11@demo.cineverso.test"]; // Bruno, Kátia (já curtem você)

const cliente = new pg.Client({ connectionString: process.env.DATABASE_URL });
await cliente.connect();
try {
  const hash = await gerarHashDaSenha(SENHA);
  const { rows } = await cliente.query(
    `INSERT INTO usuarios (id, email, nome, senha_hash, descobrivel)
     VALUES (gen_random_uuid(), $1, 'Cine Debug', $2, true)
     ON CONFLICT (email) DO UPDATE SET senha_hash = EXCLUDED.senha_hash, descobrivel = true
     RETURNING id`,
    [EMAIL, hash],
  );
  const id = rows[0].id;
  await cliente.query("DELETE FROM favoritos WHERE usuario_id = $1", [id]);
  await cliente.query(
    `INSERT INTO favoritos (usuario_id, filme_id)
     SELECT $1, f.id FROM filmes f WHERE f.id = ANY($2::bigint[])`,
    [id, FAVORITOS],
  );
  await cliente.query("DELETE FROM curtidas WHERE de_id = $1", [id]);

  execFileSync(process.execPath, [fileURLToPath(new URL("./seed-pessoas.mjs", import.meta.url)), EMAIL], {
    stdio: "ignore",
  });

  for (const email of MATCHES) {
    await cliente.query(
      `INSERT INTO curtidas (de_id, para_id, gostou)
       SELECT $1, u.id, true FROM usuarios u WHERE u.email = $2
       ON CONFLICT (de_id, para_id) DO UPDATE SET gostou = true`,
      [id, email],
    );
  }

  const { rows: [r] } = await cliente.query(
    `SELECT (SELECT count(*) FROM favoritos WHERE usuario_id = $1) fav,
            (SELECT count(*) FROM curtidas WHERE para_id = $1 AND gostou) curtem,
            (SELECT count(*) FROM curtidas a JOIN curtidas b ON b.de_id = a.para_id AND b.para_id = a.de_id
              WHERE a.de_id = $1 AND a.gostou AND b.gostou) matches`,
    [id],
  );
  console.log(`${EMAIL} pronta: ${r.fav} favoritos, ${r.curtem} pessoas já curtem, ${r.matches} matches.`);
  console.log("Limpe o cache se as recomendações parecerem antigas: npm run cache:limpar");
} finally {
  await cliente.end();
}
