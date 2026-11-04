import Link from "next/link";
import { card } from "@/lib/ui";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/user";
import { signOut } from "@/lib/auth/actions";
import { DEFAULT_RADIUS_KM } from "@/modules/geo/coords";
import { ProfileForm, DeleteAccountForm } from "./ProfileForms";

export const metadata = { title: "Minha conta" };

const MODERATION: Record<string, string> = { pendente: "em análise", publicado: "publicado", rejeitado: "não aprovado" };

export default function Page() {
  return (
    <main className="flex flex-col gap-8">
      <h1 className="text-2xl font-semibold">Minha conta</h1>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}>
        <Account />
      </Suspense>
    </main>
  );
}

async function Account() {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/conta");
  const supabase = await createClient();
  const [{ data: profile }, { data: listings }, { data: claims }, types, amenities] = await Promise.all([
    supabase.from("profiles").select("display_name, preferences").eq("id", user.id).single(),
    supabase.from("accommodations").select("slug, name, moderation").eq("owner_id", user.id).order("created_at"),
    supabase.from("listing_claims").select("id, status, review_note, accommodations(slug, name)").eq("user_id", user.id).neq("status", "aprovado").order("created_at", { ascending: false }).limit(20),
    supabase.from("accommodation_types").select("id, label").order("label"),
    supabase.from("amenities").select("id, label").order("label"),
  ]);
  const prefs = (profile?.preferences ?? {}) as { raio?: number; tipos?: string[]; comodidades?: string[] };

  return (
    <>
      <section className={`${card} flex flex-col gap-4`}>
        <h2 className="text-2xl">Perfil e preferências</h2>
        <p className="text-sm text-zinc-500">E-mail: {user.email}</p>
        <ProfileForm
          name={profile?.display_name ?? ""} raio={prefs.raio ?? DEFAULT_RADIUS_KM} tipos={prefs.tipos ?? []} comodidades={prefs.comodidades ?? []}
          types={types.data ?? []} amenities={amenities.data ?? []}
        />
      </section>

      <section className={card}>
        <h2 className="mb-3 text-2xl">Meus estabelecimentos</h2>
        {listings?.length ? (
          <ul className="flex flex-col gap-1 text-sm">
            {listings.map((l) => (
              <li key={l.slug}>
                <Link href={`/hospedagem/${l.slug}`} className="underline">{l.name}</Link>{" "}
                <span className="text-zinc-500">· {MODERATION[l.moderation]}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-zinc-500">Nenhum cadastrado.</p>
        )}
        {!!claims?.length && (
          <>
            <h3 className="mt-4 mb-1 text-sm font-semibold">Pedidos de reivindicação</h3>
            <ul className="flex flex-col gap-1 text-sm">
              {claims.map((c) => {
                const place = c.accommodations as unknown as { slug: string; name: string };
                return (
                  <li key={c.id}>
                    <Link href={`/reivindicar/${place.slug}`} className="underline">{place.name}</Link>{" "}
                    <span className="text-zinc-500">· {c.status === "pendente" ? "em análise" : `não aprovado${c.review_note ? `: ${c.review_note}` : ""}`}</span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <Link href="/anunciar" className="mt-2 inline-block text-sm text-emerald-700 underline dark:text-emerald-400">Cadastrar estabelecimento</Link>
      </section>

      <section className={`${card} flex flex-col gap-4`}>
        <h2 className="text-2xl">Privacidade (LGPD)</h2>
        <a href="/conta/exportar" className="text-sm text-emerald-700 underline dark:text-emerald-400">Baixar todos os meus dados (JSON)</a>
        <DeleteAccountForm />
      </section>

      <form action={signOut}>
        <button type="submit" className="rounded-md border border-zinc-300 px-4 py-2 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">Sair</button>
      </form>
    </>
  );
}
