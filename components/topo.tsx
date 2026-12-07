"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Menu, Moon, Sun, X } from "lucide-react";
import { Busca } from "@/components/busca";
import { ContaTopo, classePillTopo } from "@/components/conta-topo";
import { SeletorGeneros } from "@/components/seletor-generos";

function BotaoTema({ solido }: { solido: boolean }) {
  const temaClasse = solido
    ? "bg-stage-elev text-stage-ink hover:bg-stage-ink/10"
    : "bg-black/70 text-white hover:bg-black/85";

  function alternarTema() {
    const proximoEscuro = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", proximoEscuro);
    localStorage.setItem("tema", proximoEscuro ? "escuro" : "claro");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", proximoEscuro ? "#0f1e22" : "#e7ecea");
  }

  return (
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
  );
}

function AcoesNavegacao({
  solido,
  generosSelecionados,
  empilhado = false,
  onNavegar,
}: {
  solido: boolean;
  generosSelecionados: number[];
  empilhado?: boolean;
  onNavegar?: () => void;
}) {
  const variante = empilhado ? "menu" : "barra";
  const pill = empilhado
    ? `${classePillTopo(solido, "menu")} w-full justify-center`
    : classePillTopo(solido);
  return (
    <>
      <SeletorGeneros selecionados={generosSelecionados} solido={solido} variante={variante} />
      <Link href="/descobrir" className={pill} onClick={onNavegar}>
        Descobrir
      </Link>
      <ContaTopo
        solido={solido}
        variante={variante}
        className={empilhado ? "w-full justify-center" : undefined}
        onNavegar={onNavegar}
      />
    </>
  );
}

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
  const [menuAberto, setMenuAberto] = useState(false);
  const menuId = useId();
  const menuRef = useRef<HTMLDivElement | null>(null);
  const gatilhoRef = useRef<HTMLButtonElement | null>(null);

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

  useEffect(() => {
    if (!menuAberto) return;
    const fechar = (evento: MouseEvent) => {
      const alvo = evento.target as Node;
      if (menuRef.current?.contains(alvo) || gatilhoRef.current?.contains(alvo)) return;
      setMenuAberto(false);
    };
    const tecla = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") setMenuAberto(false);
    };
    document.addEventListener("mousedown", fechar);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fechar);
      document.removeEventListener("keydown", tecla);
    };
  }, [menuAberto]);

  useEffect(() => {
    if (menuAberto) return;
    gatilhoRef.current?.blur();
  }, [menuAberto]);

  const menuBotaoClasse = solido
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
        className={`legenda-larga inline-flex min-h-11 min-w-0 max-w-full items-center gap-2 self-center justify-self-start truncate text-sm leading-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand sm:text-base ${
          solido ? "text-stage-ink" : "text-white"
        }`}
        onClick={() => setMenuAberto(false)}
      >
        <span
          aria-hidden="true"
          className="size-2 shrink-0 rounded-full bg-lampada shadow-[0_0_12px_2px_color-mix(in_oklch,var(--color-lampada)_70%,transparent)]"
        />
        <span className="truncate">Cineverso</span>
      </Link>

      {comBusca ? (
        <div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:w-full sm:max-w-xl sm:justify-self-end">
          <Busca modo={modo} textoInicial={textoInicial} />
        </div>
      ) : null}

      <div className="col-start-2 row-start-1 flex items-center gap-2 justify-self-end sm:col-start-3">
        <div
          data-topo-acoes="desktop"
          className="hidden items-center gap-2 sm:flex"
        >
          <AcoesNavegacao solido={solido} generosSelecionados={generosSelecionados} />
        </div>
        <button
          ref={gatilhoRef}
          type="button"
          className={`inline-flex size-11 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full motion-safe:transition-transform motion-safe:duration-150 motion-safe:active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:hidden ${menuBotaoClasse}`}
          aria-expanded={menuAberto}
          aria-controls={menuId}
          aria-label={menuAberto ? "Fechar menu" : "Abrir menu"}
          onClick={() => setMenuAberto((aberto) => !aberto)}
        >
          {menuAberto ? (
            <X aria-hidden="true" strokeWidth={1.75} className="size-5" />
          ) : (
            <Menu aria-hidden="true" strokeWidth={1.75} className="size-5" />
          )}
        </button>
        <BotaoTema solido={solido} />
      </div>

      {menuAberto ? (
        <div
          ref={menuRef}
          id={menuId}
          data-topo-acoes="mobile"
          className="col-span-2 flex flex-col gap-2.5 rounded-xl bg-stage-elev p-3 text-stage-ink shadow-[0_16px_40px_-18px_rgba(0,0,0,0.55)] ring-1 ring-stage-ink/25 sm:hidden"
        >
          <AcoesNavegacao
            solido={solido}
            generosSelecionados={generosSelecionados}
            empilhado
            onNavegar={() => setMenuAberto(false)}
          />
        </div>
      ) : null}
    </header>
  );
}
