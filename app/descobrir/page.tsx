import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Descobrir } from "@/components/descobrir";
import { Aviso, BotaoDescobrir, LinkMatches, botaoPrimario, coluna } from "@/components/pagina-descobrir";
import { Topo } from "@/components/topo";
import { listarMatches, proximoCartao } from "@/lib/match-db";
import { usuarioAtual } from "@/lib/sessao";

export const metadata: Metadata = { title: "Descobrir pessoas", robots: { index: false } };

export default function PaginaDescobrir() {
  return (
    <main className="min-h-dvh bg-stage text-stage-ink">
      <Topo solidoSempre />
      <Suspense
        fallback={
          <p className={`${coluna} text-base text-stage-muted`} role="status">
            Procurando pessoas com gostos parecidos…
          </p>
        }
      >
        <Conteudo />
      </Suspense>
    </main>
  );
}

async function Conteudo() {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/entrar?volta=/descobrir");
  const [estado, matches] = await Promise.all([proximoCartao(usuario.id), listarMatches(usuario.id)]);

  return (
    <div className={`${coluna} pb-[max(4rem,env(safe-area-inset-bottom))]`}>
      <header className="mx-auto mb-8 flex w-full max-w-md flex-wrap items-end justify-between gap-4">
        <div>
          <p className="legenda-larga text-[0.7rem] text-brand">Pessoas</p>
          <h1 id="conteudo" tabIndex={-1} className="mt-1 font-display text-4xl leading-[0.95] sm:text-5xl">
            Descobrir
          </h1>
        </div>
        <LinkMatches total={matches.length} />
      </header>

      {estado.tipo === "desligado" ? (
        <Aviso titulo="Encontre quem gosta dos mesmos filmes">
          <p>
            Veja pessoas ordenadas pela afinidade com os seus favoritos. Se as duas curtirem, dá match e vocês
            descobrem o que assistir juntos.
          </p>
          <p className="mt-3 text-sm">
            Ao entrar, outras pessoas do Descobrir veem seu nome e seus favoritos. Seu e-mail nunca aparece. Você
            pode sair quando quiser no perfil.
          </p>
          <div className="mt-6 flex justify-center">
            <BotaoDescobrir ligado={false} />
          </div>
        </Aviso>
      ) : estado.tipo === "sem-favoritos" ? (
        <Aviso titulo="Favorite alguns filmes primeiro">
          <p>A afinidade é calculada pelos seus favoritos. Sem eles, não há com quem comparar.</p>
          <div className="mt-6 flex justify-center">
            <Link href="/" className={botaoPrimario}>
              Ver o catálogo
            </Link>
          </div>
        </Aviso>
      ) : (
        <Descobrir
          cartao={estado.tipo === "cartao" ? estado.cartao : null}
          restantes={estado.tipo === "cartao" ? estado.restantes : 0}
        >
          <Aviso titulo="Você viu todo mundo">
            <p>Não há mais perfis por enquanto. Quando alguém novo entrar no Descobrir, aparece aqui.</p>
            <div className="mt-6 flex justify-center">
              <LinkMatches total={matches.length} />
            </div>
          </Aviso>
        </Descobrir>
      )}
    </div>
  );
}
