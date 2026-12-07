const autores = [
  "Agnes K. S. Maia",
  "Gabriel S. Pereira",
  "Mateus V. S. Melo",
  "Thyago R. S. Silva",
] as const;

export function Rodape() {
  return (
    <footer
      className="mt-auto border-t border-stage-ink/10 bg-stage-elev text-stage-ink"
      aria-labelledby="rodape-creditos"
    >
      <div className="page-gutter mx-auto flex w-full max-w-6xl flex-col gap-5 py-8 pb-[max(2rem,env(safe-area-inset-bottom))] sm:gap-6 sm:py-10">
        <div className="flex flex-col gap-3 sm:gap-4">
          <p
            id="rodape-creditos"
            className="legenda-larga flex items-center gap-2 text-[0.65rem] text-brand sm:text-[0.7rem]"
          >
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-lampada shadow-[0_0_10px_2px_color-mix(in_oklch,var(--color-lampada)_65%,transparent)]"
            />
            Créditos
          </p>
          <ul className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-0 sm:gap-y-2">
            {autores.map((nome, indice) => (
              <li
                key={nome}
                className="text-sm leading-relaxed font-medium text-stage-ink sm:text-[0.95rem]"
              >
                {indice > 0 ? (
                  <span aria-hidden="true" className="mr-3 hidden text-stage-muted/55 sm:inline">
                    ·
                  </span>
                ) : null}
                {nome}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm leading-relaxed text-stage-muted">
          Cineverso · Redes Multimídia (EN05228) · UFPA
        </p>
      </div>
    </footer>
  );
}
