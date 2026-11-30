import { usuarioAtual } from "@/lib/sessao";

export async function GET() {
  const usuario = await usuarioAtual();
  return Response.json(usuario ? { nome: usuario.nome } : null, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
