import { Suspense } from "react";
import { redirect } from "next/navigation";
import { caminhoDaBuscaPorGenero, idsDeGenero } from "@/lib/busca.mjs";
import { textoDe } from "@/lib/consulta.mjs";

export default function PaginaGeneroPorId(props: PageProps<"/genero/[id]">) {
  return (
    <Suspense fallback={null}>
      <Redirecionar params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Redirecionar({
  params,
  searchParams,
}: {
  params: PageProps<"/genero/[id]">["params"];
  searchParams: PageProps<"/genero/[id]">["searchParams"];
}) {
  const { id } = await params;
  const consulta = await searchParams;
  const ids = idsDeGenero({ generoId: id });
  const pagina = Number(textoDe(consulta.pagina) || "1");
  redirect(caminhoDaBuscaPorGenero(ids, Number.isInteger(pagina) && pagina > 0 ? pagina : 1));
  return null;
}
