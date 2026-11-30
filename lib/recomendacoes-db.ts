import { emCache, TTL } from "@/lib/cache";
import { prisma } from "@/lib/prisma";
import {
  atenderRecomendacao,
  cartazDaRecomendacao,
  compararGostos,
  filmeDaLinha,
  generosDoPerfil,
  motivosDoPerfil,
  perfilDosFavoritos,
  recomendarParaDois,
  recomendarPeloPerfil,
  textoDoMotivo,
} from "@/lib/recomendacoes.mjs";

/** Catálogo inteiro usado pela recomendação. Igual para todos, então vai para o cache. */
function lerCatalogo() {
  return emCache("catalogo2", TTL.catalogo, lerCatalogoDoBanco);
}

async function lerCatalogoDoBanco() {
  const linhas = await prisma.filme.findMany({
    select: {
      id: true,
      titulo: true,
      tituloOriginal: true,
      sinopse: true,
      posterPath: true,
      colecaoId: true,
      votos: true,
      notaMedia: true,
      generos: { select: { generoId: true } },
      elencos: { select: { pessoaId: true, ordem: true } },
    },
  });
  return linhas.map((linha) => filmeDaLinha(linha));
}

/** id do gênero → nome, para a legenda "por que recomendamos" (R4). */
async function lerNomesGeneros() {
  const pares = await emCache("generos", TTL.catalogo, async () => {
    const generos = await prisma.genero.findMany({ select: { id: true, nome: true } });
    return generos.map((genero) => [genero.id, genero.nome] as [number, string]);
  });
  return new Map(pares);
}

/** Catálogo no formato da recomendação, para outras telas (Descobrir pessoas). */
export function catalogoDeRecomendacao() {
  return lerCatalogo();
}

export { nomesDosGeneros };

export function carregarRecomendacoes(consulta: string) {
  return atenderRecomendacao(consulta, lerCatalogo, lerNomesGeneros);
}

export type RecomendacoesDoPerfil = {
  filmes: { id: number; titulo: string; src: string; motivo?: string }[];
  generos: string[];
};

/** Recomenda a partir de todos os favoritos do usuário e diz quais gêneros mais pesaram. */
export async function recomendacoesDoUsuario(usuarioId: string): Promise<RecomendacoesDoPerfil> {
  const favoritos = await prisma.favorito.findMany({ where: { usuarioId }, select: { filmeId: true } });
  if (favoritos.length === 0) return { filmes: [], generos: [] };

  const catalogo = await lerCatalogo();
  const idsFavoritos = new Set(favoritos.map((favorito) => favorito.filmeId));
  const filmesFavoritos = catalogo.filter((filme) => idsFavoritos.has(filme.id));
  const perfil = perfilDosFavoritos(filmesFavoritos);
  const nomes = await lerNomesGeneros();
  const filmes = recomendarPeloPerfil(filmesFavoritos, catalogo).map((filme) => {
    const motivo = textoDoMotivo(motivosDoPerfil(perfil, filme), nomes);
    return motivo ? { ...cartazDaRecomendacao(filme), motivo } : cartazDaRecomendacao(filme);
  });

  const idsGeneros = generosDoPerfil(perfil);
  return { filmes, generos: await nomesDosGeneros(idsGeneros) };
}

async function nomesDosGeneros(ids: number[]) {
  if (ids.length === 0) return [];
  const nomes = await prisma.genero.findMany({ where: { id: { in: ids } }, select: { id: true, nome: true } });
  const porId = new Map(nomes.map((genero) => [genero.id, genero.nome]));
  return ids.flatMap((id) => {
    const nome = porId.get(id);
    return nome ? [nome] : [];
  });
}

async function idsDosFavoritos(usuarioId: string) {
  const favoritos = await prisma.favorito.findMany({ where: { usuarioId }, select: { filmeId: true } });
  return new Set(favoritos.map((favorito) => favorito.filmeId));
}

export type ComparacaoDeGostos = {
  afinidade: number;
  emComum: { id: number; titulo: string; src: string }[];
  generos: string[];
  juntos: { id: number; titulo: string; src: string }[];
};

/** Compara os favoritos de quem visita com os de quem compartilhou. `null` se algum lado não tem favorito. */
export async function compararUsuarios(visitanteId: string, donoId: string): Promise<ComparacaoDeGostos | null> {
  const [idsVisitante, idsDono] = await Promise.all([idsDosFavoritos(visitanteId), idsDosFavoritos(donoId)]);
  if (idsVisitante.size === 0 || idsDono.size === 0) return null;

  const catalogo = await lerCatalogo();
  const doVisitante = catalogo.filter((filme) => idsVisitante.has(filme.id));
  const doDono = catalogo.filter((filme) => idsDono.has(filme.id));
  if (doVisitante.length === 0 || doDono.length === 0) return null;

  const { afinidade, emComum, generos } = compararGostos(doVisitante, doDono);
  const porId = new Map(catalogo.map((filme) => [filme.id, filme]));
  return {
    afinidade,
    emComum: emComum.flatMap((id) => {
      const filme = porId.get(id);
      return filme?.posterPath ? [cartazDaRecomendacao(filme)] : [];
    }),
    generos: await nomesDosGeneros(generos.slice(0, 3)),
    juntos: recomendarParaDois(doVisitante, doDono, catalogo).map(cartazDaRecomendacao),
  };
}
