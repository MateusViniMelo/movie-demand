"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { UserRound } from "lucide-react";

type Conta = { nome: string } | null | undefined;

/** Classes base do pill do topo (Descobrir, Entrar/perfil). `menu` contrastá com o painel elev. */
export function classePillTopo(solido: boolean, variante: "barra" | "menu" = "barra") {
  const base =
    "inline-flex h-11 shrink-0 cursor-pointer touch-manipulation items-center rounded-full px-4 text-sm font-semibold motion-safe:transition-[transform,background-color] motion-safe:duration-150 motion-safe:active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
  if (variante === "menu") {
    return `${base} bg-stage-ink text-stage hover:brightness-110`;
  }
  return `${base} ${
    solido ? "bg-stage-elev text-stage-ink hover:bg-stage-ink/10" : "bg-black/60 text-white hover:bg-black/80"
  }`;
}

export function ContaTopo({
  solido,
  className = "",
  onNavegar,
  variante = "barra",
}: {
  solido: boolean;
  className?: string;
  onNavegar?: () => void;
  variante?: "barra" | "menu";
}) {
  const [conta, setConta] = useState<Conta>(undefined);
  const [caminho, setCaminho] = useState("");

  useEffect(() => {
    const controle = new AbortController();
    fetch("/api/conta", { signal: controle.signal, cache: "no-store" })
      .then((resposta) => (resposta.ok ? resposta.json() : null))
      .then((corpo: Conta) => {
        setCaminho(`${window.location.pathname}${window.location.search}`);
        setConta(corpo ?? null);
      })
      .catch(() => {});
    return () => controle.abort();
  }, []);

  const base = `${classePillTopo(solido, variante)} gap-2 ${className} ${conta === undefined ? "invisible" : ""}`.trim();

  if (conta) {
    const inicial = conta.nome.trim().charAt(0).toUpperCase();
    return (
      <Link href="/perfil" className={`${base} pl-1.5`} onClick={onNavegar}>
        <span
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-full bg-brand font-display text-sm text-brand-ink"
        >
          {inicial}
        </span>
        <span className="max-w-[9rem] truncate">{conta.nome}</span>
        <span className="sr-only"> — meu perfil</span>
      </Link>
    );
  }

  const volta =
    caminho && !caminho.startsWith("/entrar") && !caminho.startsWith("/cadastrar") ? caminho : "/perfil";
  return (
    <Link
      href={`/entrar?volta=${encodeURIComponent(volta)}`}
      className={base}
      aria-hidden={conta === undefined}
      onClick={onNavegar}
    >
      <UserRound aria-hidden="true" strokeWidth={1.75} className="size-4" />
      Entrar
    </Link>
  );
}
