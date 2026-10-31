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

export const btn = "inline-flex items-center justify-center rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-medium shadow-sm hover:border-zinc-400 hover:shadow disabled:pointer-events-none disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-600";
export const btnPrimary = "inline-flex items-center justify-center rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800 hover:shadow-md disabled:pointer-events-none disabled:opacity-60";
export const field = "rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm placeholder:text-zinc-500 hover:border-zinc-400 focus:border-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-600/15 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-600";
