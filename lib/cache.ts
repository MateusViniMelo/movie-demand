import { anotarCache } from "@/lib/medicao";
import { redis } from "@/lib/redis";

/** Versão das chaves. Trocar invalida tudo de uma vez (ex.: depois de um seed). */
export const VERSAO_CACHE = "v1";

export const TTL = {
  catalogo: 60 * 60 * 24,
  filme: 60 * 60 * 24,
  listas: 60 * 60,
  busca: 60 * 10,
} as const;

export function cacheLigado() {
  return process.env.CACHE === "on";
}

let conectando: Promise<unknown> | null = null;

async function conectar() {
  if (redis.isReady) return;
  conectando ??= redis.connect().catch((erro) => {
    conectando = null;
    throw erro;
  });
  await conectando;
}

/** JSON que aceita BigInt (gravado como string). */
function serializar(valor: unknown) {
  return JSON.stringify(valor, (_chave, v) => (typeof v === "bigint" ? v.toString() : v));
}

/**
 * Cache-aside: lê `chave` no Redis; sem valor, chama `ler()`, grava com TTL e devolve.
 * Com `CACHE` diferente de "on", vai direto em `ler()`. Se o Redis falhar, cai no banco.
 * `reviver` reconstrói tipos que o JSON perde (Date, por exemplo).
 */
export async function emCache<T>(
  chave: string,
  ttlSegundos: number,
  ler: () => Promise<T>,
  reviver?: (valor: T) => T,
): Promise<T> {
  if (!cacheLigado()) {
    anotarCache("off");
    return ler();
  }

  const chaveCompleta = `${VERSAO_CACHE}:${chave}`;
  try {
    await conectar();
    const guardado = await redis.get(chaveCompleta);
    if (guardado !== null) {
      anotarCache("hit");
      const valor = JSON.parse(guardado) as T;
      return reviver ? reviver(valor) : valor;
    }
  } catch (erro) {
    anotarCache("erro");
    console.warn(`[cache] Redis indisponível em ${chaveCompleta}:`, (erro as Error).message);
    return ler();
  }

  anotarCache("miss");
  const valor = await ler();
  redis.set(chaveCompleta, serializar(valor), { EX: ttlSegundos }).catch((erro) => {
    console.warn(`[cache] falha ao gravar ${chaveCompleta}:`, (erro as Error).message);
  });
  return valor;
}
