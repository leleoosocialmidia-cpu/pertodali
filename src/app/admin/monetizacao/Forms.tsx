"use client";

import { ActionForm } from "@/components/user/ActionForm";
import { btn, field } from "@/lib/ui";
import { createSponsorship, setLinkTemplate } from "@/modules/admin/actions";

export function TemplateForm({ id, template }: { id: string; template: string | null }) {
  return (
    <ActionForm action={setLinkTemplate}>
      {(pending) => (
        <>
          <input type="hidden" name="id" value={id} />
          <input name="template" defaultValue={template ?? ""} maxLength={500} placeholder="https://… use {busca}, {nome} ou {cidade}"
            aria-label="Modelo de link" className={`${field} min-w-0 flex-1`} />
          <button disabled={pending} className={btn}>Salvar modelo</button>
        </>
      )}
    </ActionForm>
  );
}

export function SponsorshipForm() {
  return (
    <ActionForm action={createSponsorship}>
      {(pending) => (
        <>
          <select name="kind" aria-label="Tipo" className={field}>
            <option value="hospedagem">Hospedagem</option>
            <option value="atracao">Atração</option>
          </select>
          <input name="slug" required placeholder="Endereço da página (ex.: /hospedagem/pousada-x)" aria-label="Endereço da página" className={`${field} min-w-0 flex-1`} />
          <label className="flex items-center gap-1 text-sm">Dias <input name="days" type="number" min={1} max={365} defaultValue={30} className={`${field} w-20`} /></label>
          <label className="flex items-center gap-1 text-sm">Valor (R$) <input name="amount" type="number" min={0} step="0.01" defaultValue={0} className={`${field} w-28`} /></label>
          <input name="notes" maxLength={500} placeholder="Anotação interna" aria-label="Anotação interna" className={field} />
          <button disabled={pending} className={btn}>Criar destaque</button>
        </>
      )}
    </ActionForm>
  );
}
