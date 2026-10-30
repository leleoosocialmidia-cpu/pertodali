import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

const LINKS = [
  ["/conta", "Perfil"],
  ["/conta/favoritos", "Favoritos"],
  ["/conta/listas", "Listas"],
  ["/conta/roteiros", "Roteiros"],
  ["/conta/comparacoes", "Comparações"],
  ["/conta/alertas", "Alertas"],
  ["/conta/historico", "Histórico"],
] as const;

export default function Layout({ children }: LayoutProps<"/conta">) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8">
      <nav aria-label="Minha conta" className="flex flex-wrap gap-1 border-b border-zinc-200 pb-2 text-sm dark:border-zinc-800">
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href} className="rounded-md px-3 py-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            {label}
            {href === "/conta/alertas" && <Suspense fallback={null}><Unread /></Suspense>}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}

async function Unread() {
  const supabase = await createClient();
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  return count ? <span className="ml-1 rounded-full bg-emerald-700 px-1.5 text-xs text-white">{count}</span> : null;
}
