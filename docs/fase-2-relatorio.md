# Fase 2 — Estrutura inicial (relatório)

Data: 30/10/2026

## 1. O que foi desenvolvido

- Projeto **Next.js 16.4 + React 19 + TypeScript + Tailwind 4** (Cache Components ligado, padrão desta versão).
- **Supabase local** (Docker) com 3 migrations:
  - `base`: PostGIS, pg_trgm, enums de confiabilidade, `profiles` criado automaticamente no cadastro, função `is_admin()`.
  - `catalog`: integrações (fontes) com seed, tipos de hospedagem, comodidades, categorias de atrações, `accommodations`, `attractions` (índices GiST geográficos e trigram para nomes), `source_records`, `accommodation_offers`, `price_history` (gravado por trigger), `collection_logs`, `duplicate_candidates`.
  - `favorites`.
  - RLS em todas as tabelas.
- **Autenticação** (Supabase Auth via `@supabase/ssr`): cadastro com aceite de privacidade, login, logout, recuperação e troca de senha, rota `/auth/confirm` para links de e-mail, `proxy.ts` renovando sessão e protegendo `/conta` e `/admin`.
- **Layout inicial** em pt-BR: cabeçalho com estado de login, rodapé com atribuição do OpenStreetMap, link "pular para o conteúdo", modo escuro, página de privacidade (rascunho).

## 2. Arquivos

Criados: `src/proxy.ts`, `src/lib/env.ts`, `src/lib/supabase/{client,server}.ts`, `src/lib/auth/{actions,user,safe-next,safe-next.test}.ts`, `src/components/{AuthForm,Header}.tsx`, `src/app/{entrar,cadastro,recuperar-senha,privacidade,conta,conta/nova-senha}/page.tsx`, `src/app/auth/confirm/route.ts`, `supabase/config.toml`, `supabase/migrations/*.sql`, `supabase/tests/rls.test.sql`, `.env.example`, `README.md`.
Modificados: `src/app/{layout,page}.tsx`, `src/app/globals.css`, `package.json`, `.gitignore`, `docs/fase-1-planejamento.md` (decisões validadas).

## 3. Testes realizados

| Teste | Resultado |
|---|---|
| `npm run build` | ok |
| `npm run typecheck`, `npm run lint` | ok, sem avisos |
| `npm test` — proteção contra open redirect no `?next=` (8 casos) | 8/8 |
| `npm run test:db` — RLS: anônimo não grava catálogo, não lê config nem dado bruto; usuário não se promove a admin; favorito só do dono; histórico de preço; perfil automático (9 casos) | 9/9 |
| Navegador: `/conta` sem login → `/entrar?next=/conta` | ok |
| Navegador: cadastro → `/conta` com nome e e-mail | ok |
| Navegador: senha errada → mensagem genérica | ok |
| Navegador: logout → home; login → volta para `/conta` | ok |
| Navegador: recuperar senha → e-mail no Mailpit → link → nova senha → `/conta` | ok |

Conta de teste local (só existe no Docker desta máquina): `teste@pertodali.local` / `Teste-local-456`.

## 4. Problemas encontrados e resolvidos

- Portas 54321–54324 ocupadas por outro projeto local → PertoDali usa 554xx.
- `@types/node@20` conflitava com Vitest 5 → atualizado para `@types/node@24` (Node 24 instalado).
- Next 16 com Cache Components acusou `Date.now()` do cliente Supabase durante o pré-render → `getCurrentUser()` chama `connection()` e a leitura de sessão fica sempre por requisição, atrás de `<Suspense>`.
- Links de e-mail usam `NEXT_PUBLIC_SITE_URL` em vez do cabeçalho `Host` (evita links forjados).

## 5. Integrações que dependem de credenciais

| Item | Situação |
|---|---|
| Projeto Supabase na nuvem | **pendente** — criar conta gratuita; depois `npx supabase link` e `npx supabase db push` |
| Repositório GitHub privado | **pendente sua confirmação** para criar e enviar |
| Vercel (Hobby) | pendente — necessário só quando quisermos URL pública de testes |
| SMTP (Resend) | pendente — na nuvem o SMTP padrão do Supabase tem limite muito baixo; necessário antes de abrir cadastro a testadores |

Ao criar o projeto na nuvem: em Authentication → URL Configuration, cadastrar a URL do site e `https://<dominio>/auth/confirm` nos redirecionamentos permitidos.

## 6. Limites dos serviços usados

Nesta fase tudo roda localmente (custo zero, sem limites externos). Na nuvem valem os limites do Supabase Free: 500 MB de banco, 50 mil usuários ativos/mês, pausa após 7 dias sem atividade.

## 7. Próximas tarefas (Fase 3 — sistema geográfico)

1. Escolher servidor de tiles compatível com a política de uso e montar o mapa (Leaflet).
2. Geocodificação: Nominatim com cache no banco + Geoapify de reserva (pedirá chave gratuita).
3. Seletor de raio (5–200 km, padrão 50 km, personalizado) e busca por cidade, endereço, coordenadas e clique no mapa.
4. Funções SQL de busca por raio (PostGIS) com testes.
5. Distância por estrada via OpenRouteService (pedirá chave gratuita), separada da linha reta.
