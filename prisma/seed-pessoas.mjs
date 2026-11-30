// Perfis de DEMONSTRAÇÃO para o Descobrir (só desenvolvimento e apresentação).
// Uso: node prisma/seed-pessoas.mjs [email-da-sua-conta]
//   Cria/atualiza 20 pessoas fictícias (e-mails @demo.cineverso.test), todas no Descobrir,
//   cada uma com favoritos de um estilo. Com um e-mail, 1 a cada 3 já curte essa conta:
//   ao curtir de volta em /descobrir, dá match.
// As contas de demonstração recebem senha aleatória descartada: não servem para entrar.
// Para remover: node prisma/seed-pessoas.mjs --remover
import "dotenv/config";
import { randomBytes } from "node:crypto";
import pg from "pg";
import { gerarHashDaSenha } from "../lib/conta.mjs";

const PESSOAS = [
  { nome: "Ana Cinéfila", estilo: "clássicos de máfia e drama", filmes: [238, 240, 278, 389, 424, 1380417] },
  { nome: "Bruno Heróis", estilo: "super-heróis", filmes: [299534, 1003596, 969681, 155, 1560520] },
  { nome: "Carla Animação", estilo: "animação para a família", filmes: [129, 1465063, 791523, 1007757, 587357, 1117898] },
  { nome: "Diego Terror", estilo: "terror sobrenatural", filmes: [1291595, 1400837, 1330421, 1232569, 1712451] },
  { nome: "Elisa Romance", estilo: "romance", filmes: [1397485, 1232449, 1503762, 1302904, 1632181] },
  { nome: "Fábio Ação", estilo: "ação e assaltos", filmes: [1561726, 1621552, 1437511, 1228834, 1562642] },
  { nome: "Gabi Fantasia", estilo: "fantasia épica", filmes: [122, 1368337, 980431, 1153576] },
  { nome: "Hugo Música", estilo: "música e cinebiografias", filmes: [936075, 1649403, 1770234, 1281331] },
  { nome: "Iara Anime", estilo: "anime e cinema japonês", filmes: [129, 1311031, 1218925, 1381071] },
  { nome: "João Ficção", estilo: "ficção científica", filmes: [687163, 858035, 1058424, 1300968, 1375646] },
  { nome: "Kátia Suspense", estilo: "suspense e mistério", filmes: [1283515, 1255833, 1101412, 1330421, 1263337] },
  { nome: "Leo Comédia", estilo: "comédia", filmes: [1204680, 1567605, 1248832, 891621, 1377237] },
  { nome: "Marina História", estilo: "drama histórico", filmes: [424, 1437696, 1380417, 1281331, 1511171] },
  { nome: "Nico Zumbis", estilo: "zumbis, vírus e monstros", filmes: [1423191, 1375646, 1381071, 1284046, 1244523] },
  { nome: "Olívia Família", estilo: "filmes para ver com as crianças", filmes: [1117898, 587357, 1187326, 1204680, 1007757] },
  { nome: "Pedro Eclético", estilo: "um pouco de tudo", filmes: [155, 129, 278, 687163, 1291595, 1503762] },
  { nome: "Quésia Blockbuster", estilo: "os campeões de bilheteria", filmes: [299534, 122, 155, 238, 969681, 1300968] },
  { nome: "Rafa Adrenalina", estilo: "ação com aventura", filmes: [1148365, 1284186, 1236045, 1377237, 1263337, 1003596] },
  { nome: "Sofia Drama", estilo: "drama intimista", filmes: [1232449, 858035, 1130948, 1511171, 497] },
  { nome: "Téo Gotham", estilo: "tudo de Batman e da DC", filmes: [155, 1560520, 1400940] },
];
/** Quem já curte a conta indicada: 1 a cada 3 personas (7 de 20), espalhadas entre os estilos. */
const curteVoce = (indice) => indice % 3 === 1;
const email = (indice) => `demo${indice + 1}@demo.cineverso.test`;

const cliente = new pg.Client({ connectionString: process.env.DATABASE_URL });
await cliente.connect();
try {
  if (process.argv.includes("--remover")) {
    const { rowCount } = await cliente.query("DELETE FROM usuarios WHERE email LIKE '%@demo.cineverso.test'");
    console.log(`Removidas ${rowCount} contas de demonstração.`);
  } else {
    const alvo = process.argv.slice(2).find((arg) => arg.includes("@"));
    let alvoId = null;
    if (alvo) {
      const { rows } = await cliente.query("SELECT id FROM usuarios WHERE email = $1", [alvo.trim().toLowerCase()]);
      if (rows.length === 0) throw new Error(`Nenhuma conta com o e-mail ${alvo}. Crie a conta antes.`);
      alvoId = rows[0].id;
    }
    const { rows: existentes } = await cliente.query("SELECT id FROM filmes");
    const noCatalogo = new Set(existentes.map((linha) => Number(linha.id)));

    for (const [indice, pessoa] of PESSOAS.entries()) {
      const hash = await gerarHashDaSenha(randomBytes(24).toString("base64url"));
      const { rows } = await cliente.query(
        `INSERT INTO usuarios (id, email, nome, senha_hash, descobrivel)
         VALUES (gen_random_uuid(), $1, $2, $3, true)
         ON CONFLICT (email) DO UPDATE SET nome = EXCLUDED.nome, descobrivel = true
         RETURNING id`,
        [email(indice), pessoa.nome, hash],
      );
      const id = rows[0].id;
      await cliente.query("DELETE FROM favoritos WHERE usuario_id = $1", [id]);
      for (const filmeId of pessoa.filmes.filter((filme) => noCatalogo.has(filme))) {
        await cliente.query("INSERT INTO favoritos (usuario_id, filme_id) VALUES ($1, $2)", [id, filmeId]);
      }
      if (alvoId && curteVoce(indice)) {
        await cliente.query(
          `INSERT INTO curtidas (de_id, para_id, gostou) VALUES ($1, $2, true)
           ON CONFLICT (de_id, para_id) DO UPDATE SET gostou = true`,
          [id, alvoId],
        );
      }
      console.log(`${pessoa.nome} (${pessoa.estilo})${alvoId && curteVoce(indice) ? " — já curtiu você" : ""}`);
    }
    console.log(`\n${PESSOAS.length} perfis de demonstração prontos em /descobrir.`);
  }
} finally {
  await cliente.end();
}
