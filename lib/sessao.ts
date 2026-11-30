import { cache } from "react";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { COOKIE_SESSAO, DURACAO_SESSAO_SEGUNDOS, hashDoToken, novoToken } from "@/lib/conta.mjs";

export type UsuarioAtual = {
  id: string;
  nome: string;
  email: string;
  linkToken: string | null;
};

/** Lê o cookie e devolve o usuário da sessão, ou `null`. Precisa estar dentro de `<Suspense>`. */
export const usuarioAtual = cache(async (): Promise<UsuarioAtual | null> => {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) return null;
  const sessao = await prisma.sessao.findUnique({
    where: { id: hashDoToken(token) },
    select: {
      expiraEm: true,
      usuario: { select: { id: true, nome: true, email: true, linkToken: true } },
    },
  });
  if (!sessao || sessao.expiraEm.getTime() <= Date.now()) return null;
  return sessao.usuario;
});

/** Só pode rodar em Server Action ou Route Handler, onde o cookie pode ser gravado. */
export async function abrirSessao(usuarioId: string) {
  const token = novoToken();
  const expiraEm = new Date(Date.now() + DURACAO_SESSAO_SEGUNDOS * 1000);
  await prisma.sessao.create({ data: { id: hashDoToken(token), usuarioId, expiraEm } });
  (await cookies()).set(COOKIE_SESSAO, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiraEm,
  });
}

export async function fecharSessao() {
  const loja = await cookies();
  const token = loja.get(COOKIE_SESSAO)?.value;
  if (token) await prisma.sessao.deleteMany({ where: { id: hashDoToken(token) } });
  loja.delete(COOKIE_SESSAO);
}
