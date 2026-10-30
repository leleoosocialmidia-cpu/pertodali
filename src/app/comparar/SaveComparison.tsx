"use client";

import { ActionForm, btn, field } from "@/components/user/ActionForm";
import { saveComparison } from "@/modules/users/actions";

export function SaveComparison({ ids }: { ids: string[] }) {
  return (
    <ActionForm action={saveComparison}>
      {(pending) => (
        <>
          {ids.map((id) => <input key={id} type="hidden" name="ids" value={id} />)}
          <input type="hidden" name="back" value={`/comparar?${ids.map((i) => `ids=${i}`).join("&")}`} />
          <input name="name" required maxLength={120} placeholder="Nome da comparação" aria-label="Nome da comparação" className={field} />
          <button disabled={pending} className={btn}>Salvar comparação</button>
        </>
      )}
    </ActionForm>
  );
}
