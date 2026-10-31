import { SubNav } from "@/components/SubNav";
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
      <SubNav label="Minha conta" links={LINKS} badges={{ "/conta/alertas": <Suspense fallback={null}><Unread /></Suspense> }} />
      {children}
    </div>
  );
}

async function Unread() {
  const supabase = await createClient();
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  return count ? <span className="ml-1 rounded-full bg-amber-700 px-1.5 text-xs text-white">{count}</span> : null;
}
