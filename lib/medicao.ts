import { AsyncLocalStorage } from "node:async_hooks";

/** Estado de cache visto durante um pedido: "hit", "miss", "off" ou "erro". */
export type EstadoCache = "hit" | "miss" | "off" | "erro";

type Medida = { cache: EstadoCache[] };

const contexto = new AsyncLocalStorage<Medida>();

/** Chamado pela camada de cache para registrar o que aconteceu neste pedido. */
export function anotarCache(estado: EstadoCache) {
  contexto.getStore()?.cache.push(estado);
}

function resumoDoCache(estados: EstadoCache[]): string | null {
  if (estados.length === 0) return null;
  if (estados.includes("erro")) return "erro";
  if (estados.includes("miss")) return "miss";
  if (estados.every((estado) => estado === "off")) return "off";
  return "hit";
}

/**
 * Envolve um Route Handler e acrescenta `Server-Timing: {nome};dur=<ms>` e
 * `cache;desc=<hit|miss|off|erro>` à resposta. Também escreve uma linha no log.
 */
export function medirRota<A extends unknown[]>(
  nome: string,
  handler: (...args: A) => Promise<Response>,
) {
  return async (...args: A): Promise<Response> => {
    const medida: Medida = { cache: [] };
    const inicio = performance.now();
    const resposta = await contexto.run(medida, () => handler(...args));
    const ms = performance.now() - inicio;
    const cache = resumoDoCache(medida.cache);

    const partes = [`${nome};dur=${ms.toFixed(1)}`];
    if (cache) partes.push(`cache;desc="${cache}"`);
    resposta.headers.append("Server-Timing", partes.join(", "));

    if (process.env.MEDICAO_LOG !== "off") {
      console.log(`[medicao] ${nome} ${resposta.status} ${ms.toFixed(1)}ms cache=${cache ?? "-"}`);
    }
    return resposta;
  };
}
