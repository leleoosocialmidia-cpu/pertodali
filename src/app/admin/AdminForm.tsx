"use client";

import { ActionForm } from "@/components/user/ActionForm";
import { btn, field } from "@/lib/ui";
import type { ActionState } from "@/modules/users/actions";

// Botão de ação do painel com campos ocultos; "reason" pede um motivo antes de confirmar.
export function AdminForm({ action, fields, label, reason }: {
  action: (s: ActionState, f: FormData) => Promise<ActionState>; fields: Record<string, string>; label: string; reason?: boolean;
}) {
  return (
    <ActionForm action={action} className="flex flex-wrap items-center gap-2">
      {(pending) => (
        <>
          {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          {reason && <input name="reason" required minLength={3} maxLength={200} placeholder="Motivo" aria-label="Motivo" className={field} />}
          <button disabled={pending} className={btn}>{label}</button>
        </>
      )}
    </ActionForm>
  );
}
