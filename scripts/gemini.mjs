#!/usr/bin/env node
// Delega uma tarefa de texto ao Gemini (usado pelo Claude Code; ver .claude/skills/gemini).
// Uso: node scripts/gemini.mjs "instrução" [arquivo ...]   (ou instrução via stdin com "-")
import { readFileSync } from "node:fs";
import { basename } from "node:path";

try {
  process.loadEnvFile(".env.local");
} catch {
  // sem .env.local: usa só as variáveis do ambiente
}

const key = process.env.GEMINI_API_KEY;
// shortcut: modelo fixo por padrão; troque via GEMINI_MODEL quando sair versão nova
const model = process.env.GEMINI_MODEL || "gemini-2.5-pro";
const [promptArg, ...files] = process.argv.slice(2);

if (!key) fail("GEMINI_API_KEY ausente em .env.local.");
if (!promptArg) fail('Uso: node scripts/gemini.mjs "instrução" [arquivo ...]');

// Free tier pode usar prompts para treino (docs/fase-1-planejamento.md R10): nunca enviar segredos.
const blocked = files.find((f) => /(^|[\\/])\.env|\.pem$|secret|seed\.sql$/i.test(f));
if (blocked) fail(`Recusado: ${blocked} pode conter segredos ou dados pessoais.`);

const prompt = promptArg === "-" ? readFileSync(0, "utf8") : promptArg;
const context = files
  .map((f) => `--- ${basename(f)} (${f}) ---\n${readFileSync(f, "utf8")}`)
  .join("\n\n");

const res = await fetch(
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: context ? `${prompt}\n\n${context}` : prompt }] }],
    }),
  },
);
const data = await res.json().catch(() => ({}));
if (!res.ok) fail(`Gemini ${res.status}: ${data.error?.message ?? res.statusText}`);

const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("");
if (!text) fail(`Resposta vazia (finishReason: ${data.candidates?.[0]?.finishReason ?? "?"}).`);
process.stdout.write(text + "\n");

function fail(msg) {
  console.error(msg);
  process.exit(1);
}
