"use client";

import { useState } from "react";
import { btn } from "@/lib/ui";
import { SwapIcon } from "@/components/SwapIcon";

export function ShareButton() {
  const [done, setDone] = useState<"" | "Compartilhado" | "Link copiado">("");
  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      // Cancelar a folha de compartilhamento rejeita a promessa: aí não mostra o check.
      const ok = await navigator.share({ title: document.title, url }).then(() => true, () => false);
      if (!ok) return;
      setDone("Compartilhado");
    } else {
      await navigator.clipboard.writeText(url);
      setDone("Link copiado");
    }
    setTimeout(() => setDone(""), 2000);
  }
  return (
    <button onClick={share} className={btn}>
      <SwapIcon icon="compartilhar" done={!!done} />
      <span aria-live="polite">{done || "Compartilhar"}</span>
    </button>
  );
}

// Versão para imprimir ou salvar em PDF (o navegador oferece "Salvar como PDF").
export function PrintButton() {
  return <button onClick={() => window.print()} className={btn}>Imprimir / PDF</button>;
}
