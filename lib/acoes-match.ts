"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { idDePessoa } from "@/lib/match.mjs";
import { registrarCurtida } from "@/lib/match-db";
import { prisma } from "@/lib/prisma";
import { usuarioAtual } from "@/lib/sessao";

export type RespostaCurtida = { erro: string } | { match: { id: string; nome: string } | null };

/** Curtir (gostou = true) ou passar (false) o perfil mostrado em /descobrir. */
export async function curtirPessoa(paraIdBruto: string, gostou: boolean): Promise<RespostaCurtida> {
  const usuario = await usuarioAtual();
  if (!usuario) return { erro: "Entre na sua conta para descobrir pessoas." };
  const paraId = idDePessoa(paraIdBruto);
  if (!paraId || typeof gostou !== "boolean") return { erro: "Perfil inválido." };
  const resultado = await registrarCurtida(usuario.id, paraId, gostou);
  refresh();
  return resultado;
}

/** Liga ou desliga aparecer para outras pessoas em /descobrir. */
export async function alternarDescobrir(formulario: FormData) {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/entrar?volta=/descobrir");
  const ligar = formulario.get("ligar") === "1";
  await prisma.usuario.update({ where: { id: usuario.id }, data: { descobrivel: ligar } });
  refresh();
}
