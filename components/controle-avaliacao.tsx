"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { Star } from "lucide-react";
import { avaliarFilme } from "@/lib/acoes-conta";
import { mediaAposAvaliacao } from "@/lib/avaliacoes.mjs";
import { formatarMedia } from "@/lib/filme.mjs";

type MediaComunidadeFicha = {
  media: string;
  quantidade: number;
  valor: number;
};

type MediaNumerica = { media: number; quantidade: number };

type Estado = {
  nota: number | null;
  media: MediaNumerica | null;
};

const notas = [1, 2, 3, 4, 5] as const;

function estadoInicial(
  notaDoUsuario: number | null,
  mediaComunidade: MediaComunidadeFicha | null,
): Estado {
  return {
    nota: notaDoUsuario,
    media: mediaComunidade
      ? { media: mediaComunidade.valor, quantidade: mediaComunidade.quantidade }
      : null,
  };
}

function MediaDaComunidade({ media }: { media: MediaNumerica | null }) {
  if (!media) return null;
  const texto = formatarMedia(media.media);
  if (!texto) return null;
  return (
    <p className="ficha-nota flex flex-wrap items-center gap-2 text-sm text-white/90">
      <Star aria-hidden="true" className="size-4 fill-lampada text-lampada" strokeWidth={0} />
      <span className="font-mono tabular-nums">{texto}</span>
      <span className="text-white/60">
        {media.quantidade === 1 ? "1 avaliação" : `${media.quantidade} avaliações`}
      </span>
    </p>
  );
}

export function ControleAvaliacao({
  filmeId,
  titulo,
  logado,
  notaDoUsuario,
  mediaComunidade,
}: {
  filmeId: number;
  titulo: string;
  logado: boolean;
  notaDoUsuario: number | null;
  mediaComunidade: MediaComunidadeFicha | null;
}) {
  const [estado, setEstado] = useState(() => estadoInicial(notaDoUsuario, mediaComunidade));
  const [otimista, aplicarOtimista] = useOptimistic(
    estado,
    (atual, notaNova: number | null): Estado => ({
      nota: notaNova,
      media: mediaAposAvaliacao(atual.media, {
        notaAnterior: atual.nota,
        notaNova,
      }),
    }),
  );
  const [, iniciar] = useTransition();
  const [erro, setErro] = useState("");

  if (!logado) {
    return (
      <div className="mt-4 flex flex-col gap-3">
        <MediaDaComunidade media={otimista.media} />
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
    setErro("");
    iniciar(async () => {
      aplicarOtimista(nota);
      const resposta = await avaliarFilme(filmeId, nota);
      if ("erro" in resposta && resposta.erro) {
        setErro(resposta.erro);
        return;
      }
      if ("nota" in resposta) {
        setEstado({
          nota: resposta.nota ?? null,
          media: resposta.mediaComunidade ?? null,
        });
      }
    });
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      <MediaDaComunidade media={otimista.media} />
      {otimista.nota === null ? (
        <p className="text-sm text-white/75">Avalie este filme</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`Avaliar ${titulo}`}>
        {notas.map((nota) => {
          const marcada = otimista.nota !== null && nota <= otimista.nota;
          const rotulo =
            otimista.nota === null
              ? `Dar nota ${nota} a ${titulo}`
              : otimista.nota === nota
                ? `Sua nota: ${nota} de 5. Clique para manter`
                : `Alterar nota de ${titulo} para ${nota}`;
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
