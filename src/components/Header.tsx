import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/user";

export function Header() {
  return (
    <header className="border-b border-zinc-200 dark:border-zinc-800">
      <nav aria-label="Principal" className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="text-xl font-bold tracking-tight text-emerald-700 dark:text-emerald-400">
          PertoDali
        </Link>
        <div className="flex items-center gap-2">
          <Link href="/explorar" className="rounded-md px-3 py-2 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800">
            Explorar
          </Link>
          <Link href="/assistente" className="rounded-md px-3 py-2 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800">
            Assistente
          </Link>
          <Suspense fallback={<span className="h-9 w-16" />}>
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
    {user.role === "admin" && (
      <Link href="/admin" className="rounded-md px-3 py-2 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800">Admin</Link>
    )}
    <Link href="/conta" className="rounded-md px-3 py-2 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800">
      {user.displayName ?? "Minha conta"}
    </Link>
    </>
  ) : (
    <Link href="/entrar" className="rounded-md bg-emerald-700 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-800">
      Entrar
    </Link>
  );
}
