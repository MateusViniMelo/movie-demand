"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Busca } from "@/components/busca";
import { ContaTopo } from "@/components/conta-topo";
import { SeletorGeneros } from "@/components/seletor-generos";

export function Topo({
  modo = "painel",
  textoInicial = "",
  comBusca = true,
  solidoSempre = false,
  generosSelecionados = [],
}: {
  modo?: "painel" | "pagina";
  textoInicial?: string;
  comBusca?: boolean;
  /** Barra sólida desde o topo, para páginas sem hero; a busca continua no modo painel. */
  solidoSempre?: boolean;
  generosSelecionados?: number[];
}) {
  const fixo = modo === "pagina" || solidoSempre;
  const [solido, setSolido] = useState(fixo);

  useEffect(() => {
    let quadro = 0;
    const aoRolar = () => {
      if (quadro) return;
      quadro = window.requestAnimationFrame(() => {
        quadro = 0;
        setSolido(fixo || window.scrollY > 24);
      });
    };
    aoRolar();
    window.addEventListener("scroll", aoRolar, { passive: true });
    return () => {
      window.removeEventListener("scroll", aoRolar);
      if (quadro) window.cancelAnimationFrame(quadro);
    };
  }, [fixo]);

  function alternarTema() {
    const proximoEscuro = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", proximoEscuro);
    localStorage.setItem("tema", proximoEscuro ? "escuro" : "claro");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", proximoEscuro ? "#0f1e22" : "#e7ecea");
  }

  const temaClasse = solido
    ? "bg-stage-elev text-stage-ink hover:bg-stage-ink/10"
    : "bg-black/70 text-white hover:bg-black/85";

  return (
    <header
      className={`page-gutter fixed inset-x-0 top-0 z-30 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 sm:grid-cols-[auto_minmax(0,1fr)_auto] ${
        solido
          ? "bg-stage/90 text-stage-ink shadow-[0_1px_0_color-mix(in_oklch,var(--stage-ink)_10%,transparent)] backdrop-blur-md"
          : "bg-gradient-to-b from-black/85 to-transparent text-white"
      } pt-[max(0.75rem,env(safe-area-inset-top))] pb-3`}
    >
      <Link
        href="/"
        className={`legenda-larga inline-flex min-h-11 items-center gap-2 self-center justify-self-start text-sm leading-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand sm:text-base ${
          solido ? "text-stage-ink" : "text-white"
        }`}
      >
        <span
          aria-hidden="true"
          className="size-2 rounded-full bg-lampada shadow-[0_0_12px_2px_color-mix(in_oklch,var(--color-lampada)_70%,transparent)]"
        />
        Cineverso
      </Link>
      {comBusca ? (
        <div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:w-full sm:max-w-sm sm:justify-self-end">
          <Busca modo={modo} textoInicial={textoInicial} />
        </div>
      ) : null}
      <div className="col-start-2 row-start-1 flex items-center gap-2 justify-self-end sm:col-start-3">
        <SeletorGeneros selecionados={generosSelecionados} solido={solido} />
        <Link
          href="/descobrir"
          className={`inline-flex h-11 shrink-0 cursor-pointer touch-manipulation items-center rounded-full px-4 text-sm font-semibold motion-safe:transition-[transform,background-color] motion-safe:duration-150 motion-safe:active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
            solido
              ? "bg-stage-elev text-stage-ink hover:bg-stage-ink/10"
              : "bg-black/60 text-white hover:bg-black/80"
          }`}
        >
          Descobrir
        </Link>
        <ContaTopo solido={solido} />
        <button
          type="button"
          onClick={alternarTema}
          className={`inline-flex size-11 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full motion-safe:transition-transform motion-safe:duration-150 motion-safe:active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${temaClasse}`}
        >
          <span className="grid size-5 place-items-center">
            <Moon
              aria-hidden="true"
              strokeWidth={1.75}
              className="col-start-1 row-start-1 size-5 motion-safe:transition-opacity motion-safe:duration-200 dark:opacity-0"
            />
            <Sun
              aria-hidden="true"
              strokeWidth={1.75}
              className="col-start-1 row-start-1 size-5 opacity-0 motion-safe:transition-opacity motion-safe:duration-200 dark:opacity-100"
            />
          </span>
          <span className="sr-only dark:hidden">Tema escuro</span>
          <span className="sr-only hidden dark:inline">Tema claro</span>
        </button>
      </div>
    </header>
  );
}
