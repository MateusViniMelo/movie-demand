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

const botaoSecundario =
  "inline-flex cursor-pointer touch-manipulation items-center justify-center rounded-full border border-stage-ink/35 bg-stage-elev text-stage-ink shadow-sm motion-safe:transition-[transform,background-color,color,border-color] motion-safe:duration-200 motion-safe:active:scale-[0.97] hover:bg-stage-ink/8 hover:border-stage-ink/50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand";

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
    <p className="ficha-nota flex flex-wrap items-center gap-2 text-sm text-stage-ink">
      <Star aria-hidden="true" className="size-4 fill-brand text-brand" strokeWidth={0} />
      <span className="font-mono font-semibold tabular-nums">{texto}</span>
      <span className="text-stage-muted">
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
        <Link href={`/entrar?volta=${encodeURIComponent(`/filme/${filmeId}`)}`} className={`${botaoSecundario} h-11 w-fit gap-2 px-5 text-sm font-semibold`}>
          <Star aria-hidden="true" className="size-4 text-stage-ink" strokeWidth={1.75} />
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
        <p className="text-sm font-medium text-stage-ink">Avalie este filme</p>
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
              className={`${botaoSecundario} size-10 ${
                marcada ? "border-brand/50 bg-brand/15 text-brand" : ""
              }`}
            >
              <Star
                aria-hidden="true"
                className={`size-5 ${marcada ? "fill-brand text-brand" : "text-stage-ink"}`}
                strokeWidth={marcada ? 0 : 1.75}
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
            className={`${botaoSecundario} h-10 px-3 text-xs font-semibold`}
          >
            Remover nota
          </button>
        ) : null}
      </div>
      {erro ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
