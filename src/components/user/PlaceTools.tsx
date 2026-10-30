import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PlaceToolsClient } from "./PlaceToolsClient";

// Ferramentas pessoais na página de um lugar; carrega só os dados do usuário logado.
export async function PlaceTools({ kind, id, back }: { kind: "accommodation" | "attraction"; id: string; back: string }) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) {
    return (
      <p className="rounded-lg border border-zinc-200 p-4 text-sm dark:border-zinc-800">
        <Link href={`/entrar?next=${encodeURIComponent(back)}`} className="text-emerald-700 underline dark:text-emerald-400">Entre</Link> para favoritar, montar listas, avaliar
        {kind === "accommodation" && " e criar alertas de preço"}.
      </p>
    );
  }
  const col = kind === "accommodation" ? "accommodation_id" : "attraction_id";
  const [fav, lists, alert, review] = await Promise.all([
    supabase.from("favorites").select("user_id").eq("user_id", userId).eq(col, id).maybeSingle(),
    supabase.from("travel_lists").select("id, name").order("created_at"),
    kind === "accommodation" ? supabase.from("alerts").select("target_price").eq("accommodation_id", id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("reviews").select("rating, comment").eq("user_id", userId).eq(col, id).maybeSingle(),
  ]);
  return (
    <PlaceToolsClient
      kind={kind} id={id} back={back} favorite={!!fav.data} lists={lists.data ?? []}
      alert={alert.data ? { target_price: alert.data.target_price == null ? null : Number(alert.data.target_price) } : null}
      review={review.data}
    />
  );
}
