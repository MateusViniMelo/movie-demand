import type { Metadata } from "next";
import { PaginaConta } from "@/components/pagina-conta";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };

export default function PaginaEntrar(props: PageProps<"/entrar">) {
  return <PaginaConta modo="entrar" searchParams={props.searchParams} />;
}
