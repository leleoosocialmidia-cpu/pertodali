"use client";

import { useActionState, useRef, useState, startTransition } from "react";
import { removeListingPhoto, uploadListingPhoto } from "@/modules/accommodations/photo-actions";
import { MAX_PHOTOS } from "@/modules/accommodations/photos";
import { btn } from "@/components/user/ActionForm";

type Photo = { id: string; url: string };

// Reduz no navegador para no máximo 1600 px (JPEG 85%): fotos de celular passam de 5 MB e o envio aceita até 3 MB.
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("falha ao converter"))), "image/jpeg", 0.85));
}

export function ListingPhotosManager({ accommodationId, photos }: { accommodationId: string; photos: Photo[] }) {
  const [upload, uploadAction, uploading] = useActionState(uploadListingPhoto, {});
  const [remove, removeAction, removing] = useActionState(removeListingPhoto, {});
  const [preparing, setPreparing] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const file = fd.get("photo");
    if (file instanceof File && file.size) {
      setPreparing(true);
      try {
        fd.set("photo", await shrink(file), "foto.jpg");
      } catch {
        // Formato que o navegador não decodifica: envia o original e o servidor decide.
      } finally {
        setPreparing(false);
      }
    }
    startTransition(() => uploadAction(fd));
    formRef.current?.reset();
  }

  const busy = preparing || uploading;
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <h2 className="text-lg font-semibold">Fotos do estabelecimento</h2>
      <p className="text-sm text-zinc-500">Até {MAX_PHOTOS} fotos. A primeira é a capa exibida nas buscas. Visível só para você e a equipe do PertoDali.</p>
      {!!photos.length && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((p, i) => (
            <li key={p.id} className="flex flex-col gap-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={i === 0 ? "Capa" : `Foto ${i + 1}`} className="aspect-square w-full rounded-lg object-cover" />
              <form action={removeAction}>
                <input type="hidden" name="photo_id" value={p.id} />
                <button disabled={removing} className="text-xs text-red-700 underline disabled:opacity-60 dark:text-red-400">{i === 0 ? "remover capa" : "remover"}</button>
              </form>
            </li>
          ))}
        </ul>
      )}
      {photos.length < MAX_PHOTOS && (
        <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-2">
          <input type="hidden" name="accommodation_id" value={accommodationId} />
          <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required aria-label="Escolher foto" className="text-sm" />
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="rights" required className="mt-1" />
            Declaro que a foto é do estabelecimento e que tenho direito de publicá-la (não é de banco de imagens nem de outro site).
          </label>
          <button disabled={busy} className={`${btn} self-start`}>{preparing ? "Preparando…" : uploading ? "Enviando…" : "Enviar foto"}</button>
        </form>
      )}
      {(upload.error || remove.error) && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{upload.error ?? remove.error}</p>}
      {(upload.message || remove.message) && !(upload.error || remove.error) && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{upload.message ?? remove.message}</p>}
    </section>
  );
}
