"use client";

import { useActionState, type ReactNode } from "react";
import type { ActionState } from "@/modules/users/actions";

// Formulário pequeno com retorno de mensagem; usado pelas ações do usuário.
export function ActionForm({
  action, children, className = "flex flex-wrap items-end gap-2",
}: { action: (s: ActionState, f: FormData) => Promise<ActionState>; children: (pending: boolean) => ReactNode; className?: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className={className}>
      {children(pending)}
      {state.error && <p role="alert" className="w-full text-sm text-red-700 dark:text-red-300">{state.error}</p>}
      {state.message && <p role="status" className="w-full text-sm text-emerald-700 dark:text-emerald-400">{state.message}</p>}
    </form>
  );
}
