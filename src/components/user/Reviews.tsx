import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";

// Avaliações dos usuários da plataforma (única fonte de notas; marcadas como tal).
export async function Reviews({ kind, id }: { kind: "accommodation" | "attraction"; id: string }) {
  const supabase = await createClient();
  const { data: reviews } = await supabase
    .from("reviews")
    .select("id, user_id, rating, comment, created_at")
    .eq(kind === "accommodation" ? "accommodation_id" : "attraction_id", id)
    .order("created_at", { ascending: false })
    .limit(50);
  const ids = [...new Set((reviews ?? []).map((r) => r.user_id))];
  const { data: authors } = ids.length ? await supabase.from("review_authors").select("id, first_name").in("id", ids) : { data: [] };
  const name = new Map((authors ?? []).map((a) => [a.id, a.first_name]));

  return (
    <section>
      <h2 className="mb-1 text-2xl">Avaliações</h2>
      <p className="mb-4 text-sm text-zinc-500">De usuários do PertoDali (única fonte de notas).</p>
      {!reviews?.length ? (
        <p className="text-sm text-zinc-500">Ainda sem avaliações.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {reviews.map((r) => (
            <li key={r.id} className="text-sm">
              <p><strong>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</strong> · {name.get(r.user_id) ?? "Viajante"} · {formatDateTime(r.created_at)}</p>
              {r.comment && <p className="mt-0.5 whitespace-pre-line">{r.comment}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
