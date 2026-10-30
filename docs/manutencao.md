# Manutenção

## Rotina

| Quando | O quê |
|---|---|
| Diário (automático) | `/api/cron/collect`: retenção de dados e recoleta das áreas mais antigas |
| Semanal | Abrir **Admin → Visão geral**: cadastros pendentes, duplicidades, avaliações recentes, coletas com erro |
| Semanal | **Backup manual**, porque o plano gratuito do Supabase não tem backup automático (comandos abaixo) |
| Mensal | Uso dos planos gratuitos no painel da Vercel e do Supabase (banco até 500 MB, 5 GB de tráfego) |
| Mensal | `npm outdated` e `npm audit`; atualizar em uma branch e rodar a suíte inteira antes de publicar |
| A cada 6 meses ou quando houver suspeita | Trocar as chaves: `SUPABASE_SECRET_KEY`, `CRON_SECRET`, `GEMINI_API_KEY` |

## Backup manual

```bash
npx supabase db dump --linked -f backups/esquema.sql
```
```bash
npx supabase db dump --linked --data-only -f backups/dados.sql
```
Guarde os arquivos **fora do Git**, porque contêm dados pessoais: a pasta `backups/` está no `.gitignore`. Mantenha só as últimas 4 cópias.

## Pausa do Supabase

O plano gratuito pausa o projeto depois de 7 dias sem atividade. A tarefa diária acessa o banco e deve evitar a pausa. Se o projeto pausar mesmo assim, reative em supabase.com, no painel do projeto (**Restore**).

## Retenção de dados (`run_retention`, diária)

| Dado | Prazo |
|---|---|
| Registros de coleta | 90 dias. Coletas presas em "em andamento" por mais de 1 hora viram "interrompida" |
| Cache de endereços e de rotas | 90 dias |
| Avisos | 90 dias depois de lidos; 1 ano se nunca lidos |
| Histórico de pesquisa | as 100 mais recentes por usuário, até 1 ano |
| Cliques de saída (sem dados pessoais) | 13 meses |
| Destaques patrocinados encerrados | 2 anos |
| Auditoria administrativa | 2 anos |
| Conta, favoritos, listas, roteiros, alertas, avaliações | até o usuário excluir a conta, o que apaga tudo na hora |
| Histórico de preços | mantido (dado do catálogo, sem dados pessoais) |

Para mudar um prazo, crie uma migration nova com `create or replace function public.run_retention()` e atualize esta tabela e a política de privacidade.

## Mudanças no banco

1. Crie a migration em `supabase/migrations/` (nunca edite uma que já foi aplicada na nuvem).
2. Rode `npx supabase migration up` e depois `npm run test:db` localmente.
3. Toda tabela nova precisa de RLS. O teste `platform.test.sql` falha se alguma tabela pública ficar sem RLS ou se alguma função privilegiada ficar aberta ao público.
4. Publique com `npx supabase db push` **antes** do deploy do código que usa a mudança.

## Problemas comuns

| Sintoma | Causa e ação |
|---|---|
| "Coletando dados" não termina | Overpass fora do ar ou com limite (erros 502/504/429). Veja Admin → Fontes e coletas; a área tenta de novo até 5 vezes, e depois disso use "Tentar de novo" |
| Assistente indisponível | Cota gratuita do Gemini esgotada ou chave inválida. A busca manual continua funcionando |
| Fotos de atrações não aparecem | Novo host de imagens do Wikimedia. Inclua o host em `img-src` no `next.config.ts` |
| Usuário não recebe e-mail | Sem SMTP próprio, isso é esperado (veja publicacao.md, seção 4) |
| Erro 401 na tarefa diária | `CRON_SECRET` diferente entre a Vercel e o código; ajuste a variável e faça novo deploy |

## Antes de monetizar de verdade

1. Migre a hospedagem para um plano que permita uso comercial (Vercel Pro ou equivalente).
2. Tenha domínio próprio e o Resend configurado, com a confirmação de e-mail ligada.
3. Revise juridicamente os termos de uso e a política de privacidade (hoje são rascunho).
4. Cadastre o modelo de link do programa de afiliados em Admin → Monetização.
5. Considere o Supabase Pro (backups diários e sem pausa).
