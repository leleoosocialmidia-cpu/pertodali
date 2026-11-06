"use client";

import { ActionForm } from "@/components/user/ActionForm";
import { btnPrimary, field } from "@/lib/ui";
import { deleteAccount, updateProfile } from "@/modules/users/actions";
import { RADIUS_OPTIONS_KM } from "@/modules/geo/coords";

type Option = { id: string; label: string };

export function ProfileForm(p: { name: string; raio: number; tipos: string[]; comodidades: string[]; types: Option[]; amenities: Option[] }) {
  return (
    <ActionForm action={updateProfile} className="flex flex-col gap-3 text-sm">
      {(pending) => (
        <>
          <label className="flex flex-col gap-1">Nome
            <input name="display_name" defaultValue={p.name} maxLength={80} required className={`${field} max-w-sm`} />
          </label>
          <label className="flex flex-col gap-1">Raio padrão das buscas
            <select name="raio" defaultValue={p.raio} className={`${field} w-32`}>
              {RADIUS_OPTIONS_KM.map((r) => <option key={r} value={r}>{r} km</option>)}
            </select>
          </label>
          <fieldset>
            <legend className="mb-1">Tipos de hospedagem preferidos</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {p.types.map((t) => <label key={t.id} className="flex items-center gap-1.5"><input type="checkbox" name="tipos" value={t.id} defaultChecked={p.tipos.includes(t.id)} /> {t.label}</label>)}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-1">Comodidades importantes</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {p.amenities.map((a) => <label key={a.id} className="flex items-center gap-1.5"><input type="checkbox" name="comodidades" value={a.id} defaultChecked={p.comodidades.includes(a.id)} /> {a.label}</label>)}
            </div>
          </fieldset>
          <button disabled={pending} className={`${btnPrimary} self-start`}>Salvar</button>
        </>
      )}
    </ActionForm>
  );
}

export function DeleteAccountForm() {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer py-3 text-red-700 dark:text-red-400">Excluir minha conta</summary>
      <ActionForm action={deleteAccount} className="mt-2 flex flex-col gap-2">
        {(pending) => (
          <>
            <p>Apaga definitivamente perfil, favoritos, listas, roteiros, alertas, histórico e avaliações. Estabelecimentos cadastrados ficam sem dono e passam por moderação.</p>
            <label className="flex flex-col gap-1">Digite EXCLUIR para confirmar
              <input name="confirm" autoComplete="off" className={`${field} w-40`} />
            </label>
            <button disabled={pending} className="inline-flex min-h-11 items-center self-start rounded-xl bg-red-700 px-4 font-semibold text-white hover:bg-red-800 disabled:opacity-60">Excluir conta</button>
          </>
        )}
      </ActionForm>
    </details>
  );
}
