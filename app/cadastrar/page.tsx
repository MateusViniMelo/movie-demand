import type { Metadata } from "next";
import { PaginaConta } from "@/components/pagina-conta";

export const metadata: Metadata = { title: "Criar conta", robots: { index: false } };

export default function PaginaCadastrar(props: PageProps<"/cadastrar">) {
  return <PaginaConta modo="cadastrar" searchParams={props.searchParams} />;
}
