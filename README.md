# PertoDali

Busca de hospedagens e atrações turísticas no Brasil, com a fonte de cada informação.
Planejamento e decisões: [docs/fase-1-planejamento.md](docs/fase-1-planejamento.md).
Publicação: [docs/publicacao.md](docs/publicacao.md) · Manutenção: [docs/manutencao.md](docs/manutencao.md) · Relatórios: `docs/fase-*-relatorio.md`.

## Rodar localmente

Requisitos: Node 24+, Docker em execução.

```bash
npm install
npx supabase start -x studio,imgproxy,vector,logflare,edge-runtime,realtime,storage-api,supavisor,postgres-meta
cp .env.example .env.local   # preencher com PUBLISHABLE_KEY e SECRET_KEY impressos pelo comando acima
npm run dev                  # http://localhost:3000
```

E-mails locais (confirmação, recuperação de senha) aparecem no Mailpit: http://127.0.0.1:55424.
As portas locais do Supabase são 554xx para não colidir com outros projetos.
`npx supabase db reset` recria o banco e aplica `supabase/seed.sql` (dados de **demonstração**, marcados como tal; só locais).
O `postinstall` copia o worker do MapLibre para `public/vendor/` (o bundler não o emite).

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | build de produção |
| `npm run lint` / `npm run typecheck` | qualidade |
| `npm test` | testes unitários (Vitest) |
| `npm run test:db` | testes de segurança do banco (pgTAP / RLS) |
| `npx supabase db reset` | recria o banco local aplicando todas as migrations |
| `curl -H "Authorization: Bearer $CRON_SECRET" "localhost:3000/api/cron/collect?at=-22.74,-45.59&r=10"` | coleta manual de uma região |

## Estrutura

```
src/app/            páginas e rotas (App Router)
src/components/     componentes de interface
src/lib/auth/       login, cadastro, sessão (Data Access Layer)
src/lib/supabase/   clientes Supabase (navegador e servidor)
src/proxy.ts        renova a sessão e protege /conta e /admin (checagem otimista)
supabase/migrations banco: PostGIS, catálogo, RLS
supabase/tests      testes pgTAP
docs/               planejamento e relatórios de fase
```

`src/modules/geo/` (geocodificação, distâncias), `src/modules/accommodations/` (deduplicação, ingestão, ordenação, cadastro do dono), `src/modules/collection/` (fila de coleta por células). Cada fonte externa fica isolada em `src/integrations/<fonte>/`.

## Segurança

- Chaves secretas só em `.env.local` / variáveis do provedor; nunca com prefixo `NEXT_PUBLIC_`.
- Toda tabela tem RLS. O catálogo é somente leitura para o público; coletores gravam com a secret key no servidor.
- Usuários não podem alterar o próprio papel (`role`): apenas `display_name` e `preferences` são editáveis.
