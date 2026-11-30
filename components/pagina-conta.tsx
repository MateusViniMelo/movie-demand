import { Suspense } from "react";
import { redirect } from "next/navigation";
import { FormularioConta } from "@/components/formulario-conta";
import { Topo } from "@/components/topo";
import { destinoSeguro } from "@/lib/conta.mjs";
import { usuarioAtual } from "@/lib/sessao";

const textos = {
  entrar: {
    legenda: "Sua conta",
    titulo: "Entrar",
    apoio: "Entre para guardar filmes nos seus favoritos e compartilhar a lista.",
  },
  cadastrar: {
    legenda: "Nova conta",
    titulo: "Criar conta",
    apoio: "Com uma conta você guarda filmes nos favoritos e compartilha a lista por link.",
  },
};

export function PaginaConta({
  modo,
  searchParams,
}: {
  modo: "entrar" | "cadastrar";
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const texto = textos[modo];
  return (
    <main className="min-h-dvh bg-stage text-stage-ink">
      <Topo modo="pagina" comBusca={false} />
      <div className="page-gutter mx-auto w-full max-w-md pt-32 pb-[max(4rem,env(safe-area-inset-bottom))] sm:pt-40">
        <p className="legenda-larga flex items-center gap-2 text-[0.7rem] text-brand">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-brand shadow-[0_0_10px_var(--color-brand)]" />
          {texto.legenda}
        </p>
        <h1 id="conteudo" tabIndex={-1} className="mt-3 font-display text-5xl leading-[0.95] sm:text-6xl">
          {texto.titulo}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-stage-muted">{texto.apoio}</p>
        <Suspense fallback={<div className="mt-8 h-80" aria-hidden="true" />}>
          <Formulario modo={modo} searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function Formulario({
  modo,
  searchParams,
}: {
  modo: "entrar" | "cadastrar";
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const volta = destinoSeguro(Array.isArray(params.volta) ? params.volta[0] : params.volta);
  if (await usuarioAtual()) redirect(volta);
  return <FormularioConta modo={modo} volta={volta} />;
}
