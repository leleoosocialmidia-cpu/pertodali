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

export const btn = "rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800";
export const field = "rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900";
