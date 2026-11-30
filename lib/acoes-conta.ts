"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  gravarAvaliacaoNoBanco,
  mediaDoFilmeNoBanco,
  notaDoUsuarioNoBanco,
  removerAvaliacaoDoBanco,
} from "@/lib/avaliacoes-db";
import { prisma } from "@/lib/prisma";
import { abrirSessao, fecharSessao, usuarioAtual } from "@/lib/sessao";
import {
  conferirSenha,
  destinoSeguro,
  gerarHashDaSenha,
  novoToken,
  validarCadastro,
  validarEntrada,
} from "@/lib/conta.mjs";

export type EstadoFormulario = {
  erro?: string;
  erros?: { nome?: string; email?: string; senha?: string };
  valores?: { nome?: string; email?: string };
};

// Compara com um hash real mesmo quando o e-mail não existe, para o tempo de resposta não revelar contas.
const hashDeEspera = gerarHashDaSenha("cineverso-sem-conta");

export async function cadastrar(_anterior: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const resultado = validarCadastro({
    nome: formulario.get("nome"),
    email: formulario.get("email"),
    senha: formulario.get("senha"),
  });
  const valores = { nome: String(formulario.get("nome") ?? ""), email: String(formulario.get("email") ?? "") };
  if (resultado.erros) return { erros: resultado.erros, valores };

  const { nome, email, senha } = resultado.dados;
  const existente = await prisma.usuario.findUnique({ where: { email }, select: { id: true } });
  if (existente) return { erros: { email: "Já existe uma conta com este e-mail. Entre com ela." }, valores };

  const usuario = await prisma.usuario.create({
    data: { nome, email, senhaHash: await gerarHashDaSenha(senha) },
    select: { id: true },
  });
  await abrirSessao(usuario.id);
  redirect(destinoSeguro(formulario.get("volta")));
}

export async function entrar(_anterior: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const resultado = validarEntrada({ email: formulario.get("email"), senha: formulario.get("senha") });
  const valores = { email: String(formulario.get("email") ?? "") };
  if (resultado.erro || !resultado.dados) return { erro: resultado.erro, valores };

  const { email, senha } = resultado.dados;
  const usuario = await prisma.usuario.findUnique({ where: { email }, select: { id: true, senhaHash: true } });
  const confere = await conferirSenha(senha, usuario?.senhaHash ?? (await hashDeEspera));
  if (!usuario || !confere) return { erro: "E-mail ou senha incorretos.", valores };

  await abrirSessao(usuario.id);
  redirect(destinoSeguro(formulario.get("volta")));
}

export async function sair() {
  await fecharSessao();
  redirect("/");
}

export async function alternarFavorito(filmeId: number, favoritar: boolean) {
  const usuario = await usuarioAtual();
  if (!usuario) return { erro: "Entre na sua conta para favoritar." };
  if (!Number.isSafeInteger(filmeId) || filmeId <= 0) return { erro: "Filme inválido." };

  if (favoritar) {
    const existe = await prisma.filme.findUnique({ where: { id: filmeId }, select: { id: true } });
    if (!existe) return { erro: "Filme inválido." };
    await prisma.favorito.upsert({
      where: { usuarioId_filmeId: { usuarioId: usuario.id, filmeId } },
      create: { usuarioId: usuario.id, filmeId },
      update: {},
    });
  } else {
    await prisma.favorito.deleteMany({ where: { usuarioId: usuario.id, filmeId } });
  }
  refresh();
  return { favorito: favoritar };
}

export async function avaliarFilme(filmeId: number, nota: number | null) {
  const usuario = await usuarioAtual();
  if (!usuario) return { erro: "Entre na sua conta para avaliar." };
  if (!Number.isSafeInteger(filmeId) || filmeId <= 0) return { erro: "Filme inválido." };

  if (nota === null) {
    const remocao = await removerAvaliacaoDoBanco({ usuarioId: usuario.id, filmeId });
    if (!remocao.ok) return { erro: remocao.erro };
  } else {
    const existe = await prisma.filme.findUnique({ where: { id: filmeId }, select: { id: true } });
    if (!existe) return { erro: "Filme inválido." };
    const gravacao = await gravarAvaliacaoNoBanco({ usuarioId: usuario.id, filmeId, nota });
    if (!gravacao.ok) return { erro: gravacao.erro };
  }

  const [notaAtual, mediaComunidade] = await Promise.all([
    notaDoUsuarioNoBanco({ usuarioId: usuario.id, filmeId }),
    mediaDoFilmeNoBanco({ filmeId }),
  ]);
  refresh();
  return { nota: notaAtual, mediaComunidade };
}

export async function criarLinkDeCompartilhamento() {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/entrar?volta=/perfil");
  await prisma.usuario.update({ where: { id: usuario.id }, data: { linkToken: novoToken() } });
  refresh();
}

export async function desativarLinkDeCompartilhamento() {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/entrar?volta=/perfil");
  await prisma.usuario.update({ where: { id: usuario.id }, data: { linkToken: null } });
  refresh();
}
