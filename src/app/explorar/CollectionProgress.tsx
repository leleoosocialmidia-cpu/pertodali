"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Status = { total: number; done: number; failing: number; remainingSeconds: number };

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const roughly = (s: number) => (s < 60 ? "menos de 1 minuto" : `cerca de ${Math.round(s / 60)} min`);

// Progresso da coleta de uma região sem dados: barra, tempo estimado (mediana real por área) e cronômetro.
// Consulta o andamento a cada 5 s e atualiza os resultados quando uma área fica pronta.
export function CollectionProgress({ lat, lng, r, initial }: { lat: number; lng: number; r: number; initial: Omit<Status, "remainingSeconds"> }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const lastDone = useRef(initial.done);
  const current = status ?? { ...initial, remainingSeconds: NaN };
  const finished = current.done >= current.total;

  useEffect(() => {
    if (finished) return;
    const started = Date.now();
    const tick = setInterval(() => setElapsed((Date.now() - started) / 1000), 1000);
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      const res = await fetch(`/api/coleta?lat=${lat}&lng=${lng}&r=${r}`).catch(() => null);
      if (!stop && res?.ok) {
        const next: Status = await res.json();
        setStatus(next);
        if (next.done > lastDone.current) {
          lastDone.current = next.done;
          router.refresh();
        }
      }
      if (!stop) timer = setTimeout(poll, 5000);
    };
    timer = setTimeout(poll, 0);
    return () => {
      stop = true;
      clearTimeout(timer);
      clearInterval(tick);
    };
  }, [lat, lng, r, finished, router]);

  if (finished) {
    return status ? (
      <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
        Região completa: os resultados abaixo já incluem tudo o que foi encontrado.
      </p>
    ) : null;
  }
  const pct = Math.round((current.done / current.total) * 100);
  const left = current.remainingSeconds;
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-2 rounded-xl bg-sky-50 p-4 text-sm text-sky-900 dark:bg-sky-950 dark:text-sky-200">
      <p className="font-medium">
        Buscando lugares nesta região pela primeira vez: {current.done} de {current.total} áreas prontas.
        {Number.isFinite(left) && <> Faltam {roughly(left)}.</>}
      </p>
      <div className="h-2 overflow-hidden rounded-full bg-sky-200/70 dark:bg-sky-900" aria-hidden="true">
        <div className="h-full rounded-full bg-emerald-600 transition-[width] duration-700" style={{ width: `${Math.max(pct, 3)}%` }} />
      </div>
      <p className="text-xs">
        Buscando há {mmss(elapsed)}. Os resultados aparecem sozinhos conforme cada área fica pronta; você pode navegar pelo que já existe.
        {current.failing > 0 && " O serviço de mapas está ocupado em algumas áreas; tentamos de novo automaticamente."}
        {Number.isFinite(left) && elapsed > left + 60 && " Está demorando mais que o normal."}
      </p>
    </div>
  );
}
