"use client";

import { Field } from "@/components/AuthForm";
import { ActionForm } from "@/components/user/ActionForm";
import { btnPrimary, field } from "@/lib/ui";
import { requestClaim } from "@/modules/accommodations/claim-actions";

export function ClaimForm({ accommodationId }: { accommodationId: string }) {
  return (
    <ActionForm action={requestClaim} className="flex flex-col gap-4">
      {(pending) => (
        <>
          <input type="hidden" name="accommodation_id" value={accommodationId} />
          <label className="flex flex-col gap-1 text-sm font-medium">
            Seu vínculo com o lugar
            <select name="relation" required className={`${field} font-normal`}>
              <option value="proprietario">Proprietário</option>
              <option value="gerente">Gerente</option>
              <option value="funcionario">Funcionário autorizado</option>
            </select>
          </label>
          <Field label="Telefone para contato (com DDD)" name="contact_phone" type="tel" required minLength={8} maxLength={30} autoComplete="tel" />
          <label className="flex flex-col gap-1 text-sm font-medium">
            Como podemos confirmar?
            <textarea name="evidence" required minLength={10} maxLength={1000} rows={4} placeholder="Ex.: atendo no telefone divulgado do lugar; meu nome está no site oficial; podem me chamar no Instagram da pousada." className={`${field} font-normal`} />
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="declaro" required className="mt-1" />
            Declaro que as informações são verdadeiras e que represento este estabelecimento.
          </label>
          <button disabled={pending} className={`${btnPrimary} self-start`}>{pending ? "Enviando…" : "Enviar pedido"}</button>
        </>
      )}
    </ActionForm>
  );
}
