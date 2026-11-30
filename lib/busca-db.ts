import { executarBusca, textoDaBusca } from "./busca.mjs";
import { emCache, TTL } from "@/lib/cache";
import { prisma } from "@/lib/prisma";

export type FichaBusca = {
  id: number;
  titulo: string;
  genero: string | null;
  duracao: string | null;
  banner: string | null;
};

export type ResultadoBusca = {
  estado: "vazio" | "nenhum" | "ok";
  /** "aproximada" quando veio da busca por títulos parecidos (R3). */
  modo?: "exata" | "aproximada";
  filmes: FichaBusca[];
  total: number;
  pagina: number;
  paginas: number;
};

export function buscarFilmes(entrada: {
  texto: string;
  pagina: number;
  tamanho: number;
}): Promise<ResultadoBusca> {
  const texto = textoDaBusca(entrada.texto).toLowerCase();
  const chave = `busca2:${texto}:${entrada.pagina || 1}:${entrada.tamanho || 5}`;
  return emCache(chave, TTL.busca, () => buscarNoBanco(entrada));
}

function buscarNoBanco(entrada: { texto: string; pagina: number; tamanho: number }) {
  return executarBusca(
    (sql: string, params: unknown[]) =>
      prisma.$queryRawUnsafe<Record<string, unknown>[]>(sql, ...params),
    entrada,
  ) as Promise<ResultadoBusca>;
}
