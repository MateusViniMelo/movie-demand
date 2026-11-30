import { Fileira } from "@/components/fileira";
import { recomendacoesDoUsuario } from "@/lib/recomendacoes-db";

function listaNatural(itens: string[]) {
  if (itens.length <= 1) return itens.join("");
  return `${itens.slice(0, -1).join(", ")} e ${itens.at(-1)}`;
}

/** Fileira de recomendações a partir de todos os favoritos de um usuário. */
export async function RecomendacoesDoPerfil({
  usuarioId,
  titulo,
  sujeito,
}: {
  usuarioId: string;
  titulo: string;
  /** Quem favoritou, para a frase de explicação: "você" ou o nome da pessoa. */
  sujeito: string;
}) {
  const { filmes, generos } = await recomendacoesDoUsuario(usuarioId);
  if (filmes.length === 0) return null;

  const verbo = sujeito === "você" ? "você favoritou" : `${sujeito} favoritou`;
  return (
    <div className="mx-auto mt-14 w-full max-w-6xl">
      <Fileira titulo={titulo} filmes={filmes} />
      {generos.length > 0 ? (
        <p className="page-gutter mt-1 text-sm text-stage-muted">
          A partir dos filmes que {verbo}, com mais peso para {listaNatural(generos)}.
        </p>
      ) : null}
    </div>
  );
}
