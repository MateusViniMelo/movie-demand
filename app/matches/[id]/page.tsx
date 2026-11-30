import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Fileira } from "@/components/fileira";
import { GradeFavoritos } from "@/components/grade-favoritos";
import { Lampadas } from "@/components/lampadas";
import { botaoSecundario, coluna } from "@/components/pagina-descobrir";
import { Topo } from "@/components/topo";
import { listarFavoritos } from "@/lib/favoritos-db";
import { idDePessoa } from "@/lib/match.mjs";
import { pessoaDoMatch } from "@/lib/match-db";
import { compararUsuarios } from "@/lib/recomendacoes-db";
import { usuarioAtual } from "@/lib/sessao";

export const metadata: Metadata = { title: "Match", robots: { index: false, follow: false } };

export default function PaginaMatch(props: { params: Promise<{ id: string }> }) {
  return (
    <main className="min-h-dvh bg-stage text-stage-ink">
      <Topo solidoSempre />
      <Suspense
        fallback={
          <p className={`${coluna} text-base text-stage-muted`} role="status">
            Carregando o match…
          </p>
        }
      >
        <Match params={props.params} />
      </Suspense>
    </main>
  );
}

async function Match({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usuario = await usuarioAtual();
  if (!usuario) redirect(`/entrar?volta=${encodeURIComponent(`/matches/${id}`)}`);
  const outroId = idDePessoa(id);
  // Sem match, a página não existe: não revela quem está ou não no Descobrir.
  const outro = outroId ? await pessoaDoMatch(usuario.id, outroId) : null;
  if (!outro) notFound();

  const [comparacao, favoritos] = await Promise.all([
    compararUsuarios(usuario.id, outro.id),
    listarFavoritos(outro.id),
  ]);

  return (
    <div className="pb-[max(4rem,env(safe-area-inset-bottom))]">
      <div className={coluna}>
        <Link href="/matches" className="text-sm text-stage-muted hover:text-stage-ink">
          ← Meus matches
        </Link>
        <p className="legenda-larga mt-6 text-[0.7rem] text-brand">Match</p>
        <h1 id="conteudo" tabIndex={-1} className="mt-1 font-display text-4xl leading-[0.95] break-words sm:text-6xl">
          Você e {outro.nome}
        </h1>
        {comparacao ? (
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <p className="font-display text-6xl leading-none tabular-nums">
              {comparacao.afinidade}%<span className="sr-only"> de afinidade</span>
            </p>
            <div className="flex flex-col gap-2">
              <Lampadas afinidade={comparacao.afinidade} />
              <p aria-hidden="true" className="text-sm font-semibold">
                de afinidade
              </p>
            </div>
          </div>
        ) : null}
      </div>

      {comparacao && comparacao.juntos.length > 0 ? (
        <div className="mx-auto mt-10 w-full max-w-6xl">
          <Fileira titulo="Para vocês assistirem juntos" filmes={comparacao.juntos} />
        </div>
      ) : null}
      {comparacao && comparacao.emComum.length > 0 ? (
        <div className="mx-auto mt-10 w-full max-w-6xl">
          <Fileira titulo="Favoritos em comum" filmes={comparacao.emComum} />
        </div>
      ) : null}

      <section aria-labelledby="favoritos-match" className="page-gutter mx-auto mt-14 block w-full max-w-6xl">
        <h2 id="favoritos-match" className="mb-6 font-display text-2xl sm:text-3xl">
          Favoritos de {outro.nome}
        </h2>
        {favoritos.length > 0 ? (
          <GradeFavoritos filmes={favoritos} />
        ) : (
          <p className="text-stage-muted">{outro.nome} ainda não favoritou nenhum filme.</p>
        )}
        <div className="mt-10">
          <Link href="/descobrir" className={botaoSecundario}>
            Continuar descobrindo
          </Link>
        </div>
      </section>
    </div>
  );
}
