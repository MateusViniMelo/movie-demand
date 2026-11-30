/** Dez lâmpadas de letreiro: uma acesa a cada 10% de afinidade. */
export function Lampadas({ afinidade }: { afinidade: number }) {
  const acesas = Math.round(afinidade / 10);
  return (
    <span aria-hidden="true" className="flex gap-1.5">
      {Array.from({ length: 10 }, (_, indice) => (
        <span
          key={indice}
          className={`size-3 rounded-full sm:size-3.5 ${
            indice < acesas
              ? "bg-lampada shadow-[0_0_10px_1px_color-mix(in_oklch,var(--color-lampada)_70%,transparent)]"
              : "bg-stage-ink/15"
          }`}
        />
      ))}
    </span>
  );
}
