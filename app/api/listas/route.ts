import { medirRota } from "@/lib/medicao";
import { cabecalhoDaApi } from "@/lib/seo.mjs";
import { carregarVitrine } from "@/lib/vitrine";

/** Cenário C4 do experimento: as listas da home com os filmes de cada uma. */
export const GET = medirRota("listas", async () => {
  try {
    return Response.json(await carregarVitrine(), { headers: cabecalhoDaApi() });
  } catch {
    return Response.json({ estado: "erro" }, { status: 500, headers: cabecalhoDaApi() });
  }
});
