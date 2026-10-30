import type { Metadata } from "next";
import Link from "next/link";
import { Geist } from "next/font/google";
import { Header } from "@/components/Header";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "PertoDali — hospedagens e passeios perto de você", template: "%s · PertoDali" },
  description: "Encontre onde ficar e o que visitar no Brasil, com a fonte de cada informação.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:rounded focus:bg-white focus:p-2">
          Pular para o conteúdo
        </a>
        <Header />
        <div id="conteudo" className="flex flex-1 flex-col">{children}</div>
        <footer className="border-t border-zinc-200 px-4 py-6 text-center text-xs text-zinc-500 dark:border-zinc-800">
          PertoDali · versão de testes ·{" "}
          <Link href="/privacidade" className="underline">Privacidade</Link> · Dados de mapa ©{" "}
          <a href="https://www.openstreetmap.org/copyright" className="underline">colaboradores do OpenStreetMap</a>
        </footer>
      </body>
    </html>
  );
}
