import { prisma } from "@/lib/prisma";
import { urlDoPoster } from "@/lib/cartaz.mjs";

export type FilmeFavorito = { id: number; titulo: string; src: string };

/** Favoritos mais recentes primeiro; ignora filmes que saíram do catálogo. */
export async function listarFavoritos(usuarioId: string): Promise<FilmeFavorito[]> {
  const favoritos = await prisma.favorito.findMany({
    where: { usuarioId },
    orderBy: { criadoEm: "desc" },
    select: { filmeId: true },
  });
  if (favoritos.length === 0) return [];
  const filmes = await prisma.filme.findMany({
    where: { id: { in: favoritos.map((favorito) => favorito.filmeId) } },
    select: { id: true, titulo: true, posterPath: true },
  });
  const porId = new Map(filmes.map((filme) => [filme.id, filme]));
  return favoritos.flatMap(({ filmeId }) => {
    const filme = porId.get(filmeId);
    if (!filme?.posterPath) return [];
    return [{ id: filme.id, titulo: filme.titulo, src: urlDoPoster(filme.posterPath, "w342") }];
  });
}

export async function estaNosFavoritos(usuarioId: string, filmeId: number) {
  const favorito = await prisma.favorito.findUnique({
    where: { usuarioId_filmeId: { usuarioId, filmeId } },
    select: { filmeId: true },
  });
  return favorito !== null;
}

export async function donoDoLink(token: string) {
  if (!token) return null;
  return prisma.usuario.findUnique({ where: { linkToken: token }, select: { id: true, nome: true } });
}
