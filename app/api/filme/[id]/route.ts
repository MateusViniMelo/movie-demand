import { carregarFilme } from "@/lib/filme-db";
import { idDoFilme } from "@/lib/filme.mjs";
import { medirRota } from "@/lib/medicao";
import { cabecalhoDaApi } from "@/lib/seo.mjs";

/** Cenários C1/C2 do experimento: ficha do filme com gêneros e elenco. */
export const GET = medirRota(
  "filme",
  async (_request: Request, ctx: { params: Promise<{ id: string }> }) => {
    const id = idDoFilme((await ctx.params).id);
    if (id === null) return Response.json({ filme: null }, { status: 404, headers: cabecalhoDaApi() });
    try {
      const filme = await carregarFilme(id);
      if (!filme) return Response.json({ filme: null }, { status: 404, headers: cabecalhoDaApi() });
      return Response.json({ filme }, { headers: cabecalhoDaApi() });
    } catch {
      return Response.json({ filme: null }, { status: 500, headers: cabecalhoDaApi() });
    }
  },
);
