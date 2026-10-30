# Fase 10 — Testes finais e preparação para publicação (relatório)

Data: 30/10/2026

## 1. Decisões

- **Sem domínio próprio** até o fim da fase de testes. O site vai ao ar no endereço gratuito `*.vercel.app`.
- **Hospedagem: Vercel Hobby**, como estava no plano da Fase 1. A Cloudflare Workers gratuita foi avaliada e **descartada**: ela limita cada requisição a 10 ms de CPU e 50 chamadas externas, e uma coleta de região faz centenas de chamadas ao banco. A Vercel Hobby permite funções de até 5 minutos e 1 tarefa agendada por dia. Ela é só para uso não comercial, o que vale enquanto nada for monetizado. A migração antes de monetizar está documentada.
- **E-mail:** sem domínio não há SMTP próprio. A recomendação para os testes é desligar a confirmação de e-mail no Supabase (detalhes em `publicacao.md`).

## 2. O que foi feito

- **Tarefa diária** (`vercel.json` → `/api/cron/collect`, protegida por `CRON_SECRET`):
  - roda a retenção de dados;
  - recoleta as áreas coletadas há mais tempo (mais de 30 dias).
  - A coleta manual por região continua disponível no mesmo endereço, com o parâmetro `?at=lat,lng`.
- **Retenção de dados** (`run_retention`): prazos para registros de coleta, caches, avisos, histórico, cliques, destaques e auditoria. Coletas interrompidas deixam de ficar "em andamento" para sempre. Os prazos estão em `manutencao.md`.
- **Cabeçalhos de segurança** em todas as páginas: CSP limitada às origens usadas (mapas OpenFreeMap e fotos do Wikimedia), HSTS, `nosniff`, `Referrer-Policy` e `Permissions-Policy`. Ficam bloqueados os iframes de terceiros, os plugins e o envio de formulários para fora.
- **Páginas novas:** 404 e erro em português, e `robots.txt` (o admin, a conta, a API e os links de saída ficam fora dos buscadores).
- **Tempo máximo de 300 s** para o Explorar e para a tarefa diária, porque a coleta roda depois da resposta.
- **Documentação:**
  - `docs/publicacao.md`: passo a passo com custo zero.
  - `docs/manutencao.md`: rotina, backup manual, retenção, mudanças no banco, problemas comuns e checklist antes de monetizar.
  - README atualizado.

## 3. Testes finais

| Teste | Resultado |
|---|---|
| Banco (pgTAP) | **72/72** |
| Unitários (Vitest) | **69/69** |
| `build`, `lint`, `typecheck` | ok |
| Segredos no código e no histórico do git | nenhum encontrado (`.env.local` ignorado) |
| `npm audit` (dependências de produção) | 0 vulnerabilidades |
| Jornada real no Edge (cerca de 30 verificações) | ok |
| Acessibilidade (axe-core, WCAG 2 A/AA) em 12 páginas | **0 violações** |
| CSP com fotos reais e mapa | 0 violações, depois da correção abaixo |

O que os testes de banco cobrem, além do que já existia:
- **Auditoria automática:** toda tabela pública tem RLS e nenhuma função privilegiada inesperada fica aberta ao público.
- **Retenção:** apaga os dados antigos, mantém os recentes e marca como erro as coletas travadas.

O que a jornada real no Edge cobriu:
- Cabeçalhos de segurança, `robots.txt` e a página 404.
- Cadastro.
- Coleta real do OpenStreetMap em Campos do Jordão (96 hospedagens).
- Lista e mapa, página de hospedagem e de atração com foto, e roteiro.
- O assistente respondendo com o Gemini de verdade.
- A tarefa diária: recusada sem segredo e rodando a retenção com ele.

As 12 páginas da checagem de acessibilidade foram: início, cadastro, conta, explorar (lista e mapa), hospedagem, atração, roteiro, assistente, para estabelecimentos, privacidade e entrar.

## 4. Problemas encontrados e resolvidos

- **Fotos bloqueadas pela CSP:** o Wikimedia passou a servir miniaturas por `thumb.wikimedia.org`. O endereço foi incluído e 5 de 5 fotos carregaram.
- **Coleta "em andamento" para sempre:** acontecia quando o servidor era reiniciado no meio da coleta. A retenção diária agora marca essas coletas como "interrompida" depois de 1 hora.
- **Teste de retenção:** contava registros reais de coleta e foi isolado com um marcador próprio.

## 5. O que falta e depende de você

| Item | Situação |
|---|---|
| Conta no **Supabase** e projeto em São Paulo | Criar a conta e o projeto, depois rodar `supabase link` e `db push` (`publicacao.md`, seção 1) |
| Conta na **Vercel** ligada ao GitHub | Importar o repositório e preencher as variáveis (seção 2) |
| **Chave nova do Gemini** | Gerar uma nova e revogar a usada nos testes |
| Confirmação de e-mail | Decidir entre as opções A e B (seção 4) |
| Domínio, Resend, uso comercial, revisão jurídica | Depois da fase de testes (`manutencao.md`, "Antes de monetizar") |

## 6. Limites gratuitos a acompanhar

| Serviço | Limite |
|---|---|
| Supabase Free | 500 MB de banco, 5 GB de tráfego, 50 mil usuários ativos por mês, pausa depois de 7 dias sem atividade, **sem backup automático** |
| Vercel Hobby | 1 milhão de invocações, 4 horas de CPU ativa, 100 GB de tráfego por mês; tarefa agendada 1 vez por dia; logs guardados por 1 hora |
| Gemini (camada gratuita) | cota diária do modelo; no plano gratuito o Google pode usar os textos (avisado na política de privacidade) |
| Overpass e Nominatim | uso educado: 1 requisição por segundo no Nominatim, com cache e coleta por área |

## 7. Limitações conhecidas (de todas as fases)

- A CSP permite scripts inline (sem nonce) para manter o pré-render parcial.
- O controle de excesso de requisições fica em memória, por servidor.
- Não há e-mails para o público sem domínio.
- Os preços dependem do cadastro do estabelecimento ou de afiliados futuros.
- Não há medição de visitas nem de desempenho, porque isso exige uma ferramenta de análise.
