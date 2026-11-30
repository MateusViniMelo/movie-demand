import { prisma } from "@/lib/prisma";
import { deuMatch, ordenarCandidatos, rotuloDaAfinidade } from "@/lib/match.mjs";
import { cartazDaRecomendacao, recomendarParaDois } from "@/lib/recomendacoes.mjs";
import { catalogoDeRecomendacao, nomesDosGeneros } from "@/lib/recomendacoes-db";

type Cartaz = { id: number; titulo: string; src: string };
type FilmeDoCatalogo = Awaited<ReturnType<typeof catalogoDeRecomendacao>>[number];

export type CartaoPessoa = {
  id: string;
  nome: string;
  afinidade: number;
  rotulo: string;
  generos: string[];
  emComum: Cartaz[];
  favoritos: Cartaz[];
  juntos: Cartaz[];
  totalFavoritos: number;
};

export type EstadoDescobrir =
  | { tipo: "desligado" }
  | { tipo: "sem-favoritos" }
  | { tipo: "fim"; vistos: number }
  | { tipo: "cartao"; cartao: CartaoPessoa; restantes: number };

const MAX_CANDIDATOS = 300;

function comPoster(filmes: FilmeDoCatalogo[], limite: number): Cartaz[] {
  return filmes.filter((filme) => filme.posterPath).slice(0, limite).map(cartazDaRecomendacao);
}

async function filmesDe(ids: number[], porId: Map<number, FilmeDoCatalogo>) {
  return ids.flatMap((id) => {
    const filme = porId.get(id);
    return filme ? [filme] : [];
  });
}

/** O próximo perfil para quem está em /descobrir, ou o motivo de não haver. */
export async function proximoCartao(usuarioId: string): Promise<EstadoDescobrir> {
  const eu = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    select: { descobrivel: true, favoritos: { select: { filmeId: true } } },
  });
  if (!eu?.descobrivel) return { tipo: "desligado" };
  if (eu.favoritos.length === 0) return { tipo: "sem-favoritos" };

  const [catalogo, candidatos, vistos] = await Promise.all([
    catalogoDeRecomendacao(),
    prisma.usuario.findMany({
      where: {
        descobrivel: true,
        id: { not: usuarioId },
        curtidasRecebidas: { none: { deId: usuarioId } },
        favoritos: { some: {} },
      },
      select: {
        id: true,
        nome: true,
        favoritos: { select: { filmeId: true }, orderBy: { criadoEm: "desc" } },
      },
      take: MAX_CANDIDATOS,
    }),
    prisma.curtida.count({ where: { deId: usuarioId } }),
  ]);

  const porId = new Map(catalogo.map((filme) => [filme.id, filme]));
  const meus = await filmesDe(
    eu.favoritos.map((favorito) => favorito.filmeId),
    porId,
  );
  const ordem = ordenarCandidatos(
    meus,
    await Promise.all(
      candidatos.map(async (candidato) => ({
        id: candidato.id,
        nome: candidato.nome,
        filmes: await filmesDe(
          candidato.favoritos.map((favorito) => favorito.filmeId),
          porId,
        ),
      })),
    ),
  );
  if (ordem.length === 0) return { tipo: "fim", vistos };

  const escolhido = ordem[0];
  const idsEmComum = new Set(escolhido.emComum);
  return {
    tipo: "cartao",
    restantes: ordem.length - 1,
    cartao: {
      id: escolhido.id,
      nome: escolhido.nome,
      afinidade: escolhido.afinidade,
      rotulo: rotuloDaAfinidade(escolhido.afinidade),
      generos: await nomesDosGeneros(escolhido.generos.slice(0, 3)),
      emComum: comPoster(
        (escolhido.filmes as FilmeDoCatalogo[]).filter((filme) => idsEmComum.has(filme.id)),
        6,
      ),
      favoritos: comPoster(
        (escolhido.filmes as FilmeDoCatalogo[]).filter((filme) => !idsEmComum.has(filme.id)),
        6,
      ),
      juntos: recomendarParaDois(meus, escolhido.filmes, catalogo).slice(0, 6).map(cartazDaRecomendacao),
      totalFavoritos: escolhido.filmes.length,
    },
  };
}

/**
 * Grava curtir/passar de `deId` para `paraId`. Só vale para quem está no Descobrir.
 * Devolve o match quando a outra pessoa já tinha curtido.
 */
export async function registrarCurtida(deId: string, paraId: string, gostou: boolean) {
  if (deId === paraId) return { erro: "Perfil inválido." } as const;
  const [eu, outro] = await Promise.all([
    prisma.usuario.findUnique({ where: { id: deId }, select: { descobrivel: true } }),
    prisma.usuario.findUnique({ where: { id: paraId }, select: { id: true, nome: true, descobrivel: true } }),
  ]);
  if (!eu?.descobrivel) return { erro: "Ative o Descobrir no seu perfil." } as const;
  if (!outro?.descobrivel) return { erro: "Este perfil não está mais disponível." } as const;

  await prisma.curtida.upsert({
    where: { deId_paraId: { deId, paraId } },
    create: { deId, paraId, gostou },
    update: { gostou },
  });
  const reciproca = await prisma.curtida.findUnique({
    where: { deId_paraId: { deId: paraId, paraId: deId } },
    select: { gostou: true },
  });
  return deuMatch(gostou, reciproca?.gostou === true)
    ? ({ match: { id: outro.id, nome: outro.nome } } as const)
    : ({ match: null } as const);
}

/** Pessoas que eu curti e que me curtiram, mais recentes primeiro. */
export async function listarMatches(usuarioId: string) {
  const curtidas = await prisma.curtida.findMany({
    where: {
      deId: usuarioId,
      gostou: true,
      para: { curtidasDadas: { some: { paraId: usuarioId, gostou: true } } },
    },
    orderBy: { criadoEm: "desc" },
    select: { criadoEm: true, para: { select: { id: true, nome: true } } },
  });
  return curtidas.map((curtida) => ({ ...curtida.para, desde: curtida.criadoEm }));
}

/** O outro lado do match, se houver; `null` se não há match entre os dois. */
export async function pessoaDoMatch(usuarioId: string, outroId: string) {
  if (usuarioId === outroId) return null;
  const [minha, dela] = await Promise.all([
    prisma.curtida.findUnique({ where: { deId_paraId: { deId: usuarioId, paraId: outroId } }, select: { gostou: true } }),
    prisma.curtida.findUnique({
      where: { deId_paraId: { deId: outroId, paraId: usuarioId } },
      select: { gostou: true, de: { select: { id: true, nome: true } } },
    }),
  ]);
  return deuMatch(minha?.gostou === true, dela?.gostou === true) ? (dela?.de ?? null) : null;
}

export async function estaNoDescobrir(usuarioId: string) {
  const eu = await prisma.usuario.findUnique({ where: { id: usuarioId }, select: { descobrivel: true } });
  return eu?.descobrivel === true;
}
