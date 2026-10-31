import { describe, expect, it } from "vitest";
import { imageType } from "./photos";

const bytes = (...v: (number | string)[]) => new Uint8Array(v.flatMap((x) => (typeof x === "string" ? [...x].map((c) => c.charCodeAt(0)) : [x])));

describe("imageType", () => {
  it("reconhece JPEG, PNG e WebP pela assinatura", () => {
    expect(imageType(bytes(0xff, 0xd8, 0xff, 0xe0))?.ext).toBe("jpg");
    expect(imageType(bytes(0x89, "PNG", 0x0d, 0x0a))?.ext).toBe("png");
    expect(imageType(bytes("RIFF", 0, 0, 0, 0, "WEBP"))?.ext).toBe("webp");
  });
  it("recusa outros arquivos, mesmo com nome de imagem", () => {
    expect(imageType(bytes("<svg onload=alert(1)>"))).toBeNull();
    expect(imageType(bytes("GIF89a"))).toBeNull();
    expect(imageType(bytes("%PDF-1.7"))).toBeNull();
  });
});
