import Link from "next/link";
import { Fileira } from "@/components/fileira";
import { Lampadas } from "@/components/lampadas";
import { compararUsuarios } from "@/lib/recomendacoes-db";
import { usuarioAtual } from "@/lib/sessao";

const coluna = "page-gutter mx-auto mt-12 block w-full max-w-6xl";
const cartao = "rounded-xl bg-stage-elev p-6 ring-1 ring-stage-ink/8 sm:p-8";
const faixa = "mx-auto mt-10 w-full max-w-6xl";
const botao =
  "inline-flex h-11 items-center rounded-full px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

function listaNatural(itens: string[]) {
  if (itens.length <= 1) return itens.join("");
  return `${itens.slice(0, -1).join(", ")} e ${itens.at(-1)}`;
}

function Convite({ nome, children }: { nome: string; children: React.ReactNode }) {
  return (
    <div className={coluna}>
      <section aria-labelledby="comparar" className={cartao}>
        <h2 id="comparar" className="font-display text-2xl sm:text-3xl">
          Você e {nome} combinam?
        </h2>
        {children}
      </section>
    </div>
  );
}

/** Compara quem visita o link com quem compartilhou. Lê a sessão: fica dentro de `<Suspense>`. */
export async function ComparacaoDeGostos({ dono, token }: { dono: { id: string; nome: string }; token: string }) {
  const visitante = await usuarioAtual();
  const volta = encodeURIComponent(`/favoritos/${token}`);

  if (!visitante) {
    return (
      <Convite nome={dono.nome}>
        <p className="mt-3 max-w-prose text-base text-stage-muted">
          Entre na sua conta para ver a afinidade entre os seus favoritos e os de {dono.nome}, e o que vocês podem
          assistir juntos.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href={`/entrar?volta=${volta}`} className={`${botao} bg-brand text-brand-ink hover:opacity-90`}>
            Entrar para comparar
          </Link>
          <Link href={`/cadastrar?volta=${volta}`} className={`${botao} bg-stage-ink/8 hover:bg-stage-ink/14`}>
            Criar conta
          </Link>
        </div>
      </Convite>
    );
  }

  if (visitante.id === dono.id) {
    return (
      <div className={coluna}>
        <p className="rounded-xl border border-dashed border-stage-ink/20 px-6 py-4 text-sm text-stage-muted">
          Esta é a sua lista, do jeito que aparece para quem recebe o link.
        </p>
      </div>
    );
  }

  const comparacao = await compararUsuarios(visitante.id, dono.id);
  if (!comparacao) {
    return (
      <Convite nome={dono.nome}>
        <p className="mt-3 max-w-prose text-base text-stage-muted">
          Favorite alguns filmes para comparar seus gostos com os de {dono.nome}.
        </p>
        <Link href="/" className={`${botao} mt-5 bg-brand text-brand-ink hover:opacity-90`}>
          Ver o catálogo
        </Link>
      </Convite>
    );
  }

  const { afinidade, emComum, generos, juntos } = comparacao;
  const totalEmComum =
    emComum.length === 0
      ? "Nenhum favorito em comum ainda."
      : emComum.length === 1
        ? "1 favorito em comum."
        : `${emComum.length} favoritos em comum.`;

  return (
    <>
      <div className={coluna}>
        <section aria-labelledby="comparar" className={cartao}>
          <h2 id="comparar" className="legenda-larga text-xs text-stage-muted">
            Você e {dono.nome}
          </h2>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <p className="font-display text-6xl leading-none tabular-nums sm:text-7xl">
              {afinidade}%<span className="sr-only"> de afinidade</span>
            </p>
            <div className="flex flex-col gap-2">
              <Lampadas afinidade={afinidade} />
              <p aria-hidden="true" className="text-sm font-semibold">
                de afinidade
              </p>
            </div>
          </div>
          <p className="mt-4 max-w-prose text-base text-stage-muted">
            {totalEmComum}
            {generos.length > 0 ? ` Os dois gostam de ${listaNatural(generos)}.` : ""}
          </p>
        </section>
      </div>

      {emComum.length > 0 ? (
        <div className={faixa}>
          <Fileira titulo="Favoritos em comum" filmes={emComum} />
        </div>
      ) : null}
      {juntos.length > 0 ? (
        <div className={faixa}>
          <Fileira titulo="Para vocês assistirem juntos" filmes={juntos} />
        </div>
      ) : null}
    </>
  );
}
