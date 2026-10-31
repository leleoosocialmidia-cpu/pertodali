# Publicação — passo a passo (fase de testes, custo zero)

Hospedagem escolhida para os testes: **Vercel Hobby** + **Supabase Free**, no endereço gratuito `*.vercel.app` (sem domínio próprio, por decisão de 30/10/2026).

> **Uso comercial:** a Vercel Hobby só permite uso pessoal e não comercial. Durante os testes nada é monetizado: os afiliados ficam desligados e os destaques custam R$ 0. **Antes de ligar um afiliado, mostrar anúncios ou cobrar destaques**, migre para a Vercel Pro (cerca de US$ 20/mês) ou para outra hospedagem que permita uso comercial. A Cloudflare Workers gratuita **não serve** para este app: ela limita cada requisição a 10 ms de CPU e 50 chamadas externas, e uma coleta faz centenas.

Você faz os passos que envolvem criar contas e fazer login. Os comandos podem ser rodados por você ou pelo Claude depois que você entrar nas contas.

## 1. Supabase (banco e login)

1. Crie uma conta em supabase.com, de preferência entrando com o GitHub.
2. Crie um projeto: nome `pertodali`, região **South America (São Paulo)** e uma senha forte para o banco, guardada num gerenciador de senhas.
3. Pegue as chaves em **Project Settings → API Keys**:
   - `Publishable key` vai em `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
   - `Secret key` vai em `SUPABASE_SECRET_KEY`. **Nunca** coloque essa no navegador nem no Git.
   - A URL do projeto (`https://<ref>.supabase.co`) vai em `NEXT_PUBLIC_SUPABASE_URL`.
4. Aplique as migrations ao banco em nuvem, a partir da pasta do projeto:
   ```bash
   npx supabase login
   ```
   ```bash
   npx supabase link --project-ref <ref>
   ```
   ```bash
   npx supabase db push
   ```
   O `db push` envia **só as migrations**. Os dados de demonstração de `seed.sql` **não** vão para a nuvem.
5. Configure o login em **Authentication**:
   - **URL Configuration:** `Site URL` = `https://<seu-projeto>.vercel.app` e `Redirect URLs` = `https://<seu-projeto>.vercel.app/**`.
   - **Sign In / Providers → Email:** **desligue "Confirm email"** (opção A, decidida em 30/10/2026; veja a seção 4).

## 2. Vercel (site)

1. Crie uma conta em vercel.com entrando com o GitHub e importe o repositório privado `pertodali`. A Vercel detecta o Next.js sozinha.
2. Em **Settings → Environment Variables (Production)**, preencha as variáveis abaixo e faça o deploy.

| Variável | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | chave publicável |
| `SUPABASE_SECRET_KEY` | chave secreta |
| `NEXT_PUBLIC_SITE_URL` | `https://<seu-projeto>.vercel.app` |
| `NEXT_PUBLIC_EMAIL_ENABLED` | `false` (sem domínio, não há envio de e-mail; a página de recuperação de senha avisa) |
| `CRON_SECRET` | um valor aleatório longo, gerado com `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `GEOCODER_USER_AGENT` | `PertoDali/0.1 (plataforma de turismo em testes)`; pode incluir um e-mail de contato. **Não use o endereço `*.vercel.app`**: o Overpass recusa com erro 406 (testado em 30/10/2026) |
| `GEMINI_API_KEY` | **uma chave nova**, já que a de teste deve ser revogada |
| `GEMINI_MODEL` | vazio (padrão `gemini-3.5-flash-lite`) |
| `GEOAPIFY_API_KEY`, `OPENROUTESERVICE_API_KEY` | opcionais; sem elas os recursos ficam desligados e a interface avisa |

3. **Tarefa diária:** o arquivo `vercel.json` já agenda `/api/cron/collect` para 07:00 UTC (04:00 em Brasília), uma vez por dia, que é o limite da Hobby. A Vercel envia o `CRON_SECRET` automaticamente. A tarefa faz duas coisas:
   - roda a limpeza de dados antigos (retenção);
   - recoleta as 2 áreas de hospedagens e as 2 de atrações coletadas há mais tempo, desde que tenham mais de 30 dias.

> A chave secreta precisa ser a completa. O comando `supabase projects api-keys` mostra a chave mascarada; use `--reveal` ou copie do painel.

## 3. Primeiro administrador

Crie sua conta no site e rode no **SQL Editor** do Supabase:
```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'SEU-EMAIL');
```

## 4. E-mail sem domínio próprio (limitação da fase de testes)

Sem SMTP próprio, o Supabase **só entrega e-mails para os membros da equipe do projeto e no máximo 2 por hora**. O Resend, por sua vez, exige domínio. Então, até existir um domínio:

| Opção | Efeito |
|---|---|
| **A. Desligar "Confirm email"** ✅ **escolhida em 30/10/2026** | Qualquer pessoa cria conta e entra na hora. O e-mail não é verificado, a recuperação de senha não chega para o público e os alertas de preço aparecem só no site (como já acontece hoje). |
| B. Manter a confirmação | Só quem for da equipe do projeto no Supabase consegue confirmar o cadastro. Não serve para testadores externos. |

Depois da fase de testes: mude `NEXT_PUBLIC_EMAIL_ENABLED` para `true`, registre o domínio (cerca de R$ 40/ano no Registro.br), crie a conta no Resend, verifique o domínio, configure **Authentication → SMTP Settings** e volte a ligar a confirmação.

## 5. Conferência depois do deploy

- [ ] A página inicial abre e `/robots.txt` responde.
- [ ] Criar conta, entrar e sair funcionam.
- [ ] Explorar uma cidade: o aviso "Coletando dados" aparece e, depois de 1 a 2 minutos, ao atualizar a página, surgem as hospedagens.
- [ ] O mapa carrega.
- [ ] O assistente responde.
- [ ] O painel `/admin` abre para o admin e dá 404 para os outros usuários.
- [ ] No dia seguinte, em **Admin → Fontes e coletas**, aparece a execução da tarefa diária. Também dá para ver em Vercel → Settings → Cron Jobs.
