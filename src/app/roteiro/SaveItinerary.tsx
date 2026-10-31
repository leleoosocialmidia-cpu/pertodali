"use client";

import { ActionForm } from "@/components/user/ActionForm";
import { btn, field } from "@/lib/ui";
import { saveItinerary } from "@/modules/users/actions";

export function SaveItinerary({ query, defaultName }: { query: string; defaultName: string }) {
  return (
    <ActionForm action={saveItinerary} className="flex flex-wrap items-center gap-2">
      {(pending) => (
        <>
          <input type="hidden" name="query" value={query} />
          <input type="hidden" name="back" value={`/roteiro?${query}`} />
          <input name="name" defaultValue={defaultName} maxLength={120} aria-label="Nome do roteiro" className={`${field} w-56`} />
          <button disabled={pending} className={btn}>Salvar roteiro</button>
        </>
      )}
    </ActionForm>
  );
}
