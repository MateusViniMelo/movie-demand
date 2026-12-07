function Contagem() {
  return (
    <div className="contagem" aria-hidden="true">
      <span className="contagem-cruz" />
      <span className="contagem-varredura" />
      <span className="contagem-numero">3</span>
      <span className="contagem-numero">2</span>
      <span className="contagem-numero">1</span>
    </div>
  );
}

function Barra({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`cena-bloco block rounded-[3px] ${className}`} />;
}

function FileiraFantasma({ quantidade = 8 }: { quantidade?: number }) {
  return (
    <div className="space-y-3">
      <div className="page-gutter">
        <Barra className="h-6 w-44 sm:h-7" />
      </div>
      <ul className="page-gutter flex gap-2 overflow-hidden sm:gap-3">
        {Array.from({ length: quantidade }, (_, indice) => (
          <li
            key={indice}
            className="cena-bloco aspect-[2/3] w-[7.75rem] shrink-0 rounded-[4px] sm:w-[11rem]"
            style={{ animationDelay: `${indice * 90}ms` }}
          />
        ))}
      </ul>
    </div>
  );
}

export function CarregandoVitrine({ rotulo }: { rotulo: string }) {
  return (
    <div className="cena" aria-busy="true">
      <h1 id="conteudo" tabIndex={-1} className="sr-only">
        Cineverso
      </h1>
      <p className="sr-only" role="status">
        {rotulo}
      </p>
      <div className="cena-tela relative min-h-[78vh] overflow-hidden">
        <Contagem />
        <div className="page-gutter relative z-10 flex min-h-[78vh] max-w-xl flex-col justify-end gap-3 pt-28 pb-28">
          <Barra className="h-4 w-24" />
          <Barra className="h-12 w-[min(26rem,80vw)] sm:h-16" />
          <Barra className="h-4 w-[min(30rem,85vw)]" />
          <Barra className="h-4 w-[min(22rem,70vw)]" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-6xl space-y-8 pb-16">
        <FileiraFantasma />
        <FileiraFantasma />
      </div>
    </div>
  );
}

export function CarregandoFicha({ rotulo, children }: { rotulo: string; children?: React.ReactNode }) {
  return (
    <div className="cena" aria-busy="true">
      <h1 id="conteudo" tabIndex={-1} className="sr-only">
        Filme
      </h1>
      <p className="sr-only" role="status">
        {rotulo}
      </p>
      <section className="relative overflow-hidden bg-stage">
        <div className="ficha-still-zona relative bg-[#0a1518]">
          <div className="cena-tela cena-tela-still relative h-[min(52vh,32rem)] w-full overflow-hidden">
            <Contagem />
            <div className="ficha-still-fade absolute inset-x-0 bottom-0 h-40" aria-hidden="true" />
          </div>
          <div className="ficha-shell relative z-10 -mt-[clamp(5rem,18vh,9rem)] flex flex-col pl-(--ficha-recuo) pr-(--ficha-recuo-dir) pb-10">
            <div className="ficha-shell-centro w-full">
              {children}
              <div className="mt-6 flex flex-col gap-6 sm:mt-8 sm:flex-row sm:items-start sm:justify-center sm:gap-x-[clamp(1.25rem,3.5vw,2.75rem)]">
                <span
                  aria-hidden="true"
                  className="cena-bloco cena-bloco-still mx-auto aspect-[2/3] w-[clamp(10.5rem,34vw,18rem)] shrink-0 rounded-md sm:mx-0"
                />
                <div className="flex w-full max-w-3xl flex-col gap-3 pt-2 sm:w-[min(100%,48rem)]">
                  <span className="cena-bloco cena-bloco-still block h-12 w-[min(24rem,85%)] rounded-[3px] sm:h-14" />
                  <span className="cena-bloco cena-bloco-still block h-4 w-20 rounded-[3px]" />
                  <span className="cena-bloco cena-bloco-still block h-4 w-44 rounded-[3px]" />
                  <div className="flex gap-2 pt-1">
                    <span className="cena-bloco cena-bloco-still block h-6 w-20 rounded-full" />
                    <span className="cena-bloco cena-bloco-still block h-6 w-24 rounded-full" />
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
        <div className="ficha-corpo relative z-10 mx-auto w-full max-w-6xl space-y-3 pl-(--ficha-recuo) pr-(--ficha-recuo-dir) pt-8 pb-16">
          <span className="cena-bloco block h-4 w-full max-w-3xl rounded-[3px]" />
          <span className="cena-bloco block h-4 w-[92%] max-w-3xl rounded-[3px]" />
          <span className="cena-bloco block h-4 w-[70%] max-w-3xl rounded-[3px]" />
        </div>
      </section>
    </div>
  );
}

export function CarregandoBusca({ rotulo }: { rotulo: string }) {
  return (
    <div className="cena" aria-busy="true">
      <p className="sr-only" role="status">
        {rotulo}
      </p>
      <Barra className="h-11 w-full max-w-sm rounded-full" />
      <ul className="mt-6">
        {Array.from({ length: 5 }, (_, indice) => (
          <li
            key={indice}
            className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-x-4 border-t border-stage-ink/12 py-3 sm:grid-cols-[14rem_minmax(0,1fr)]"
          >
            <span
              aria-hidden="true"
              className="cena-bloco block aspect-video"
              style={{ animationDelay: `${indice * 90}ms` }}
            />
            <span className="flex flex-col gap-2">
              <Barra className="h-7 w-[min(18rem,80%)] sm:h-9" />
              <Barra className="h-4 w-32" />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
