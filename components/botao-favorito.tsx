"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { alternarFavorito } from "@/lib/acoes-conta";

const base =
  "inline-flex h-11 cursor-pointer touch-manipulation items-center gap-2 rounded-full px-5 text-sm font-semibold ring-1 motion-safe:transition-[transform,background-color,color] motion-safe:duration-200 motion-safe:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand";

export function BotaoFavorito({
  filmeId,
  titulo,
  logado,
  inicial,
}: {
  filmeId: number;
  titulo: string;
  logado: boolean;
  inicial: boolean;
}) {
  const [favorito, setFavorito] = useState(inicial);
  const [otimista, aplicarOtimista] = useOptimistic(favorito);
  const [, iniciar] = useTransition();
  const [erro, setErro] = useState("");

  if (!logado) {
    return (
      <Link
        href={`/entrar?volta=${encodeURIComponent(`/filme/${filmeId}`)}`}
        className={`${base} bg-stage-ink/8 text-stage-ink ring-stage-ink/20 hover:bg-stage-ink/14`}
      >
        <Heart aria-hidden="true" className="size-4" />
        Entrar para favoritar
      </Link>
    );
  }

  function alternar() {
    const proximo = !favorito;
    setErro("");
    iniciar(async () => {
      aplicarOtimista(proximo);
      const resposta = await alternarFavorito(filmeId, proximo);
      if ("erro" in resposta && resposta.erro) setErro(resposta.erro);
      else setFavorito(proximo);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={alternar}
        aria-pressed={otimista}
        aria-label={otimista ? `Remover ${titulo} dos favoritos` : `Favoritar ${titulo}`}
        className={`${base} ${
          otimista
            ? "bg-brand text-brand-ink ring-brand hover:brightness-110"
            : "bg-stage-ink/8 text-stage-ink ring-stage-ink/20 hover:bg-stage-ink/14"
        }`}
      >
        <Heart
          aria-hidden="true"
          className={`size-4 motion-safe:transition-transform motion-safe:duration-300 ${
            otimista ? "fill-current motion-safe:scale-110" : ""
          }`}
        />
        {otimista ? "Nos favoritos" : "Favoritar"}
      </button>
      {erro ? (
        <p role="alert" className="basis-full text-sm text-red-600 dark:text-red-400">
          {erro}
        </p>
      ) : null}
    </>
  );
}
