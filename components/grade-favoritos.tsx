"use client";

import { Poster } from "@/components/poster";
import type { FilmeFavorito } from "@/lib/favoritos-db";

export function GradeFavoritos({ filmes }: { filmes: FilmeFavorito[] }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.75rem,1fr))] gap-x-3 gap-y-5 sm:grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] sm:gap-x-4">
      {filmes.map((filme) => (
        <li key={filme.id} className="min-w-0">
          <Poster filme={filme} />
          <p className="mt-2 truncate text-sm text-stage-muted" aria-hidden="true">
            {filme.titulo}
          </p>
        </li>
      ))}
    </ul>
  );
}
