"use client";

import { useActionState } from "react";
import { createListing, type ListingState } from "@/modules/accommodations/owner-actions";
import { Field } from "@/components/AuthForm";

type Option = { id: string; label: string };

export function ListingForm({ types, amenities }: { types: Option[]; amenities: Option[] }) {
  const [state, action, pending] = useActionState<ListingState, FormData>(createListing, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="Nome do estabelecimento" name="name" required maxLength={120} />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Tipo
        <select name="type_id" required className="rounded-md border border-zinc-300 bg-white px-3 py-2 font-normal dark:border-zinc-700 dark:bg-zinc-900">
          {types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </label>
      <Field label="Endereço (rua e número)" name="address" required maxLength={200} autoComplete="street-address" />
      <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-3">
        <Field label="Cidade" name="city" required maxLength={80} />
        <Field label="UF" name="state" required maxLength={2} placeholder="SP" />
      </div>
      <Field label="Coordenadas (opcional, se o endereço não for encontrado)" name="coords" placeholder="-22.74, -45.59" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Telefone" name="phone" type="tel" maxLength={30} />
        <Field label="Site oficial" name="website" type="url" placeholder="https://" />
      </div>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Descrição
        <textarea name="description" maxLength={2000} rows={4} className="rounded-md border border-zinc-300 bg-white px-3 py-2 font-normal dark:border-zinc-700 dark:bg-zinc-900" />
      </label>
      <Field label="Capacidade máxima de hóspedes" name="max_guests" type="number" min={1} max={500} />
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Comodidades</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {amenities.map((a) => <label key={a.id} className="flex items-center gap-1.5"><input type="checkbox" name="amenities" value={a.id} /> {a.label}</label>)}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Diária a partir de (R$)" name="price" type="number" min={1} step="0.01" />
        <Field label="Condições do preço" name="conditions" maxLength={500} placeholder="Ex.: casal, baixa temporada, café incluso" />
      </div>
      {state.error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{state.error}</p>}
      <button type="submit" disabled={pending} className="rounded-xl bg-amber-700 px-4 py-2.5 font-semibold text-white hover:bg-amber-800 disabled:opacity-60">
        {pending ? "Enviando…" : "Enviar para análise"}
      </button>
    </form>
  );
}
