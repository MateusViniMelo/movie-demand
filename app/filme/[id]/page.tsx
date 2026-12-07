import type { Metadata } from "next";
import { Suspense, ViewTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Play } from "lucide-react";
import { CarregandoFicha } from "@/components/carregando";
import { CarrosselElenco } from "@/components/carrossel-elenco";
import { CarrosselImagens } from "@/components/carrossel-imagens";
import { ControleAvaliacao } from "@/components/controle-avaliacao";
import { Recomendacoes } from "@/components/recomendacoes";
import { Topo } from "@/components/topo";
import { Voltar } from "@/components/voltar";
import { mediaDoFilmeNoBanco, notaDoUsuarioNoBanco } from "@/lib/avaliacoes-db";
import { carregarFilme } from "@/lib/filme-db";
import { fichaDoFilme, idDoFilme } from "@/lib/filme.mjs";
import { carregarImagensTmdb } from "@/lib/tmdb-imagens.mjs";
import { BotaoFavorito } from "@/components/botao-favorito";
import { estaNosFavoritos } from "@/lib/favoritos-db";
import { usuarioAtual } from "@/lib/sessao";

async function Favoritar({ filmeId, titulo }: { filmeId: number; titulo: string }) {
  const usuario = await usuarioAtual();
  const inicial = usuario ? await estaNosFavoritos(usuario.id, filmeId) : false;
  return <BotaoFavorito filmeId={filmeId} titulo={titulo} logado={usuario !== null} inicial={inicial} />;
}

async function Avaliar({ filmeId, titulo }: { filmeId: number; titulo: string }) {
  const usuario = await usuarioAtual();
  const [mediaBruta, notaBruta] = await Promise.all([
    mediaDoFilmeNoBanco({ filmeId }),
    usuario ? notaDoUsuarioNoBanco({ usuarioId: usuario.id, filmeId }) : Promise.resolve(null),
  ]);
  const { mediaComunidade, notaDoUsuario } = fichaDoFilme(
    { titulo },
    { mediaComunidade: mediaBruta, notaDoUsuario: notaBruta },
  );
  return (
    <ControleAvaliacao
      filmeId={filmeId}
      titulo={titulo}
      logado={usuario !== null}
      mediaComunidade={mediaComunidade}
      notaDoUsuario={notaDoUsuario}
    />
  );
}

export async function generateMetadata(props: PageProps<"/filme/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  const filmeId = idDoFilme(id);
  if (filmeId === null) notFound();
  const linha = await carregarFilme(filmeId);
  if (!linha) notFound();
  const ficha = fichaDoFilme(linha);
  return { title: ficha.titulo };
}

export default function PaginaFilme(props: PageProps<"/filme/[id]">) {
  return (
    <main className="min-h-dvh bg-stage text-stage-ink">
      <Topo />
      <Suspense
        fallback={
          <ViewTransition exit="cena-sai" default="none">
            <CarregandoFicha rotulo="Carregando o filme…">
              <Voltar />
            </CarregandoFicha>
          </ViewTransition>
        }
      >
        <ViewTransition enter="cena-entra" default="none">
          <Ficha params={props.params} />
        </ViewTransition>
      </Suspense>
    </main>
  );
}

async function Ficha({ params }: { params: PageProps<"/filme/[id]">["params"] }) {
  const { id } = await params;
  const filmeId = idDoFilme(id);
  if (filmeId === null) notFound();
  const linha = await carregarFilme(filmeId);
  if (!linha) notFound();
  const ficha = fichaDoFilme(linha);
  const imagensTmdb = await carregarImagensTmdb(filmeId, ficha.titulo);
  const imagens = imagensTmdb.length > 0 ? imagensTmdb : ficha.imagens;

  const temCorpo =
    Boolean(ficha.sinopse) || ficha.elenco.length > 0 || imagens.length > 0 || Boolean(ficha.trailerEmbed);

  return (
    <>
      <section aria-labelledby="conteudo" className="ficha-still relative overflow-hidden bg-stage text-stage-ink">
        <div className="ficha-still-zona relative bg-[#0a1518] text-white">
          <div className="ficha-still-banner relative h-[min(52vh,32rem)] w-full overflow-hidden">
            {ficha.fundo ? (
              <Image
                src={ficha.fundo}
                alt=""
                fill
                sizes="100vw"
                preload
                className="ficha-still-foto object-cover object-[center_18%] scale-[1.02]"
              />
            ) : null}
            <div className="ficha-still-scrim absolute inset-0" aria-hidden="true" />
            <div
              className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/35 to-black/10"
              aria-hidden="true"
            />
            <div className="ficha-still-fade absolute inset-x-0 bottom-0 h-40" aria-hidden="true" />
          </div>

          <div className="ficha-shell relative z-10 -mt-[clamp(5rem,18vh,9rem)] flex min-w-0 flex-col pl-(--ficha-recuo) pr-(--ficha-recuo-dir) pb-10 sm:pb-12">
            <div className="ficha-shell-centro">
              <Voltar tom="still" />
              <div className="ficha-placa-linha mt-6 flex min-w-0 flex-col gap-6 sm:mt-8 sm:flex-row sm:items-start sm:justify-center sm:gap-x-[clamp(1.25rem,3.5vw,2.75rem)]">
                {ficha.poster ? (
                  <div className="ficha-placa relative mx-auto aspect-[2/3] w-[clamp(10.5rem,34vw,18rem)] shrink-0 overflow-hidden rounded-md bg-[#14262b] shadow-[0_24px_60px_-18px_rgba(0,0,0,0.85)] ring-1 ring-white/15 sm:mx-0">
                    <Image
                      src={ficha.poster}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 168px, 288px"
                      className="object-cover"
                    />
                  </div>
                ) : null}
                <div className="ficha-copy min-w-0 w-full max-w-3xl pt-1 sm:w-[min(100%,48rem)] sm:pt-2">
                  <h1
                    id="conteudo"
                    tabIndex={-1}
                    className="ficha-titulo min-w-0 scroll-mt-28 font-display text-4xl leading-[0.95] tracking-tight break-words text-balance text-white drop-shadow-[0_2px_24px_rgba(0,0,0,0.45)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:text-5xl md:text-6xl"
                  >
                    {ficha.titulo}
                  </h1>

                  <Suspense fallback={<div className="mt-4 h-11" aria-hidden="true" />}>
                    <Avaliar filmeId={filmeId} titulo={ficha.titulo} />
                  </Suspense>

                  {ficha.detalhe ? (
                    <p className="ficha-meta mt-3 font-mono text-sm tracking-wide text-white/80 tabular-nums">
                      {ficha.detalhe}
                    </p>
                  ) : null}

                  {ficha.generos.length > 0 ? (
                    <ul className="ficha-generos mt-4 flex flex-wrap gap-2" aria-label="Gêneros">
                      {ficha.generos.map((genero) => (
                        <li key={genero.id}>
                          <Link
                            href={`/genero/${genero.id}`}
                            aria-label={`Filmes do gênero ${genero.nome}`}
                            className="inline-flex max-w-full items-center whitespace-nowrap rounded-full border border-lampada/45 bg-lampada/10 px-3 py-1 text-xs font-semibold text-lampada focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                          >
                            {genero.nome}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    {ficha.trailerEmbed ? (
                      <a
                        href="#trailer"
                        className="ficha-cta inline-flex h-11 cursor-pointer touch-manipulation items-center gap-2 rounded-full bg-lampada px-5 text-sm font-semibold text-letreiro-ink shadow-[0_0_28px_-6px_var(--color-lampada)] motion-safe:transition-[transform,background-color,box-shadow] motion-safe:duration-200 motion-safe:[transition-timing-function:cubic-bezier(0.16,1,0.3,1)] hover:bg-[#ffc95c] hover:shadow-[0_0_36px_-4px_var(--color-lampada)] motion-safe:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                      >
                        <Play aria-hidden="true" className="size-4 fill-current" strokeWidth={0} />
                        Ver trailer
                      </a>
                    ) : null}
                    <Suspense fallback={<span className="h-11 w-36" aria-hidden="true" />}>
                      <Favoritar filmeId={filmeId} titulo={ficha.titulo} />
                    </Suspense>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-stage to-transparent"
            aria-hidden="true"
          />
        </div>

        {temCorpo ? (
          <div className="ficha-corpo relative z-10 mx-auto w-full max-w-6xl pl-(--ficha-recuo) pr-(--ficha-recuo-dir) pt-8 pb-[clamp(3rem,8vh,5rem)]">
            <div className="ficha-corpo-centro mx-auto w-full max-w-3xl sm:max-w-none">
              {ficha.sinopse ? (
                <p
                  id="ficha-sinopse"
                  className="max-w-3xl text-base leading-relaxed break-words text-stage-ink"
                >
                  {ficha.sinopse}
                </p>
              ) : null}

              {ficha.elenco.length > 0 ? (
                <section
                  aria-labelledby="elenco"
                  className={`ficha-secao ${ficha.sinopse ? "mt-10" : ""}`}
                >
                  <h2
                    id="elenco"
                    className="ficha-secao-titulo scroll-mt-28 font-display text-2xl leading-tight tracking-tight text-balance text-stage-ink sm:text-3xl"
                  >
                    Elenco
                  </h2>
                  <div className="mt-5">
                    <CarrosselElenco pessoas={ficha.elenco} />
                  </div>
                </section>
              ) : null}

              {imagens.length > 0 ? (
                <section
                  aria-labelledby="imagens"
                  className={`ficha-secao ${ficha.sinopse || ficha.elenco.length > 0 ? "mt-10" : ""}`}
                >
                  <h2
                    id="imagens"
                    className="ficha-secao-titulo scroll-mt-28 font-display text-2xl leading-tight tracking-tight text-balance text-stage-ink sm:text-3xl"
                  >
                    Imagens
                  </h2>
                  <div className="mt-5">
                    <CarrosselImagens imagens={imagens} />
                  </div>
                </section>
              ) : null}

              {ficha.trailerEmbed ? (
                <section
                  aria-labelledby="trailer"
                  className={`ficha-secao pb-2 ${ficha.sinopse || ficha.elenco.length > 0 || imagens.length > 0 ? "mt-10" : ""}`}
                >
                  <h2
                    id="trailer"
                    className="ficha-secao-titulo scroll-mt-28 font-display text-2xl leading-tight tracking-tight text-balance text-stage-ink sm:text-3xl"
                  >
                    Trailer
                  </h2>
                  <div className="ficha-trailer mt-5 aspect-video w-full overflow-hidden rounded-md bg-stage-elev ring-1 ring-stage-ink/10 shadow-[0_20px_50px_-28px_rgba(0,0,0,0.35)]">
                    <iframe
                      src={ficha.trailerEmbed}
                      title={`Trailer de ${ficha.titulo}`}
                      className="size-full border-0"
                      loading="lazy"
                      allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                    />
                  </div>
                  {ficha.trailerUrl ? (
                    <p className="mt-3 text-sm text-stage-muted">
                      <a
                        href={ficha.trailerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-4 motion-safe:transition-colors motion-safe:duration-150 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
                      >
                        Abrir no YouTube
                      </a>
                    </p>
                  ) : null}
                </section>
              ) : null}
            </div>
          </div>
        ) : null}
      </section>

      <div className="faixa-ficha relative z-10 mx-auto w-full max-w-6xl">
        <Recomendacoes filmeId={filmeId} />
      </div>
    </>
  );
}
