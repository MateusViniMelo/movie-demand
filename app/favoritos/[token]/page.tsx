import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GradeFavoritos } from "@/components/grade-favoritos";
import { ComparacaoDeGostos } from "@/components/comparacao-gostos";
import { RecomendacoesDoPerfil } from "@/components/recomendacoes-perfil";
import { Topo } from "@/components/topo";
import { donoDoLink, listarFavoritos } from "@/lib/favoritos-db";

const coluna = "page-gutter mx-auto block w-full max-w-6xl pt-32 sm:pt-40";

export async function generateMetadata(props: PageProps<"/favoritos/[token]">): Promise<Metadata> {
  const { token } = await props.params;
  const dono = await donoDoLink(token);
  if (!dono) notFound();
  return { title: `Favoritos de ${dono.nome}`, robots: { index: false, follow: false } };
}

export default function PaginaFavoritosCompartilhados(props: PageProps<"/favoritos/[token]">) {
  return (
    <main className="min-h-dvh bg-stage text-stage-ink">
      <Topo solidoSempre />
      <Suspense
        fallback={
          <p className={`${coluna} text-base text-stage-muted`} role="status">
            Carregando os favoritos…
          </p>
        }
      >
        <Favoritos params={props.params} />
      </Suspense>
    </main>
  );
}

async function Favoritos({ params }: { params: PageProps<"/favoritos/[token]">["params"] }) {
  const { token } = await params;
  const dono = await donoDoLink(token);
  if (!dono) notFound();
  const filmes = await listarFavoritos(dono.id);

  return (
    <div className="pb-[max(4rem,env(safe-area-inset-bottom))]">
      <div className={coluna}>
        <p className="legenda-larga flex items-center gap-2 text-[0.7rem] text-brand">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-brand shadow-[0_0_10px_var(--color-brand)]" />
          Lista compartilhada
        </p>
        <h1 id="conteudo" tabIndex={-1} className="mt-3 font-display text-4xl leading-[0.95] break-words sm:text-6xl">
          Favoritos de {dono.nome}
        </h1>
        <p className="mt-3 mb-10 font-mono text-sm text-stage-muted tabular-nums">
          {filmes.length === 1 ? "1 filme" : `${filmes.length} filmes`}
        </p>
        {filmes.length > 0 ? (
          <GradeFavoritos filmes={filmes} />
        ) : (
          <p className="text-base text-stage-muted">{dono.nome} ainda não favoritou nenhum filme.</p>
        )}
      </div>

      <Suspense fallback={null}>
        <ComparacaoDeGostos dono={dono} token={token} />
      </Suspense>

      <Suspense fallback={null}>
        <RecomendacoesDoPerfil
          usuarioId={dono.id}
          titulo={`Para quem gosta do que ${dono.nome} gosta`}
          sujeito={dono.nome}
        />
      </Suspense>
    </div>
  );
}
