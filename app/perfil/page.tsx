import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { GradeFavoritos } from "@/components/grade-favoritos";
import { LinkCompartilhamento } from "@/components/link-compartilhamento";
import { BotaoDescobrir, LinkMatches, botaoPrimario } from "@/components/pagina-descobrir";
import { RecomendacoesDoPerfil } from "@/components/recomendacoes-perfil";
import { Topo } from "@/components/topo";
import { sair } from "@/lib/acoes-conta";
import { listarFavoritos } from "@/lib/favoritos-db";
import { estaNoDescobrir } from "@/lib/match-db";
import { usuarioAtual } from "@/lib/sessao";

export const metadata: Metadata = { title: "Meu perfil", robots: { index: false } };

export default function PaginaPerfil() {
  return (
    <main className="min-h-dvh bg-stage text-stage-ink">
      <Topo solidoSempre />
      <Suspense
        fallback={
          <p className={`${coluna} text-base text-stage-muted`} role="status">
            Carregando seu perfil…
          </p>
        }
      >
        <Perfil />
      </Suspense>
    </main>
  );
}

const coluna = "page-gutter mx-auto block w-full max-w-6xl pt-32 sm:pt-40";

async function Perfil() {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/entrar?volta=/perfil");
  const [favoritos, descobrivel] = await Promise.all([listarFavoritos(usuario.id), estaNoDescobrir(usuario.id)]);

  return (
    <div className="pb-[max(4rem,env(safe-area-inset-bottom))]">
      <div className={coluna}>
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex min-w-0 items-center gap-5">
          <span
            aria-hidden="true"
            className="grid size-16 shrink-0 place-items-center rounded-full bg-brand font-display text-3xl text-brand-ink shadow-[0_0_32px_-6px_var(--color-brand)] sm:size-20 sm:text-4xl"
          >
            {usuario.nome.trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="legenda-larga text-[0.7rem] text-stage-muted">Meu perfil</p>
            <h1
              id="conteudo"
              tabIndex={-1}
              className="mt-1 font-display text-4xl leading-[0.95] break-words sm:text-6xl"
            >
              {usuario.nome}
            </h1>
            <p className="mt-2 truncate text-sm text-stage-muted">{usuario.email}</p>
          </div>
        </div>
        <form action={sair}>
          <button
            type="submit"
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-stage-ink/8 px-5 text-sm font-semibold hover:bg-stage-ink/14 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <LogOut aria-hidden="true" className="size-4" />
            Sair
          </button>
        </form>
      </header>

      <section aria-labelledby="compartilhar" className="mt-12 rounded-xl bg-stage-elev p-6 ring-1 ring-stage-ink/8 sm:p-8">
        <h2 id="compartilhar" className="font-display text-2xl sm:text-3xl">
          Compartilhar favoritos
        </h2>
        <div className="mt-4">
          <LinkCompartilhamento
            caminho={usuario.linkToken ? `/favoritos/${usuario.linkToken}` : null}
            nome={usuario.nome}
          />
        </div>
      </section>

      <section aria-labelledby="descobrir" className="mt-6 rounded-xl bg-stage-elev p-6 ring-1 ring-stage-ink/8 sm:p-8">
        <h2 id="descobrir" className="font-display text-2xl sm:text-3xl">
          Descobrir pessoas
        </h2>
        <p className="mt-2 max-w-prose text-base text-stage-muted">
          {descobrivel
            ? "Você aparece para outras pessoas do Descobrir, com seu nome e seus favoritos. Seu e-mail nunca aparece."
            : "Encontre quem gosta dos mesmos filmes. Se as duas pessoas se curtirem, dá match."}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          {descobrivel ? (
            <Link href="/descobrir" className={botaoPrimario}>
              Descobrir pessoas
            </Link>
          ) : null}
          <BotaoDescobrir ligado={descobrivel} />
          {descobrivel ? <LinkMatches /> : null}
        </div>
      </section>

      <section aria-labelledby="favoritos" className="mt-14">
        <div className="mb-6 flex items-baseline gap-3">
          <h2 id="favoritos" className="font-display text-2xl sm:text-3xl">
            Meus favoritos
          </h2>
          <span className="font-mono text-sm text-stage-muted tabular-nums">
            {favoritos.length === 1 ? "1 filme" : `${favoritos.length} filmes`}
          </span>
        </div>
        {favoritos.length > 0 ? (
          <GradeFavoritos filmes={favoritos} />
        ) : (
          <div className="rounded-xl border border-dashed border-stage-ink/20 px-6 py-12 text-center">
            <p className="text-base text-stage-muted">Você ainda não favoritou nenhum filme.</p>
            <Link
              href="/"
              className="mt-4 inline-flex h-11 items-center rounded-full bg-brand px-5 text-sm font-semibold text-brand-ink hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Ver o catálogo
            </Link>
          </div>
        )}
      </section>
      </div>

      <Suspense fallback={null}>
        <RecomendacoesDoPerfil usuarioId={usuario.id} titulo="Recomendados para você" sujeito="você" />
      </Suspense>
    </div>
  );
}
