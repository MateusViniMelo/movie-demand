"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Heart, X } from "lucide-react";
import { Lampadas } from "@/components/lampadas";
import { curtirPessoa } from "@/lib/acoes-match";
import { caminhoDoFilme } from "@/lib/filme.mjs";
import type { CartaoPessoa } from "@/lib/match-db";

type Cartaz = { id: number; titulo: string; src: string };

const LIMIAR_ARRASTO = 110;

/** Carrossel horizontal de cartazes: rola com o dedo/roda do mouse ou pelas setas. */
function Posters({ titulo, filmes }: { titulo: string; filmes: Cartaz[] }) {
  const trilho = useRef<HTMLUListElement>(null);
  const [bordas, setBordas] = useState({ inicio: true, fim: true });
  const medir = useCallback(() => {
    const el = trilho.current;
    if (!el) return;
    setBordas({ inicio: el.scrollLeft <= 2, fim: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
  }, []);
  useEffect(() => {
    const el = trilho.current;
    if (!el) return;
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, [medir]);
  if (filmes.length === 0) return null;
  const rolar = (sentido: 1 | -1) =>
    trilho.current?.scrollBy({ left: sentido * trilho.current.clientWidth * 0.8, behavior: "smooth" });
  const seta =
    "seta-carrossel grid size-8 shrink-0 cursor-pointer place-items-center rounded-full bg-stage-ink/8 hover:bg-stage-ink/16 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
  return (
    <section className="mt-5 w-full min-w-0" data-carrossel>
      <div className="flex items-center justify-between gap-2">
        <h3 className="legenda-larga text-[0.65rem] text-stage-muted">
          {titulo} <span className="tabular-nums">({filmes.length})</span>
        </h3>
        {!(bordas.inicio && bordas.fim) ? (
          <div className="flex gap-1.5">
            <button type="button" onClick={() => rolar(-1)} disabled={bordas.inicio} style={{ visibility: bordas.inicio ? "hidden" : undefined }} aria-label={`Anterior: ${titulo}`} className={seta}>
              <ChevronLeft aria-hidden="true" className="size-4" />
            </button>
            <button type="button" onClick={() => rolar(1)} disabled={bordas.fim} style={{ visibility: bordas.fim ? "hidden" : undefined }} aria-label={`Próximo: ${titulo}`} className={seta}>
              <ChevronRight aria-hidden="true" className="size-4" />
            </button>
          </div>
        ) : null}
      </div>
      <ul ref={trilho} onScroll={medir} className="carrossel mt-2">
        {filmes.map((filme) => (
          <li key={filme.id}>
            <Link
              href={caminhoDoFilme(filme.id)}
              title={filme.titulo}
              className="block rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <span className="carrossel-capa">
                <Image src={filme.src} alt={filme.titulo} fill sizes="88px" />
              </span>
              <span className="carrossel-titulo text-stage-muted">{filme.titulo}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function listaNatural(itens: string[]) {
  if (itens.length <= 1) return itens.join("");
  return `${itens.slice(0, -1).join(", ")} e ${itens.at(-1)}`;
}

type Match = { id: string; nome: string };

/**
 * Página do Descobrir: mostra o cartão (ou `children` quando não há mais perfis)
 * e guarda o aviso de match, que precisa sobreviver à troca do cartão.
 */
export function Descobrir({
  cartao,
  restantes,
  children,
}: {
  cartao: CartaoPessoa | null;
  restantes: number;
  children?: React.ReactNode;
}) {
  const [match, setMatch] = useState<Match | null>(null);
  return (
    <>
      {cartao ? (
        <CartaoArrastavel key={cartao.id} cartao={cartao} restantes={restantes} match={match} aoMatch={setMatch} />
      ) : (
        children
      )}
      {match ? <AvisoDeMatch match={match} fechar={() => setMatch(null)} /> : null}
    </>
  );
}

/** Um perfil: passar, curtir, arrastar ou setas. Remonta a cada pessoa (key). */
function CartaoArrastavel({
  cartao,
  restantes,
  match,
  aoMatch,
}: {
  cartao: CartaoPessoa;
  restantes: number;
  match: Match | null;
  aoMatch: (match: Match) => void;
}) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [desvio, setDesvio] = useState(0);
  const [arrastando, setArrastando] = useState(false);
  const [saida, setSaida] = useState<"esq" | "dir" | null>(null);
  const inicio = useRef<number | null>(null);

  const decidir = useCallback(
    (gostou: boolean) => {
      if (pendente || match) return;
      setErro(null);
      setSaida(gostou ? "dir" : "esq");
      iniciar(async () => {
        const resposta = await curtirPessoa(cartao.id, gostou);
        if ("erro" in resposta) {
          setErro(resposta.erro);
          setSaida(null);
          setDesvio(0);
        } else if (resposta.match) {
          aoMatch(resposta.match);
        }
      });
    },
    [aoMatch, cartao.id, match, pendente],
  );

  useEffect(() => {
    const teclas = (evento: KeyboardEvent) => {
      if (evento.target instanceof HTMLElement && evento.target.closest("input, textarea, [contenteditable]")) return;
      if (evento.key === "ArrowLeft") decidir(false);
      if (evento.key === "ArrowRight") decidir(true);
    };
    window.addEventListener("keydown", teclas);
    return () => window.removeEventListener("keydown", teclas);
  }, [decidir]);

  const deslocamento = saida === "dir" ? 640 : saida === "esq" ? -640 : desvio;
  const inclinacao = deslocamento / 24;
  const selo = desvio > 40 ? "curtir" : desvio < -40 ? "passar" : null;

  return (
    <div className="mx-auto w-full max-w-md">
      <article
        aria-labelledby="pessoa-nome"
        onPointerDown={(evento) => {
          if ((evento.target as HTMLElement).closest("a, button, .carrossel")) return;
          inicio.current = evento.clientX;
          setArrastando(true);
          evento.currentTarget.setPointerCapture(evento.pointerId);
        }}
        onPointerMove={(evento) => {
          if (inicio.current !== null) setDesvio(evento.clientX - inicio.current);
        }}
        onPointerUp={() => {
          if (inicio.current === null) return;
          inicio.current = null;
          setArrastando(false);
          if (desvio > LIMIAR_ARRASTO) decidir(true);
          else if (desvio < -LIMIAR_ARRASTO) decidir(false);
          else setDesvio(0);
        }}
        onPointerCancel={() => {
          inicio.current = null;
          setArrastando(false);
          setDesvio(0);
        }}
        style={{ transform: `translateX(${deslocamento}px) rotate(${inclinacao}deg)` }}
        className={`relative min-w-0 overflow-hidden touch-pan-y rounded-2xl bg-stage-elev p-6 shadow-xl ring-1 ring-stage-ink/10 select-none sm:p-7 ${
          !arrastando ? "motion-safe:transition-transform motion-safe:duration-300" : ""
        } ${saida ? "opacity-0 motion-safe:transition-[transform,opacity]" : ""}`}
      >
        {selo ? (
          <span
            aria-hidden="true"
            className={`absolute top-6 rounded-md border-2 px-2 py-0.5 font-display text-xl tracking-wide uppercase ${
              selo === "curtir" ? "left-6 -rotate-12 border-brand text-brand" : "right-6 rotate-12 border-stage-muted text-stage-muted"
            }`}
          >
            {selo === "curtir" ? "Curtir" : "Passar"}
          </span>
        ) : null}

        <div className="flex items-center gap-4">
          <span
            aria-hidden="true"
            className="grid size-16 shrink-0 place-items-center rounded-full bg-brand font-display text-3xl text-brand-ink shadow-[0_0_32px_-6px_var(--color-brand)]"
          >
            {cartao.nome.trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h2 id="pessoa-nome" className="font-display text-3xl leading-none break-words sm:text-4xl">
              {cartao.nome}
            </h2>
            <p className="mt-1 text-sm text-stage-muted">
              {cartao.totalFavoritos === 1 ? "1 favorito" : `${cartao.totalFavoritos} favoritos`}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
          <p className="font-display text-5xl leading-none tabular-nums">
            {cartao.afinidade}%<span className="sr-only"> de afinidade</span>
          </p>
          <div className="flex flex-col gap-1.5">
            <Lampadas afinidade={cartao.afinidade} />
            <p className="text-sm font-semibold">{cartao.rotulo}</p>
          </div>
        </div>
        {cartao.generos.length > 0 ? (
          <p className="mt-3 text-sm text-stage-muted">Os dois gostam de {listaNatural(cartao.generos)}.</p>
        ) : null}

        <Posters titulo="Favoritos em comum" filmes={cartao.emComum} />
        <Posters titulo={`Favoritos de ${cartao.nome}`} filmes={cartao.favoritos} />
        <Posters titulo="Para vocês assistirem juntos" filmes={cartao.juntos} />
      </article>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => decidir(false)}
          disabled={pendente || match !== null}
          aria-label={`Passar ${cartao.nome}`}
          style={{ height: "3.5rem" }}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-stage-elev text-base font-semibold text-stage-ink ring-1 ring-stage-ink/20 hover:bg-stage-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50 motion-safe:transition motion-safe:active:scale-95"
        >
          <X aria-hidden="true" style={{ width: 22, height: 22 }} />
          Passar
        </button>
        <button
          type="button"
          onClick={() => decidir(true)}
          disabled={pendente || match !== null}
          aria-label={`Curtir ${cartao.nome}`}
          style={{ height: "3.5rem" }}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-brand text-base font-semibold text-brand-ink shadow-[0_0_32px_-6px_var(--color-brand)] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50 motion-safe:transition motion-safe:active:scale-95"
        >
          <Heart aria-hidden="true" style={{ width: 22, height: 22 }} fill="currentColor" />
          Curtir
        </button>
      </div>
      <p className="mt-3 text-center text-xs text-stage-muted">
        Arraste o cartão ou use ← e →. {restantes === 0 ? "Último perfil." : restantes === 1 ? "Mais 1 perfil." : `Mais ${restantes} perfis.`}
      </p>
      <p role="status" aria-live="polite" className="mt-2 min-h-5 text-center text-sm text-red-400">
        {erro}
      </p>

    </div>
  );
}

function AvisoDeMatch({ match, fechar }: { match: Match; fechar: () => void }) {
  useEffect(() => {
    const esc = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") fechar();
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [fechar]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="deu-match"
      className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-6 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-2xl bg-stage-elev p-8 text-center ring-1 ring-brand/40">
        <p className="legenda-larga text-xs text-brand">Vocês se curtiram</p>
        <h2 id="deu-match" className="mt-2 font-display text-5xl leading-none">
          Deu match!
        </h2>
        <p className="mt-4 text-base text-stage-muted">
          Você e {match.nome} curtiram os gostos um do outro. Veja o que assistir juntos.
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <Link
            href={`/matches/${match.id}`}
            // O Next guarda esta página oculta: fechar evita reencontrar o aviso ao voltar.
            onClick={fechar}
            autoFocus
            className="inline-flex h-11 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-brand-ink hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Ver o match
          </Link>
          <button
            type="button"
            onClick={fechar}
            className="inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-stage-ink/8 px-5 text-sm font-semibold hover:bg-stage-ink/14 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Continuar descobrindo
          </button>
        </div>
      </div>
    </div>
  );
}
