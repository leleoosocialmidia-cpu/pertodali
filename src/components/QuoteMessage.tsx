"use client";

import { useState } from "react";
import { btn, btnPrimary, field } from "@/lib/ui";
import { SwapIcon } from "./SwapIcon";
import { MAX_GUESTS, quoteMessage, whatsappUrl } from "@/modules/accommodations/quote";

// Datas e hóspedes ficam só neste navegador: nada é gravado nem enviado ao PertoDali.
export function QuoteMessage({ name, phone }: { name: string; phone: string | null }) {
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  // Texto do campo, não número: campo apagado fica "" (um NaN no value gera aviso do React).
  const [guests, setGuests] = useState("2");
  const [copied, setCopied] = useState(false);

  const text = quoteMessage({ name, checkIn, checkOut, guests: Number(guests) });
  const wa = text && phone ? whatsappUrl(phone, text) : null;

  async function copy() {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <details className="rounded-2xl border border-zinc-200/80 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      {/* py-3 com -my-3: alvo de 44 px sem mudar o espaçamento; display padrão mantém o triângulo. */}
      <summary className="-my-3 cursor-pointer py-3 text-sm font-semibold">Pedir cotação ao estabelecimento</summary>
      <div className="mt-3 flex flex-col gap-3 text-sm">
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 font-medium">Entrada<input type="date" value={checkIn} onChange={(e) => { setCheckIn(e.target.value); setCopied(false); }} className={field} /></label>
          <label className="flex flex-col gap-1 font-medium">Saída<input type="date" value={checkOut} min={checkIn || undefined} onChange={(e) => { setCheckOut(e.target.value); setCopied(false); }} className={field} /></label>
        </div>
        <label className="flex flex-col gap-1 font-medium">Hóspedes<input type="number" min={1} max={MAX_GUESTS} value={guests} onChange={(e) => { setGuests(e.target.value); setCopied(false); }} className={field} /></label>
        {text ? (
          <>
            <p className="whitespace-pre-line rounded-xl bg-zinc-50 p-3 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">{text}</p>
            <button type="button" onClick={copy} className={btn}><SwapIcon icon="copiar" done={copied} />{copied ? "Mensagem copiada" : "Copiar mensagem"}</button>
            {wa && (
              <>
                <a href={wa} rel="noopener nofollow" target="_blank" className={btnPrimary}>Abrir no WhatsApp</a>
                <p className="text-xs text-zinc-500">Funciona se o número atender por WhatsApp.</p>
              </>
            )}
          </>
        ) : (
          <p className="text-zinc-500" aria-live="polite">{checkIn && checkOut ? `A entrada precisa ser hoje ou depois, a saída depois da entrada, e de 1 a ${MAX_GUESTS} hóspedes.` : "Escolha as datas para montar a mensagem."}</p>
        )}
        <span className="sr-only" aria-live="polite">{copied ? "Mensagem copiada" : ""}</span>
      </div>
    </details>
  );
}
