"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Link2, Share2 } from "lucide-react";
import { criarLinkDeCompartilhamento, desativarLinkDeCompartilhamento } from "@/lib/acoes-conta";

const botao =
  "inline-flex h-11 cursor-pointer touch-manipulation items-center gap-2 rounded-full px-5 text-sm font-semibold motion-safe:transition-[transform,background-color,opacity] motion-safe:duration-150 motion-safe:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const principal = `${botao} bg-brand text-brand-ink hover:opacity-90`;
const secundario = `${botao} bg-stage-ink/8 text-stage-ink hover:bg-stage-ink/14`;

export function LinkCompartilhamento({ caminho, nome }: { caminho: string | null; nome: string }) {
  const [url, setUrl] = useState(caminho ?? "");
  const [copiado, setCopiado] = useState(false);
  const [podeCompartilhar, setPodeCompartilhar] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setUrl(caminho ? `${window.location.origin}${caminho}` : "");
      setPodeCompartilhar(typeof navigator.share === "function");
      setCopiado(false);
    }, 0);
    return () => window.clearTimeout(id);
  }, [caminho]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2400);
    } catch {
      setCopiado(false);
    }
  }

  if (!caminho) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="max-w-prose text-base text-stage-muted">
          Crie um link para mostrar seus favoritos a quem você quiser. Quem abrir o link vê a lista, sem precisar de
          conta.
        </p>
        <form action={criarLinkDeCompartilhamento}>
          <button type="submit" className={principal}>
            <Link2 aria-hidden="true" className="size-4" />
            Criar link de compartilhamento
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <label htmlFor="link-favoritos" className="text-sm font-semibold">
        Link dos seus favoritos
      </label>
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row">
        <input
          id="link-favoritos"
          readOnly
          value={url}
          onFocus={(evento) => evento.currentTarget.select()}
          className="h-11 w-full min-w-0 shrink-0 rounded-full sm:w-auto sm:flex-1 border border-stage-ink/20 bg-stage px-4 font-mono text-sm text-stage-ink outline-none focus-visible:border-brand"
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={copiar} className={principal}>
            {copiado ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}
            {copiado ? "Link copiado" : "Copiar link"}
          </button>
          {podeCompartilhar ? (
            <button
              type="button"
              className={secundario}
              onClick={() =>
                navigator.share({ title: `Favoritos de ${nome} no Cineverso`, url }).catch(() => {})
              }
            >
              <Share2 aria-hidden="true" className="size-4" />
              Compartilhar
            </button>
          ) : null}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {copiado ? "Link copiado." : ""}
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-stage-ink/10 pt-4 text-sm text-stage-muted">
        <span>Quem tem o link vê seus favoritos.</span>
        <form action={criarLinkDeCompartilhamento}>
          <button
            type="submit"
            className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-stage-ink underline underline-offset-4 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Trocar link
          </button>
        </form>
        <form action={desativarLinkDeCompartilhamento}>
          <button
            type="submit"
            className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-stage-ink underline underline-offset-4 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Desativar link
          </button>
        </form>
      </div>
    </div>
  );
}
