import "server-only";

// Camada trocável: o resto do app só conhece generateJson. Hoje: Gemini API (plano gratuito).
export interface AiProvider {
  id: string;
  generateJson(opts: { system: string; prompt: string; schema: object }): Promise<unknown>;
}

export class AiUnavailableError extends Error {}

const gemini = (apiKey: string, model: string): AiProvider => ({
  id: `gemini:${model}`,
  async generateJson({ system, prompt, schema }) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, responseMimeType: "application/json", responseJsonSchema: schema },
      }),
      signal: AbortSignal.timeout(25_000),
    });
    if (res.status === 429) throw new AiUnavailableError("cota gratuita da IA esgotada");
    if (!res.ok) throw new AiUnavailableError(`gemini ${res.status}`);
    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new AiUnavailableError("resposta vazia da IA");
    return JSON.parse(text);
  },
});

export function getAiProvider(): AiProvider | null {
  const key = process.env.GEMINI_API_KEY;
  return key ? gemini(key, process.env.GEMINI_MODEL || "gemini-3.5-flash-lite") : null;
}
