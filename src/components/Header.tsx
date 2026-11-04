import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/user";
import { ThemeToggle } from "./ThemeToggle";

const navLink = "rounded-xl px-1 py-2 text-xs font-medium text-zinc-700 hover:bg-emerald-50 hover:text-emerald-800 dark:text-zinc-300 dark:hover:bg-white/10 min-[400px]:px-2 min-[400px]:text-sm sm:px-4";

// Fixo no topo com fundo translúcido: a navegação fica à mão sem cobrir o conteúdo.
export function Header() {
  return (
    <header className="sticky top-0 z-50 border-b print:hidden border-zinc-200/60 bg-background/75 backdrop-blur-xl dark:border-zinc-800/60">
      <nav aria-label="Principal" className="mx-auto flex max-w-7xl items-center justify-between gap-1 px-2 py-3 min-[400px]:gap-2 min-[400px]:px-3 sm:gap-3 sm:px-6">
        <Link href="/" className="font-display text-lg font-semibold min-[400px]:text-xl sm:text-2xl tracking-tight text-emerald-700 hover:opacity-80 dark:text-emerald-400">
          PertoDali
        </Link>
        <div className="flex items-center gap-0.5 sm:gap-2">
          <Link href="/explorar" className={navLink}>Explorar</Link>
          <Link href="/assistente" className={`${navLink} hidden sm:block`}>Assistente</Link>
          <Link href="/premium" className={`${navLink} max-[339px]:hidden`}>Premium</Link>
          <ThemeToggle />
          <span className="mx-1 hidden h-6 w-px bg-zinc-200 dark:bg-zinc-800 sm:block" aria-hidden="true" />
          <Suspense fallback={<span className="h-10 w-20 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" />}>
            <UserMenu />
          </Suspense>
        </div>
      </nav>
    </header>
  );
}

async function UserMenu() {
  const user = await getCurrentUser();
  return user ? (
    <>
      {user.role === "admin" && <Link href="/admin" className={`${navLink} hidden sm:block`}>Admin</Link>}
      <Link href="/conta" className="max-w-16 truncate rounded-xl border border-zinc-200 bg-white px-2 py-2 text-xs font-medium shadow-sm hover:border-zinc-300 hover:shadow dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 min-[400px]:max-w-24 min-[400px]:text-sm sm:max-w-36 sm:px-4">
        {user.displayName ?? "Minha conta"}
      </Link>
    </>
  ) : (
    <Link href="/entrar" className="rounded-xl bg-amber-700 px-2 py-2 text-xs font-semibold min-[400px]:px-3 min-[400px]:text-sm sm:px-4 text-white shadow-sm hover:bg-amber-800 hover:shadow-md">
      Entrar
    </Link>
  );
}
