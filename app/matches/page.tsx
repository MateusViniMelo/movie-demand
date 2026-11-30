import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Aviso, botaoPrimario, coluna } from "@/components/pagina-descobrir";
import { Topo } from "@/components/topo";
import { listarMatches } from "@/lib/match-db";
import { compararUsuarios } from "@/lib/recomendacoes-db";
import { usuarioAtual } from "@/lib/sessao";

export const metadata: Metadata = { title: "Meus matches", robots: { index: false } };

export default function PaginaMatches() {
  return (
    <main className="min-h-dvh bg-stage text-stage-ink">
      <Topo solidoSempre />
      <Suspense
        fallback={
          <p className={`${coluna} text-base text-stage-muted`} role="status">
            Carregando seus matches…
          </p>
        }
      >
        <Lista />
      </Suspense>
    </main>
  );
}

async function Lista() {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/entrar?volta=/matches");
  const matches = await listarMatches(usuario.id);
  const comAfinidade = await Promise.all(
    matches.map(async (match) => ({
      ...match,
      afinidade: (await compararUsuarios(usuario.id, match.id))?.afinidade ?? 0,
    })),
  );

  return (
    <div className={`${coluna} pb-[max(4rem,env(safe-area-inset-bottom))]`}>
      <p className="legenda-larga text-[0.7rem] text-brand">Pessoas</p>
      <h1 id="conteudo" tabIndex={-1} className="mt-1 mb-8 font-display text-4xl leading-[0.95] sm:text-5xl">
        Meus matches
      </h1>
      {comAfinidade.length === 0 ? (
        <Aviso titulo="Nenhum match ainda">
          <p>Quando você e outra pessoa se curtirem no Descobrir, ela aparece aqui.</p>
          <div className="mt-6 flex justify-center">
            <Link href="/descobrir" className={botaoPrimario}>
              Descobrir pessoas
            </Link>
          </div>
        </Aviso>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {comAfinidade.map((match) => (
            <li key={match.id}>
              <Link
                href={`/matches/${match.id}`}
                className="flex items-center gap-4 rounded-xl bg-stage-elev p-4 ring-1 ring-stage-ink/8 hover:ring-brand/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <span
                  aria-hidden="true"
                  className="grid size-12 shrink-0 place-items-center rounded-full bg-brand font-display text-xl text-brand-ink"
                >
                  {match.nome.trim().charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{match.nome}</span>
                  <span className="block text-sm text-stage-muted">{match.afinidade}% de afinidade</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
