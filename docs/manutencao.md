# Manutenção

## Rotina

| Quando | O quê |
|---|---|
| Diário (automático) | `/api/cron/collect`: retenção de dados, recoleta das áreas mais antigas, fotos e textos |
| Semanal (automático, segunda 03:00) | GitHub Actions **Varredura semanal do Brasil**: baixa o extrato do OpenStreetMap (Geofabrik), atualiza todas as hospedagens e atrações e marca as áreas como coletadas. Conferir o resultado em **Actions** no GitHub e em **Admin → Fontes e coletas** |
| Semanal | Abrir **Admin → Visão geral**: cadastros pendentes, duplicidades, avaliações recentes, coletas com erro |
| Semanal | **Backup manual**, porque o plano gratuito do Supabase não tem backup automático (comandos abaixo) |
| Mensal | Uso dos planos gratuitos no painel da Vercel e do Supabase (banco até 500 MB, 5 GB de tráfego) |
| Mensal | `npm outdated` e `npm audit`; atualizar em uma branch e rodar a suíte inteira antes de publicar |
| A cada 6 meses ou quando houver suspeita | Trocar as chaves: `SUPABASE_SECRET_KEY`, `CRON_SECRET`, `GEMINI_API_KEY` |

## Varredura semanal do Brasil

- Arquivos: `.github/workflows/varredura-semanal.yml`, `scripts/sweep-extract.sh` (osmium) e `scripts/sweep.ts` (gravação, com a mesma ingestão da coleta por região).
- Segredos do repositório (GitHub → Settings → Secrets and variables → Actions): `SUPABASE_URL` e `SUPABASE_SECRET_KEY`.
- Rodar fora do horário: GitHub → Actions → Varredura semanal do Brasil → **Run workflow** (dá para escolher quantos minutos gastar com fotos).
- Para antes de passar de 420 MB no banco (plano grátis: 500 MB) e registra o motivo no log. Lugares removidos do OpenStreetMap continuam no banco (a varredura só cria e atualiza).
- Por que não o Overpass: o servidor público recusa consultas do país inteiro e pede que uso automatizado em volume não passe por ele. A busca por região (quando alguém abre uma área sem dados) continua usando o Overpass.
- Grava só o que é novo ou mudou; lugar igual só renova a data de consulta uma vez por mês (sem reescrever o banco toda semana).
- Volume medido (taginfo da Geofabrik, out/2026): ~21 mil hospedagens e ~77 mil atrações com nome (46 mil são parques e praças). Estimativa: ~230 MB no banco; primeira carga ~1 h; semanas seguintes ~20 min + 30 min de fotos. Uso do GitHub Actions: ~200 min/mês das 2.000 grátis.
- Coleta por região (Overpass) em produção falhou em ~70% das tentativas em out/2026 (tempo esgotado, 429/502); quando funciona, ~40 s por área. A tela do Explorar mostra o progresso e o tempo estimado (`/api/coleta`).

## Premium (fase de testes)

- Sem pagamento online. **Admin → Usuários → Liberar Premium (30 dias)**; fica na auditoria. Administradores têm todos os recursos.
- Limites do grátis em `src/modules/plans/limits.ts` (assistente: 2 pedidos; roteiro: 3 dias; 3 roteiros salvos). A checagem é feita no servidor.
- Antes de cobrar: CNPJ, plano comercial de hospedagem (a Vercel Hobby não permite uso comercial) e integração de pagamento (Mercado Pago ou Stripe) gravando `profiles.premium_until`.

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

## Reivindicação de cadastro

Pedidos pendentes ficam em `/admin/reivindicacoes` (o total aparece na visão geral do painel; não há aviso por e-mail na fase de testes). Confirme o vínculo pelo telefone ou site públicos do lugar antes de aprovar. Depois de aprovado, o responsável edita fotos e informações sem nova análise; para tirar do ar, use Despublicar em `/admin/catalogo`.
