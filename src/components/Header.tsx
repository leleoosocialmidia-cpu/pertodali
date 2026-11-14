import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/user";
import { ThemeToggle } from "./ThemeToggle";

// Abaixo de 460 px o texto fica em xs para caber em 320 px sem rolagem lateral; a altura de toque é 44 px em qualquer largura.
const navBase = "min-h-11 items-center rounded-xl px-0.5 text-xs font-medium text-zinc-700 hover:bg-emerald-50 hover:text-emerald-800 dark:text-zinc-300 dark:hover:bg-white/10 min-[460px]:px-2 min-[460px]:text-sm sm:px-4";
// "hidden" perde para "inline-flex" na ordem do CSS do Tailwind: links escondidos no celular usam navBase.
const navLink = `inline-flex ${navBase}`;

// Fixo no topo com fundo translúcido: a navegação fica à mão sem cobrir o conteúdo.
export function Header() {
  return (
    // header-rola: sombra fina ao rolar a página (CSS puro, globals.css).
    <header className="header-rola sticky top-0 z-50 border-b print:hidden border-zinc-200/60 bg-background/75 backdrop-blur-xl dark:border-zinc-800/60">
      <nav aria-label="Principal" className="mx-auto flex max-w-7xl items-center justify-between gap-0.5 px-2 py-3 min-[460px]:gap-2 min-[460px]:px-3 sm:gap-3 sm:px-6">
        {/* Abaixo de 460 px (antes do símbolo, 400 px já estourava com login): símbolo de 18 px e nome em 16 px, para o símbolo caber em 360 px com "Premium" e o nome da conta. */}
        <Link href="/" aria-label="PertoDali, página inicial" className="inline-flex min-h-11 shrink-0 items-center gap-1 font-display text-base font-semibold tracking-tight text-emerald-700 hover:opacity-80 dark:text-emerald-400 min-[460px]:gap-1.5 min-[460px]:text-xl sm:text-2xl">
          <LogoMark className="h-[18px] w-[18px] min-[460px]:h-6 min-[460px]:w-6 sm:h-7 sm:w-7" />
          PertoDali
        </Link>
        <div className="flex items-center gap-0.5 sm:gap-2">
          <Link href="/explorar" className={navLink}>Explorar</Link>
          <Link href="/assistente" className={`${navBase} hidden sm:inline-flex`}>Assistente</Link>
          <Link href="/premium" className={`${navLink} max-[359px]:hidden`}>Premium</Link>
          <ThemeToggle />
          <span className="mx-1 hidden h-6 w-px bg-zinc-200 dark:bg-zinc-800 sm:block" aria-hidden="true" />
          <Suspense fallback={<span className="h-11 w-16 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" />}>
            <UserMenu />
          </Suspense>
        </div>
      </nav>
    </header>
  );
}

// Símbolo: marcador de mapa (cor do texto) com a pousada em âmbar dentro do raio branco. Mesmo desenho de public/logo-mark.svg.
function LogoMark({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className={className}>
      <path fill="currentColor" d="M16 30.5C16 30.5 4.5 19.8 4.5 12.5a11.5 11.5 0 0 1 23 0c0 7.3-11.5 18-11.5 18Z" />
      <circle cx="16" cy="12.5" r="7.5" fill="#fff" />
      <path fill="#b45309" d="M11.5 13.2 16 8.6l4.5 4.6v4.3h-9Z" />
    </svg>
  );
}

async function UserMenu() {
  const user = await getCurrentUser();
  return user ? (
    <>
      {user.role === "admin" && <Link href="/admin" className={`${navBase} hidden sm:inline-flex`}>Admin</Link>}
      <Link href="/conta" className="inline-flex min-h-11 max-w-[5.5rem] items-center rounded-xl border border-zinc-200 bg-white px-1.5 text-xs font-medium shadow-sm hover:border-zinc-300 hover:shadow dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 min-[460px]:max-w-24 min-[460px]:px-2 min-[460px]:text-sm sm:max-w-36 sm:px-4">
        <span className="truncate">{user.displayName ?? "Minha conta"}</span>
      </Link>
    </>
  ) : (
    <Link href="/entrar" className="inline-flex min-h-11 items-center rounded-xl bg-amber-700 px-2 text-xs font-semibold text-white shadow-sm hover:bg-amber-800 hover:shadow-md min-[460px]:px-3 min-[460px]:text-sm sm:px-4">
      Entrar
    </Link>
  );
}
