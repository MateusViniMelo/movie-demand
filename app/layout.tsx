import type { Metadata, Viewport } from "next";
import { Archivo, Hanken_Grotesk, IBM_Plex_Mono } from "next/font/google";
import Script from "next/script";
import { Rodape } from "@/components/rodape";
import { idiomaDoDocumento, metadadosDaHome, origemDoSite, templateDeTitulo } from "@/lib/seo.mjs";
import "./globals.css";

const origem = origemDoSite(process.env);
const home = metadadosDaHome(origem);

const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap",
});

const hanken = Hanken_Grotesk({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-hanken",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(origem),
  title: {
    default: home.title,
    template: templateDeTitulo,
  },
  description: home.description,
  openGraph: {
    type: home.openGraph.type as "website",
    locale: home.openGraph.locale,
    siteName: home.openGraph.siteName,
    title: home.openGraph.title,
    description: home.openGraph.description,
    url: home.openGraph.url,
  },
  twitter: {
    card: home.twitter.card as "summary",
    title: home.twitter.title,
    description: home.twitter.description,
  },
};

export const viewport: Viewport = {
  themeColor: "#0f1e22",
};

const scriptTema = `(function(){try{var escuro=localStorage.getItem("tema")!=="claro";document.documentElement.classList.toggle("dark",escuro);var meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute("content",escuro?"#0f1e22":"#e7ecea")}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang={idiomaDoDocumento}
      className={`${archivo.variable} ${hanken.variable} ${ibmPlexMono.variable} dark h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://image.tmdb.org" />
      </head>
      <body
        className="min-h-full flex flex-col bg-stage text-stage-ink"
        suppressHydrationWarning
      >
        <a
          href="#conteudo"
          className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-[max(0.75rem,env(safe-area-inset-top))] focus-visible:left-[max(1rem,env(safe-area-inset-left))] focus-visible:z-50 focus-visible:inline-flex focus-visible:h-11 focus-visible:cursor-pointer focus-visible:touch-manipulation focus-visible:items-center focus-visible:rounded-full focus-visible:bg-stage-elev focus-visible:px-4 focus-visible:text-sm focus-visible:font-medium focus-visible:text-stage-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Ir para o conteúdo
        </a>
        <Script id="tema" strategy="beforeInteractive">
          {scriptTema}
        </Script>
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        <Rodape />
      </body>
    </html>
  );
}
