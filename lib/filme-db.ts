import { cache } from "react";
import { emCache, TTL } from "@/lib/cache";
import { prisma } from "@/lib/prisma";

function lerFilmeDoBanco(id: number) {
  return prisma.filme.findUnique({
    where: { id },
    select: {
      id: true,
      titulo: true,
      posterPath: true,
      backdropPath: true,
      dataLancamento: true,
      duracaoMin: true,
      notaMedia: true,
      votos: true,
      sinopse: true,
      trailerUrl: true,
      generos: { select: { genero: { select: { nome: true } } } },
      elencos: {
        select: {
          personagem: true,
          ordem: true,
          pessoaId: true,
          pessoa: { select: { nome: true, fotoPath: true } },
        },
      },
    },
  });
}

type FilmeLido = Awaited<ReturnType<typeof lerFilmeDoBanco>>;

/** O JSON do cache guarda a data como texto; aqui ela volta a ser Date. */
function reviverFilme(filme: FilmeLido): FilmeLido {
  if (!filme) return filme;
  return { ...filme, dataLancamento: new Date(filme.dataLancamento) };
}

export const carregarFilme = cache(async (id: number) => {
  return emCache(`filme:${id}`, TTL.filme, () => lerFilmeDoBanco(id), reviverFilme);
});
