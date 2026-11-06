import type { Metadata } from "next";
import Link from "next/link";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import { Header } from "@/components/Header";
import "./globals.css";

// Texto: Plus Jakarta Sans (legível em dados pequenos). Títulos: Fraunces (serifa orgânica, ar de guia de viagem).
const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin", "latin-ext"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin", "latin-ext"], axes: ["opsz", "SOFT"] });

export const metadata: Metadata = {
  // Endereço público usado para montar o link absoluto da imagem de compartilhamento (opengraph-image.png).
  metadataBase: new URL("https://pertodali.vercel.app"),
  twitter: { card: "summary_large_image" },
  title: { default: "PertoDali — hospedagens e passeios perto de você", template: "%s · PertoDali" },
  description: "Encontre onde ficar e o que visitar no Brasil, com a fonte de cada informação.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${jakarta.variable} ${fraunces.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Aplica o tema escolhido antes da primeira pintura (sem piscar claro → escuro). */}
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('tema')==='escuro')document.documentElement.classList.add('dark')}catch(e){}" }} />
      </head>
      <body className="flex min-h-full flex-col">
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-lg">
          Pular para o conteúdo
        </a>
        <Header />
        <div id="conteudo" className="flex flex-1 flex-col">{children}</div>
        <footer className="mt-16 print:hidden bg-emerald-950 text-emerald-100/80">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-10 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p>
              <span className="font-display text-base font-semibold text-white">PertoDali</span>
              <span className="ml-2">versão de testes</span>
            </p>
            <nav aria-label="Rodapé" className="flex flex-wrap gap-x-5 gap-y-2">
              <Link href="/assistente" className="hover:text-white hover:underline">Assistente de viagem</Link>
              <Link href="/para-estabelecimentos" className="hover:text-white hover:underline">Para estabelecimentos</Link>
              <Link href="/privacidade" className="hover:text-white hover:underline">Privacidade</Link>
              <a href="https://www.openstreetmap.org/copyright" className="hover:text-white hover:underline">Mapa © colaboradores do OpenStreetMap</a>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
