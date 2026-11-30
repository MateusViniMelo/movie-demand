"use client";

import { useActionState } from "react";
import Link from "next/link";
import { cadastrar, entrar, type EstadoFormulario } from "@/lib/acoes-conta";

const campo =
  "h-12 w-full rounded-md border border-stage-ink/20 bg-stage-elev px-4 text-base text-stage-ink outline-none placeholder:text-stage-muted motion-safe:transition-[border-color,box-shadow] motion-safe:duration-150 focus-visible:border-brand focus-visible:shadow-[0_0_0_3px_color-mix(in_oklch,var(--color-brand)_25%,transparent)] aria-invalid:border-red-500";

function Erro({ id, texto }: { id: string; texto?: string }) {
  if (!texto) return null;
  return (
    <p id={id} className="mt-1.5 text-sm text-red-600 dark:text-red-400">
      {texto}
    </p>
  );
}

export function FormularioConta({ modo, volta }: { modo: "entrar" | "cadastrar"; volta: string }) {
  const [estado, acao, enviando] = useActionState<EstadoFormulario, FormData>(
    modo === "entrar" ? entrar : cadastrar,
    {},
  );
  const erros = estado.erros ?? {};
  const outro = modo === "entrar" ? "/cadastrar" : "/entrar";
  const sufixo = volta !== "/perfil" ? `?volta=${encodeURIComponent(volta)}` : "";

  return (
    <form action={acao} className="mt-8 flex flex-col gap-5" noValidate>
      <input type="hidden" name="volta" value={volta} />
      {modo === "cadastrar" ? (
        <div>
          <label htmlFor="nome" className="mb-1.5 block text-sm font-semibold">
            Nome
          </label>
          <input
            id="nome"
            name="nome"
            autoComplete="name"
            required
            defaultValue={estado.valores?.nome}
            aria-invalid={erros.nome ? true : undefined}
            aria-describedby={erros.nome ? "erro-nome" : undefined}
            className={campo}
          />
          <Erro id="erro-nome" texto={erros.nome} />
        </div>
      ) : null}
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-semibold">
          E-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={estado.valores?.email}
          aria-invalid={erros.email ? true : undefined}
          aria-describedby={erros.email ? "erro-email" : undefined}
          className={campo}
        />
        <Erro id="erro-email" texto={erros.email} />
      </div>
      <div>
        <label htmlFor="senha" className="mb-1.5 block text-sm font-semibold">
          Senha
        </label>
        <input
          id="senha"
          name="senha"
          type="password"
          autoComplete={modo === "entrar" ? "current-password" : "new-password"}
          required
          minLength={modo === "cadastrar" ? 8 : undefined}
          aria-invalid={erros.senha ? true : undefined}
          aria-describedby={erros.senha ? "erro-senha" : modo === "cadastrar" ? "dica-senha" : undefined}
          className={campo}
        />
        {modo === "cadastrar" && !erros.senha ? (
          <p id="dica-senha" className="mt-1.5 text-sm text-stage-muted">
            Pelo menos 8 caracteres.
          </p>
        ) : null}
        <Erro id="erro-senha" texto={erros.senha} />
      </div>

      {estado.erro ? (
        <p role="alert" className="rounded-md bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {estado.erro}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={enviando}
        className="mt-1 inline-flex h-12 cursor-pointer items-center justify-center rounded-full bg-brand px-6 text-base font-semibold text-brand-ink motion-safe:transition-[transform,opacity] motion-safe:duration-150 hover:opacity-90 motion-safe:active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-wait disabled:opacity-70"
      >
        {modo === "entrar" ? (enviando ? "Entrando…" : "Entrar") : enviando ? "Criando conta…" : "Criar conta"}
      </button>

      <p className="text-sm text-stage-muted">
        {modo === "entrar" ? "Ainda não tem conta? " : "Já tem conta? "}
        <Link
          href={`${outro}${sufixo}`}
          className="font-semibold text-brand underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          {modo === "entrar" ? "Criar conta" : "Entrar"}
        </Link>
      </p>
    </form>
  );
}
