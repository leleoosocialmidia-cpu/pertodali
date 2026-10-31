import Link from "next/link";
import { Suspense } from "react";
import { z } from "zod";
import { formatDateTime } from "@/lib/format";
import { requireAdmin } from "@/modules/admin/guard";
import { setPremium, setRole } from "@/modules/admin/actions";
import { AdminForm } from "../AdminForm";

export const metadata = { title: "Usuários" };

const PER_PAGE = 50;

export default function Page({ searchParams }: PageProps<"/admin/usuarios">) {
  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Usuários</h1>
      <Suspense fallback={<p className="text-zinc-500">Carregando…</p>}><Users searchParams={searchParams} /></Suspense>
    </main>
  );
}

async function Users({ searchParams }: Pick<PageProps<"/admin/usuarios">, "searchParams">) {
  const { db, adminId } = await requireAdmin();
  const page = z.coerce.number().int().min(1).catch(1).parse((await searchParams).pagina);
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: PER_PAGE });
  if (error) return <p role="alert">Não foi possível listar os usuários.</p>;
  const ids = data.users.map((u) => u.id);
  const { data: profiles } = ids.length ? await db.from("profiles").select("id, display_name, role, premium_until").in("id", ids) : { data: [] };
  const profile = new Map((profiles ?? []).map((p) => [p.id, p]));

  return (
    <>
      <ul className="flex flex-col gap-2 text-sm">
        {data.users.map((u) => {
          const p = profile.get(u.id);
          const isAdmin = p?.role === "admin";
          const premium = !!p?.premium_until && new Date(p.premium_until) > new Date();
          return (
            <li key={u.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-200 p-2 dark:border-zinc-800">
              <span className="font-medium">{p?.display_name ?? "sem nome"}</span>
              <span>{u.email}</span>
              <span className="text-zinc-500">· desde {formatDateTime(u.created_at)}{u.last_sign_in_at && ` · último acesso ${formatDateTime(u.last_sign_in_at)}`}{!u.email_confirmed_at && " · e-mail não confirmado"}</span>
              {isAdmin && <span className="rounded bg-emerald-700 px-1.5 text-xs text-white">admin</span>}
              {premium && <span className="rounded bg-amber-700 px-1.5 text-xs text-white">Premium até {formatDateTime(p!.premium_until!)}</span>}
              {!isAdmin && <AdminForm action={setPremium} fields={{ id: u.id, days: premium ? "0" : "30" }} label={premium ? "Encerrar Premium" : "Liberar Premium (30 dias)"} />}
              {u.id !== adminId && (
                <AdminForm action={setRole} fields={{ id: u.id, role: isAdmin ? "user" : "admin" }} label={isAdmin ? "Remover admin" : "Tornar admin"} />
              )}
            </li>
          );
        })}
      </ul>
      <nav aria-label="Páginas" className="flex gap-3 text-sm">
        {page > 1 && <Link href={`/admin/usuarios?pagina=${page - 1}`} className="underline">Anterior</Link>}
        {data.users.length === PER_PAGE && <Link href={`/admin/usuarios?pagina=${page + 1}`} className="underline">Próxima</Link>}
      </nav>
    </>
  );
}
