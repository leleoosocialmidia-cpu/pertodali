"use client";

import { useState } from "react";
import { btn } from "@/lib/ui";

export function ShareButton() {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: document.title, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return <button onClick={share} className={btn}>{copied ? "Link copiado" : "Compartilhar"}</button>;
}

// Versão para imprimir ou salvar em PDF (o navegador oferece "Salvar como PDF").
export function PrintButton() {
  return <button onClick={() => window.print()} className={btn}>Imprimir / PDF</button>;
}
