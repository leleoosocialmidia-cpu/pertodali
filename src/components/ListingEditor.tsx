"use client";

import { ActionForm } from "@/components/user/ActionForm";
import { Field } from "@/components/AuthForm";
import { btn, field } from "@/lib/ui";
import { updateListing } from "@/modules/accommodations/owner-actions";

type Values = { id: string; phone: string | null; website: string | null; description: string | null; max_guests: number | null; price: number | null; conditions: string | null };

// Informações que o responsável mantém: a atualização automática não sobrescreve depois que o lugar tem dono.
export function ListingEditor({ place, amenities, selected }: { place: Values; amenities: { id: string; label: string }[]; selected: string[] }) {
  return (
    <details className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <summary className="cursor-pointer text-lg font-semibold">Editar informações</summary>
      <ActionForm action={updateListing} className="mt-3 flex flex-col gap-4">
        {(pending) => (
          <>
            <input type="hidden" name="accommodation_id" value={place.id} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Telefone" name="phone" type="tel" maxLength={30} defaultValue={place.phone ?? ""} />
              <Field label="Site oficial" name="website" type="url" placeholder="https://" defaultValue={place.website ?? ""} />
            </div>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Descrição
              <textarea name="description" maxLength={2000} rows={4} defaultValue={place.description ?? ""} className={`${field} font-normal`} />
            </label>
            <Field label="Capacidade máxima de hóspedes" name="max_guests" type="number" min={1} max={500} defaultValue={place.max_guests ?? ""} />
            <fieldset>
              <legend className="mb-1 text-sm font-medium">Comodidades</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {amenities.map((a) => <label key={a.id} className="flex items-center gap-1.5"><input type="checkbox" name="amenities" value={a.id} defaultChecked={selected.includes(a.id)} /> {a.label}</label>)}
              </div>
            </fieldset>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Diária a partir de (R$)" name="price" type="number" min={1} step="0.01" defaultValue={place.price ?? ""} />
              <Field label="Condições do preço" name="conditions" maxLength={500} placeholder="Ex.: casal, baixa temporada, café incluso" defaultValue={place.conditions ?? ""} />
            </div>
            <button disabled={pending} className={`${btn} self-start`}>{pending ? "Salvando…" : "Salvar informações"}</button>
          </>
        )}
      </ActionForm>
    </details>
  );
}
