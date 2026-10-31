# PertoDali Constitution

Busca de hospedagens e atrações turísticas no Brasil, mostrando a fonte de cada informação.

## Core Principles

### I. Somente fontes autorizadas

- Dados entram SOMENTE por fontes que permitem o uso: OpenStreetMap (ODbL, com atribuição),
  Wikidata/Wikipedia, cadastro feito pelo próprio estabelecimento, links de afiliados e APIs com
  acesso aprovado.
- É PROIBIDO coletar dados automaticamente de sites cujos termos vedam isso (Airbnb, Booking,
  OLX, redes sociais, sites de hotéis). Para essas fontes, só link externo.
- Dados do Google Places NÃO são armazenados (só `place_id`), conforme os termos do Google.
- Cada fonte externa é um adaptador isolado em `src/integrations/<fonte>/`, com interface comum,
  e fica desligado enquanto a credencial não existir.

Motivo: o produto precisa sobreviver sem depender de nenhuma OTA e sem risco jurídico.

### II. Procedência e honestidade dos dados

- Todo registro guarda `source`, `source_url`, `discovered_at`, `last_checked_at`, `confidence`
  e `verification_status`, e a interface mostra a fonte e a data da última verificação.
- Estimativa NUNCA é apresentada como preço confirmado. Sem preço autorizado, a tela mostra
  "ver preço em <fonte>" em vez de um número.
- Distância em linha reta e distância por estrada aparecem sempre separadas e identificadas.
- Ofertas só são comparadas com as mesmas datas e o mesmo número de hóspedes.
- Fotos e textos só com licença compatível (Wikimedia, enviados pelo dono); o resto vira link.

Motivo: confiança é o diferencial do PertoDali.

### III. Segurança e privacidade (INEGOCIÁVEL)

- Toda tabela tem RLS. O catálogo é somente leitura para o público; escrita privilegiada só no
  servidor, com a secret key.
- Chaves secretas ficam só em `.env.local` ou nas variáveis do provedor e NUNCA usam o prefixo
  `NEXT_PUBLIC_`.
- Usuários não alteram o próprio papel (`role`); limites de plano são checados no servidor.
- Dados pessoais NUNCA são enviados a serviços de IA nem a ferramentas externas de apoio.
- LGPD: consentimento, exclusão de conta e backups com dados pessoais fora do Git.
- Toda mudança em RLS, autenticação ou permissões exige teste pgTAP em `supabase/tests`.

Motivo: dados de usuários e histórico de buscas são pessoais; um vazamento encerra o projeto.

### IV. Custo zero e resiliência

- Até o fim oficial da fase de testes, tudo roda em planos gratuitos. Nenhum serviço pago,
  domínio próprio ou SMTP próprio é pré-requisito de funcionalidade.
- A busca consulta primeiro o banco (PostGIS); APIs públicas são chamadas em coletas agendadas
  ou sob demanda com cache, nunca a cada busca do usuário.
- Fontes são chamadas com `Promise.allSettled` e timeout próprio: a falha de uma fonte vira
  registro em `collection_logs` e aviso na tela, nunca erro geral.
- Os limites conhecidos (Nominatim 1 req/s no total, banco de 500 MB com parada em 420 MB,
  cotas do OpenRouteService e Geoapify) são respeitados no código, não só na documentação.

Motivo: planos gratuitos mudam ou somem sem aviso (já aconteceu com Amadeus e Hotellook).

### V. Monetização sem enganar

- Conteúdo patrocinado tem selo "Patrocinado" e fica em bloco separado, fora da ordenação orgânica.
- Ordenações (menor preço, distância, avaliação, relevância) NUNCA consideram patrocínio.
- Uso comercial (afiliados, anúncios, cobrança) só depois de hospedagem que permita uso comercial
  e de CNPJ quando o parceiro exigir.

Motivo: um comparador que favorece quem paga perde a razão de existir.

### VI. IA traduz, não inventa

- A IA do produto só transforma texto em filtros e roteiros; os resultados vêm do banco e citam
  IDs reais. A IA NUNCA cria hospedagens, atrações ou preços.
- O provedor de IA fica atrás de uma interface própria e pode ser trocado.

Motivo: alucinação de preço ou de lugar é o pior erro possível para o usuário.

### VII. Simplicidade: monólito modular

- Um único app Next.js, com módulos por pasta (`src/modules/<área>`) e integrações isoladas.
  Nada de microserviços, filas dedicadas ou abstrações sem uso atual.
- Uma tabela, opção ou camada nova precisa de um uso concreto na feature em andamento.
- Trabalho pesado (coleta, deduplicação, varredura) roda fora da requisição do usuário.

Motivo: o projeto é mantido por uma pessoa com o Claude; cada peça a mais é custo de manutenção.

## Restrições técnicas e legais

- Stack: Next.js (App Router) + TypeScript, Tailwind, Supabase (Postgres + PostGIS + pg_trgm +
  Auth + Storage), MapLibre GL + OpenFreeMap, Vitest e pgTAP.
- O Next.js deste projeto tem mudanças incompatíveis com versões anteriores: antes de escrever
  código, consultar o guia em `node_modules/next/dist/docs/` (ver `AGENTS.md`).
- Mudanças de banco SOMENTE por migration em `supabase/migrations`.
- Atribuição ao OpenStreetMap (ODbL) visível onde os dados aparecem.
- Hospedagem Vercel Hobby (ou Cloudflare) proíbe uso comercial: migrar de plano antes de monetizar.
- Deduplicação: agrupar automaticamente só com pontuação ≥ 0,90 (reversível); de 0,60 a 0,89 vai
  para revisão administrativa.

## Fluxo de desenvolvimento e portões de qualidade

- Antes de considerar uma mudança pronta: `npm run lint`, `npm run typecheck` e `npm test`
  passam; mudanças de banco ou segurança também passam em `npm run test:db`.
- Lógica nova não trivial (parser, deduplicação, geo, preço, permissão) vem com teste.
- Funcionalidades novas seguem o fluxo do spec-kit: especificação → plano (com o
  "Constitution Check" desta constituição) → tarefas → implementação.
- Entregas de fase são registradas em `docs/` (relatórios de fase e `manutencao.md`).
- O Gemini pode auxiliar em tarefas de texto e revisão, sem receber dados pessoais nem segredos;
  o resultado é sempre revisado e testado antes de entrar no código.

## Governance

- Esta constituição prevalece sobre outras práticas do projeto. Em conflito, ela vence ou é
  emendada antes.
- Emendas são feitas com `/speckit-constitution`, registrando o motivo, e versionadas em SemVer:
  MAJOR para remover ou redefinir princípio, MINOR para princípio ou seção nova, PATCH para
  esclarecimento de redação.
- Todo plano (`/speckit-plan`) passa pelo "Constitution Check"; violação só entra com
  justificativa escrita na seção de complexidade do plano.
- Orientação operacional do dia a dia fica em `README.md`, `AGENTS.md` e `docs/manutencao.md`.

**Version**: 1.0.0 | **Ratified**: 2026-10-31 | **Last Amended**: 2026-10-31
