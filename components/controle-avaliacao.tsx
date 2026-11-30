"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { Star } from "lucide-react";
import { avaliarFilme } from "@/lib/acoes-conta";
import { mediaAposAvaliacao } from "@/lib/avaliacoes.mjs";

type MediaComunidade = { media: number; quantidade: number };

type Estado = {
  nota: number | null;
  media: MediaComunidade | null;
};

function formatarMedia(media: number) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(media);
}

const notas = [1, 2, 3, 4, 5] as const;

export function ControleAvaliacao({
  filmeId,
  titulo,
  logado,
  notaInicial,
  mediaInicial,
}: {
  filmeId: number;
  titulo: string;
  logado: boolean;
  notaInicial: number | null;
  mediaInicial: MediaComunidade | null;
}) {
  const [estado, setEstado] = useState<Estado>({
    nota: notaInicial,
    media: mediaInicial,
  });
  const [otimista, aplicarOtimista] = useOptimistic(
    estado,
    (_atual, proximo: Estado) => proximo,
  );
  const [, iniciar] = useTransition();
  const [erro, setErro] = useState("");

  function Media() {
    if (!otimista.media) return null;
    return (
      <p className="ficha-nota flex flex-wrap items-center gap-2 text-sm text-white/90">
        <Star aria-hidden="true" className="size-4 fill-lampada text-lampada" strokeWidth={0} />
        <span className="font-mono tabular-nums">{formatarMedia(otimista.media.media)}</span>
        <span className="text-white/60">
          {otimista.media.quantidade === 1
            ? "1 avaliação"
            : `${otimista.media.quantidade} avaliações`}
        </span>
      </p>
    );
  }

  if (!logado) {
    return (
      <div className="mt-4 flex flex-col gap-3">
        <Media />
        <Link
          href={`/entrar?volta=${encodeURIComponent(`/filme/${filmeId}`)}`}
          className="inline-flex h-11 w-fit cursor-pointer touch-manipulation items-center gap-2 rounded-full bg-white/10 px-5 text-sm font-semibold text-white ring-1 ring-white/30 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <Star aria-hidden="true" className="size-4" />
          Entrar para avaliar
        </Link>
      </div>
    );
  }

  function escolher(nota: number | null) {
    const proximo: Estado = {
      nota,
      media: mediaAposAvaliacao(estado.media, {
        notaAnterior: estado.nota,
        notaNova: nota,
      }),
    };
    setErro("");
    iniciar(async () => {
      aplicarOtimista(proximo);
      const resposta = await avaliarFilme(filmeId, nota);
      if ("erro" in resposta && resposta.erro) {
        setErro(resposta.erro);
        return;
      }
      if ("nota" in resposta) {
        setEstado({
          nota: resposta.nota,
          media: resposta.mediaComunidade,
        });
      }
    });
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      <Media />
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`Avaliar ${titulo}`}>
        {notas.map((nota) => {
          const marcada = otimista.nota !== null && nota <= otimista.nota;
          const rotulo =
            otimista.nota === nota
              ? `Sua nota: ${nota} de 5. Clique para manter`
              : `Dar nota ${nota} a ${titulo}`;
          return (
            <button
              key={nota}
              type="button"
              onClick={() => escolher(nota)}
              aria-pressed={otimista.nota === nota}
              aria-label={rotulo}
              className="inline-flex size-10 cursor-pointer touch-manipulation items-center justify-center rounded-full text-sm font-semibold ring-1 ring-white/30 motion-safe:transition-[transform,background-color,color] motion-safe:duration-200 motion-safe:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white hover:bg-white/15"
            >
              <Star
                aria-hidden="true"
                className={`size-5 ${
                  marcada ? "fill-lampada text-lampada" : "text-white/55"
                }`}
                strokeWidth={marcada ? 0 : 1.5}
              />
              <span className="sr-only">{nota}</span>
            </button>
          );
        })}
        {otimista.nota !== null ? (
          <button
            type="button"
            onClick={() => escolher(null)}
            aria-label={`Remover nota de ${titulo}`}
            className="inline-flex h-10 cursor-pointer touch-manipulation items-center rounded-full bg-white/10 px-3 text-xs font-semibold text-white/85 ring-1 ring-white/30 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            Remover nota
          </button>
        ) : null}
      </div>
      {erro ? (
        <p role="alert" className="text-sm text-red-300">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
