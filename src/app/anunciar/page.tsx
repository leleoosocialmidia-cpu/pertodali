import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { ListingForm } from "./ListingForm";

export const metadata = { title: "Cadastrar estabelecimento" };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10">
      <h1 className="text-2xl font-semibold">Cadastrar meu estabelecimento</h1>
      <p className="mt-2 mb-6 text-sm text-zinc-600 dark:text-zinc-400">
        Gratuito. O cadastro passa por análise antes de aparecer nas buscas. Os preços informados aparecem como
        &quot;informados pelo estabelecimento&quot;. Não envie fotos ou textos de terceiros.
      </p>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}>
        <Form />
      </Suspense>
    </main>
  );
}

async function Form() {
  const supabase = await createClient();
  const [types, amenities] = await Promise.all([
    supabase.from("accommodation_types").select("id, label").order("label"),
    supabase.from("amenities").select("id, label").order("label"),
  ]);
  return <ListingForm types={types.data ?? []} amenities={amenities.data ?? []} />;
}
