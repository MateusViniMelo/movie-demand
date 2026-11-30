import Link from "next/link";
import { alternarDescobrir } from "@/lib/acoes-match";

export const coluna = "page-gutter mx-auto block w-full max-w-6xl pt-32 sm:pt-40";
export const botaoPrimario =
  "inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-brand-ink hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
export const botaoSecundario =
  "inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-stage-ink/8 px-5 text-sm font-semibold hover:bg-stage-ink/14 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

/** Cartão de aviso das telas de Descobrir e Matches. */
export function Aviso({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto w-full max-w-md rounded-2xl bg-stage-elev p-8 text-center ring-1 ring-stage-ink/8">
      <h2 className="font-display text-3xl">{titulo}</h2>
      <div className="mt-3 text-base text-stage-muted">{children}</div>
    </section>
  );
}

/** Formulário que liga ou desliga aparecer no Descobrir. */
export function BotaoDescobrir({ ligado }: { ligado: boolean }) {
  return (
    <form action={alternarDescobrir}>
      <input type="hidden" name="ligar" value={ligado ? "0" : "1"} />
      <button type="submit" className={ligado ? botaoSecundario : botaoPrimario}>
        {ligado ? "Sair do Descobrir" : "Aparecer no Descobrir"}
      </button>
    </form>
  );
}

export function LinkMatches({ total }: { total?: number }) {
  return (
    <Link href="/matches" className={botaoSecundario}>
      Meus matches{typeof total === "number" ? ` (${total})` : ""}
    </Link>
  );
}
