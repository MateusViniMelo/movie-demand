"use client";

import { useLinkStatus } from "next/link";

/** Precisa ser descendente de um `<Link>`; o pai deve ser `relative`. */
export function IndicadorLink() {
  const { pending } = useLinkStatus();
  return (
    <span aria-hidden="true" className="indicador-link" data-pendente={pending ? "" : undefined}>
      <span className="indicador-link-feixe" />
    </span>
  );
}
