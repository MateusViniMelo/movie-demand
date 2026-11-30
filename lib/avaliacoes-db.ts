import { prisma } from "@/lib/prisma";
import {
  gravarAvaliacao,
  lerMediaDoFilme,
  lerNotaDoUsuario,
  removerAvaliacao,
} from "@/lib/avaliacoes.mjs";

/** Adaptador Prisma da seam de avaliação (sem FK para o catálogo). */
export function repositorioPrisma() {
  return {
    async upsert({ usuarioId, filmeId, nota }: { usuarioId: string; filmeId: number; nota: number }) {
      await prisma.avaliacao.upsert({
        where: { usuarioId_filmeId: { usuarioId, filmeId } },
        create: { usuarioId, filmeId, nota },
        update: { nota },
      });
    },
    async delete({ usuarioId, filmeId }: { usuarioId: string; filmeId: number }) {
      await prisma.avaliacao.deleteMany({ where: { usuarioId, filmeId } });
    },
    async findNota({ usuarioId, filmeId }: { usuarioId: string; filmeId: number }) {
      const linha = await prisma.avaliacao.findUnique({
        where: { usuarioId_filmeId: { usuarioId, filmeId } },
        select: { nota: true },
      });
      return linha?.nota ?? null;
    },
    async agregar(filmeId: number) {
      const agregado = await prisma.avaliacao.aggregate({
        where: { filmeId },
        _sum: { nota: true },
        _count: { _all: true },
      });
      return { soma: agregado._sum.nota ?? 0, quantidade: agregado._count._all };
    },
  };
}

const repo = repositorioPrisma();

export function gravarAvaliacaoNoBanco(entrada: {
  usuarioId: string | null | undefined;
  filmeId: number;
  nota: number;
}) {
  return gravarAvaliacao(repo, entrada);
}

export function removerAvaliacaoDoBanco(entrada: {
  usuarioId: string | null | undefined;
  filmeId: number;
}) {
  return removerAvaliacao(repo, entrada);
}

export function notaDoUsuarioNoBanco(entrada: {
  usuarioId: string | null | undefined;
  filmeId: number;
}) {
  return lerNotaDoUsuario(repo, entrada);
}

export function mediaDoFilmeNoBanco(entrada: { filmeId: number }) {
  return lerMediaDoFilme(repo, entrada);
}
