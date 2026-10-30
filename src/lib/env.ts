import { z } from "zod";

// Only public values live here; server secrets are read where used, never shipped to the browser.
// Literal process.env access so Next inlines NEXT_PUBLIC_* into the client bundle.
export const env = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
    // "false" enquanto não houver SMTP próprio (sem domínio, o Supabase só entrega e-mails à equipe do projeto).
    NEXT_PUBLIC_EMAIL_ENABLED: z.enum(["true", "false"]).default("true").transform((v) => v === "true"),
  })
  .parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_EMAIL_ENABLED: process.env.NEXT_PUBLIC_EMAIL_ENABLED,
  });
