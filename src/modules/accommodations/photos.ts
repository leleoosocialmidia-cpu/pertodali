export const MAX_PHOTOS = 8;
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;

// Tipo real pela assinatura do arquivo (não confia no nome nem no tipo informado pelo navegador).
export function imageType(b: Uint8Array): { mime: string; ext: "jpg" | "png" | "webp" } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: "image/png", ext: "png" };
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
}
