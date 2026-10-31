"use client";

import { useState } from "react";
import { ActionForm } from "./ActionForm";
import { btn, field } from "@/lib/ui";
import { addToList, saveReview, setAlert, toggleFavorite } from "@/modules/users/actions";

type Props = {
  kind: "accommodation" | "attraction";
  id: string;
  back: string;
  favorite: boolean;
  lists: { id: string; name: string }[];
  alert: { target_price: number | null } | null;
  review: { rating: number; comment: string | null } | null;
};

const hidden = (p: Props) => (
  <>
    <input type="hidden" name="kind" value={p.kind} />
    <input type="hidden" name="id" value={p.id} />
    <input type="hidden" name="back" value={p.back} />
  </>
);

export function PlaceToolsClient(p: Props) {
  const [newList, setNewList] = useState(p.lists.length === 0);
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <ActionForm action={toggleFavorite}>
        {(pending) => (
          <>
            {hidden(p)}
            <button disabled={pending} className={btn} aria-pressed={p.favorite}>{p.favorite ? "★ Nos favoritos" : "☆ Favoritar"}</button>
          </>
        )}
      </ActionForm>

      <ActionForm action={addToList}>
        {(pending) => (
          <>
            {hidden(p)}
            <label className="flex flex-col gap-1 text-sm">Adicionar a uma lista
              <select name="list_id" className={field} defaultValue={p.lists[0]?.id ?? "nova"} onChange={(e) => setNewList(e.target.value === "nova")}>
                {p.lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                <option value="nova">+ Nova lista</option>
              </select>
            </label>
            {newList && <input name="new_list" placeholder="Nome da lista" maxLength={80} aria-label="Nome da nova lista" className={field} />}
            <button disabled={pending} className={btn}>Adicionar</button>
          </>
        )}
      </ActionForm>

      {p.kind === "accommodation" && (
        <ActionForm action={setAlert}>
          {(pending) => (
            <>
              {hidden(p)}
              <label className="flex flex-col gap-1 text-sm">Alerta de preço — diária até (R$, opcional)
                <input type="number" name="target" min={1} step="0.01" defaultValue={p.alert?.target_price ?? ""} className={`${field} w-40`} />
              </label>
              <button disabled={pending} className={btn}>{p.alert ? "Atualizar alerta" : "Criar alerta"}</button>
              <p className="w-full text-xs text-zinc-500">
                Avisamos no site quando uma fonte autorizada registrar um preço novo. Não há monitoramento contínuo: depende das próximas consultas às fontes.
              </p>
            </>
          )}
        </ActionForm>
      )}

      <ActionForm action={saveReview} className="flex flex-col gap-2">
        {(pending) => (
          <>
            {hidden(p)}
            <fieldset className="flex items-center gap-2 text-sm">
              <legend className="mb-1 font-medium">{p.review ? "Sua avaliação" : "Avaliar"}</legend>
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="flex items-center gap-1">
                  <input type="radio" name="rating" value={n} defaultChecked={p.review?.rating === n} required /> {n}★
                </label>
              ))}
            </fieldset>
            <textarea name="comment" maxLength={1000} rows={2} defaultValue={p.review?.comment ?? ""} placeholder="Comentário (opcional). Conte sua experiência; não inclua dados pessoais." className={field} />
            <button disabled={pending} className={`${btn} self-start`}>{p.review ? "Atualizar avaliação" : "Publicar avaliação"}</button>
          </>
        )}
      </ActionForm>
    </div>
  );
}
