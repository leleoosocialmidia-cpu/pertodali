# Fase 1 — Planejamento da Plataforma Universal de Hospedagens e Turismo

> Status: **aguardando validação**. Nenhum código foi escrito.
> Pesquisa de limites feita em 29/10/2026. Números de planos gratuitos mudam sem aviso: cada um é reconferido na fase em que o serviço entra.

---

## 1. Análise dos requisitos — a conclusão principal

O requisito central ("pesquisar todas as fontes e comparar preços") **não é viável de forma autorizada e gratuita** hoje. A pesquisa mostrou:

| Fonte | Situação real (out/2026) | Consequência |
|---|---|---|
| Booking.com | Demand API só para *Managed Affiliate Partner* com contrato assinado; não é self-service. Há relatos (não oficiais) de onboarding pausado. | Sem API no MVP. Programa de afiliados por **link** é possível. |
| Airbnb | Sem API pública; acesso só para parceiros aprovados e, segundo fontes secundárias, novos pedidos não estão sendo aceitos. Termos proíbem coleta automatizada. | **Fora** do escopo. Apenas link externo de busca. |
| Expedia | Rapid API exige acordo comercial com Expedia Partner Solutions (EAN XML foi desligada em 2019). | Fase futura, depende de aprovação. |
| Decolar | Programa de afiliados via Awin (CPA ~2,5%, cookie 30 dias) **não aceita pessoa física**. Sem API pública de hotéis para afiliados. | Exige **CNPJ**. Só links. |
| Trivago | Sem API pública conhecida. | Fora. |
| Amadeus Self-Service | **Desativado em 17/07/2026**; só Enterprise com contrato. | Descartado. |
| Hotellook / Travelpayouts | API de hotéis **desligada em 20/10/2025**; sem substituto de API. | Descartado. |
| Google Places | Pago após cota gratuita por SKU (≈10 mil Essentials / 5 mil Pro / 1 mil Enterprise por mês). Termos **proíbem armazenar** nome, endereço, fotos etc.; só `place_id` pode ser guardado. | Opcional, só para enriquecer em tempo real, nunca como base. |
| Foursquare Places | Plano gratuito pequeno e contraditório (500 ou 10 mil chamadas/mês, conforme a página). | Opcional, fase 5. |
| OpenStreetMap (Overpass) | Gratuito, licença ODbL (exige atribuição). Tem hotéis, pousadas, hostels, campings, chalés, atrativos, cachoeiras, mirantes, praias, museus. **Não tem preço nem disponibilidade.** | **Fonte principal do MVP.** |
| Wikidata / Wikipedia | Gratuito (CC0 / CC BY-SA). Bom para descrições e fotos licenciadas de atrações. | Fonte do explorador turístico. |
| OLX, Facebook, Instagram | Sem API de busca pública para esse uso (Instagram Graph só para contas business próprias). Coleta violaria termos. | Fora. Usuário pode **colar um link** e o estabelecimento cadastrar o anúncio. |
| Sites próprios de hotéis / pousadas | Coleta automática em larga escala esbarra em termos de cada site. | Via **cadastro do próprio estabelecimento** (fonte autorizada). |

**Implicação de produto:** no MVP o sistema encontra *onde ficar* e *o que visitar* (OSM + Wikidata + cadastros), mas **preços** vêm só de fontes autorizadas: o próprio estabelecimento, links de afiliados e, futuramente, APIs aprovadas. O comparador de preços mostra "ver preço no Booking" em vez de inventar números. Isso cumpre a regra "nunca apresentar estimativa como preço confirmado".

Estratégia de longo prazo para preços reais: (1) cadastro de estabelecimentos independentes com tarifa própria — diferencial brasileiro, cobre pousadas que não estão nas OTAs; (2) solicitar Booking Managed Affiliate e Expedia Rapid quando houver tráfego e CNPJ.

---

## 2. Riscos

| # | Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|---|
| R1 | Nenhuma OTA aprova acesso a API | Alta | Alto | Produto não depende delas; cadastro de estabelecimentos + links |
| R2 | Plano gratuito muda ou é cortado (já aconteceu com Amadeus e Hotellook) | Média | Alto | Cada fonte é um adaptador isolado; falha não derruba a busca |
| R3 | Vercel Hobby proíbe uso comercial | Certa (ao monetizar) | Médio | Migrar para Cloudflare Workers (OpenNext) ou Vercel Pro antes de ativar afiliados |
| R4 | Supabase Free pausa após 7 dias sem uso e tem 500 MB | Alta | Médio | Cron de atividade; política de retenção para `price_history` e logs |
| R5 | Nominatim bloqueia por excesso (limite 1 req/s somado de todos os usuários) | Média | Médio | Cache de geocodificação no banco + fallback Geoapify (3.000 créditos/dia) |
| R6 | IA inventa hospedagens ou preços | Média | Alto | IA só gera **filtros**; resultados vêm do banco; resposta cita IDs reais |
| R7 | LGPD (dados de usuários, histórico, alertas) | Certa | Alto | RLS no Postgres, consentimento, exclusão de conta, não enviar dados pessoais à IA |
| R8 | Deduplicação errada junta estabelecimentos diferentes | Média | Médio | Faixa de confiança + fila de revisão administrativa |
| R9 | Direitos autorais de fotos e textos | Média | Alto | Só fotos com licença (Wikimedia, enviadas pelo dono); demais apenas link |
| R10 | Gemini free tier usa os dados para treino e tem cotas instáveis | Alta | Médio | Interface de IA trocável; nunca enviar dados pessoais |

---

## 3. Arquitetura proposta

**Monólito modular** (um app Next.js, módulos separados por pasta) em vez de microserviços. Motivo: uma pessoa + Claude mantendo; custo zero; fronteiras de módulo garantem separação sem custo operacional. Coleta pesada roda fora da requisição do usuário (jobs agendados).

```
Navegador (Next.js / React / Leaflet)
        │
Next.js (Route Handlers + Server Actions)
  ├─ modules/geo            geocodificação, raio, distâncias
  ├─ modules/accommodations busca, filtros, página
  ├─ modules/attractions    descoberta, categorias
  ├─ modules/compare        deduplicação + comparação de ofertas
  ├─ modules/ai             texto → filtros (provedor trocável)
  ├─ modules/itineraries    roteiros
  ├─ modules/users          perfil, favoritos, listas, alertas
  ├─ modules/admin          painel, fontes, revisão
  ├─ modules/monetization   afiliados, patrocinados, cliques
  └─ integrations/<fonte>   um adaptador por fonte (interface comum)
        │
Supabase: Postgres + PostGIS + pg_trgm + Auth + RLS + Storage
        │
Jobs agendados (pg_cron / GitHub Actions): coleta OSM, dedup, alertas
```

Contrato de cada adaptador de fonte:

```ts
interface SourceAdapter {
  id: string;                         // 'osm', 'wikidata', 'owner', 'booking-link'...
  enabled(): boolean;                 // ligada no painel e com credenciais presentes
  search(area: BBox | Radius, kind: 'accommodation' | 'attraction'): Promise<RawRecord[]>;
}
```

A busca chama os adaptadores com `Promise.allSettled` e timeout por fonte: uma fonte fora do ar vira um registro em `collection_logs` e um aviso na tela, nunca um erro geral.

**Fluxo de busca:** consulta primeiro o **banco** (dados já coletados, índice GiST do PostGIS) → responde rápido → se a região está desatualizada, enfileira uma coleta. Isso respeita os limites das APIs públicas (não consultamos Overpass a cada busca).

**Distâncias:** linha reta calculada no PostGIS (`ST_Distance` em `geography`); distância por estrada calculada sob demanda no OpenRouteService e cacheada. As duas aparecem separadas na interface.

**Confiabilidade:** toda informação guarda `source`, `source_url`, `discovered_at`, `last_checked_at`, `confidence`, `verification_status` (`confirmado_fonte`, `site_oficial`, `publicacao`, `nao_verificado`, `desatualizado`, `indisponivel`, `fonte_inacessivel`).

---

## 4. Tecnologias recomendadas

| Camada | Escolha | Alternativa avaliada | Por quê |
|---|---|---|---|
| Front + backend | **Next.js (App Router) + TypeScript** | Remix, SvelteKit | SSR para SEO das páginas de hospedagem; um só deploy |
| UI | **Tailwind + Radix/shadcn** | MUI | Componentes acessíveis, sem custo de bundle |
| Banco | **Supabase Postgres + PostGIS + pg_trgm** | Neon (sem Auth embutido) | Geo + Auth + RLS + Storage num lugar só |
| Auth | **Supabase Auth** | Auth.js | Já integrado ao RLS |
| Mapa | **MapLibre GL + OpenFreeMap** *(revisto na fase 3)* | Leaflet + tiles OSM | OpenFreeMap: sem chave, sem limite de requisições, uso comercial permitido; os tiles do OSM proíbem uso intenso |
| Geocodificação | **Nominatim** com cache + **Geoapify** de reserva | Google Geocoding | Gratuitos; resultados OSM podem ser guardados |
| Rotas | **OpenRouteService** (chave gratuita) | Demo OSRM (proíbe uso comercial/excessivo) | Cota diária razoável |
| Dados de POIs | **Overpass (OSM) + Wikidata** | Google Places, Foursquare | Gratuitos e armazenáveis |
| IA | **Interface própria**; Gemini free para dev, Claude (pago) se a qualidade exigir | Groq, OpenAI | IA só traduz texto em filtros: chamada barata e trocável |
| E-mail | **Resend** (SMTP do Supabase Auth) | Brevo | O SMTP padrão do Supabase tem limite muito baixo |
| Jobs | **pg_cron** (Supabase) + **GitHub Actions** agendado | Inngest, filas dedicadas | Gratuitos; volume inicial pequeno |
| Hospedagem | **Vercel Hobby** no desenvolvimento → **Cloudflare Workers (OpenNext)** ou **Vercel Pro** ao monetizar | Netlify, Render | Hobby é só uso não comercial |
| Testes | Vitest + Playwright | Jest | Rápidos, padrão com Next |

---

## 5. Limites reais dos serviços gratuitos

| Serviço | Limite do plano gratuito | Pegadinha |
|---|---|---|
| Supabase Free | 500 MB banco, 1 GB arquivos, ~5 GB tráfego, 50 mil usuários ativos/mês, 2 projetos | **Pausa após 7 dias sem atividade** |
| Vercel Hobby | ~100 GB banda, ~1 M invocações/mês | **Proibido uso comercial** (afiliados e anúncios contam) |
| Nominatim público | 1 req/s **somando todos os usuários do app**; User-Agent obrigatório | Desencoraja uso em produção; bloqueio com 403 |
| Geoapify Free | 3.000 créditos/dia, 5 req/s | "Uso comercial limitado" |
| OpenRouteService | Directions 2.000/dia (40/min); Matrix 500/dia; Isochrones 500/dia | 403 ao estourar |
| Overpass API | Sem cota oficial publicada; servidor compartilhado | Consultar por região em lote, nunca a cada busca |
| Google Places | ~10 mil/5 mil/1 mil eventos grátis por SKU/mês | Não pode armazenar os dados |
| Gemini API Free | Cotas variam muito (de ~20 a ~1.500 req/dia conforme modelo e data) | Prompts podem ser usados para treino |
| Resend Free | 3.000 e-mails/mês, 100/dia, 1 domínio | Para de enviar ao estourar |
| GitHub Actions | Gratuito em repositório público; 2.000 min/mês em privado | — |

---

## 6. Custos estimados

| Etapa | Custo mensal |
|---|---|
| Desenvolvimento e MVP fechado | **R$ 0** |
| Domínio `.com.br` | ~R$ 40/ano (opcional no início) |
| Lançamento público com afiliados | ~US$ 20–25/mês (Vercel Pro **ou** Supabase Pro), ou R$ 0 se migrar para Cloudflare Workers |
| IA paga (se Gemini free não bastar) | proporcional ao uso; medido na fase 6 antes de decidir |
| Crescimento | Supabase Pro US$ 25/projeto (8 GB banco, sem pausa) |

Valores em dólar são aproximados e serão reconferidos antes de qualquer contratação.

---

## 7. Integrações possíveis — o que depende de você

| Integração | Precisa de | Quando |
|---|---|---|
| Supabase | Conta (gratuita) | Fase 2 |
| GitHub | Conta + decidir repositório público/privado | Fase 2 |
| Vercel ou Cloudflare | Conta (gratuita) | Fase 2 |
| Geoapify, OpenRouteService | Cadastro e chave gratuitos | Fase 3 |
| Resend | Conta + domínio próprio | Fase 7 |
| Gemini / Claude API | Chave de API | Fase 6 |
| Booking afiliados (links) | Cadastro no programa de afiliados | Fase 9 |
| Decolar (Awin) | **CNPJ** | Fase 9 |
| Booking Demand API / Expedia Rapid | Contrato comercial + aprovação | Pós-lançamento |

Não presumo nenhuma dessas contas: cada adaptador fica desligado até a credencial existir, e o painel mostra "aguardando credencial".

---

## 8. Modelo de dados (rascunho — será refinado na fase 2)

Simplificações em relação à lista do requisito, para evitar tabelas sem uso:

- `users` é a tabela do Supabase Auth; `profiles` guarda o resto.
- `locations` vira coluna `geography(Point)` nas próprias tabelas (consulta geo sem JOIN).
- `prices` e `accommodation_offers` se fundem em `accommodation_offers` (oferta = preço + condições + fonte + data); `price_history` guarda as mudanças.
- `accommodation_sources` e `attraction_sources` viram uma tabela `source_records` (registro bruto de cada fonte, ligado à entidade canônica).

Tabelas principais: `profiles`, `accommodations`, `accommodation_types`, `accommodation_offers`, `price_history`, `amenities`, `accommodation_amenities`, `attractions`, `attraction_categories`, `source_records`, `integrations`, `collection_logs`, `duplicate_candidates`, `reviews`, `favorites`, `travel_lists`, `searches`, `saved_searches`, `alerts`, `itineraries`, `itinerary_stops`, `affiliate_clicks`, `advertisers`, `sponsored_listings`, `subscriptions`.

`search_results` não é persistido: resultados são recalculados do banco; `searches` registra a consulta para histórico e estatística.

---

## 9. Deduplicação (comparador)

Pontuação por par de registros próximos (≤ 300 m):

- similaridade de nome (`pg_trgm`) — peso maior;
- distância entre coordenadas;
- telefone normalizado igual;
- domínio do site oficial igual;
- mesmo tipo de acomodação.

| Pontuação | Ação |
|---|---|
| ≥ 0,90 | agrupa automaticamente (reversível) |
| 0,60 – 0,89 | vai para `duplicate_candidates` → revisão no painel |
| < 0,60 | registros separados |

Comparação de ofertas só entre ofertas com mesmas datas e número de hóspedes; taxas e condições exibidas lado a lado.

---

## 10. Monetização sem enganar

- Patrocinado aparece com selo "Patrocinado" e **fora** da ordenação orgânica (bloco separado).
- Ordenar por "menor preço" nunca considera patrocínio.
- Cliques de afiliados registrados em `affiliate_clicks`; conversões só se o parceiro fornecer relatório.

---

## 11. MVP (fases 2 a 5 + parte da 7)

**Dentro:**
1. Busca por cidade, endereço, coordenadas ou clique no mapa, com raio (5–200 km ou personalizado, padrão 50 km).
2. Hospedagens do OSM + cadastradas pelo próprio estabelecimento, com filtros de tipo, comodidades, distância e preço (quando houver preço autorizado).
3. Atrações do OSM + Wikidata, com categorias automáticas pelas tags.
4. Lista, cards e mapa; ordenação por distância, avaliação, preço e relevância.
5. Páginas individuais com fonte, data da última verificação e indicador de confiabilidade.
6. Distância em linha reta e por estrada, separadas.
7. Cadastro, login e favoritos.

**Fora do MVP:** assistente de IA, roteiros, alertas de preço, painel administrativo completo, monetização, comparação de preços entre OTAs (depende de APIs que ainda não temos).

---

## 12. Cronograma (estimativa para 1 pessoa + Claude, meio período)

| Fase | Entrega | Duração |
|---|---|---|
| 2 | Repositório, Supabase, migrations, Auth, layout | 1–2 semanas |
| 3 | Geocodificação, mapa, raio, distâncias | 2 semanas |
| 4 | Hospedagens (OSM + cadastro), dedup, páginas, filtros | 3–4 semanas |
| 5 | Atrações (OSM + Wikidata), categorias, páginas | 2 semanas |
| **MVP** | — | **~2–2,5 meses** |
| 6 | IA (texto → filtros) e roteiros | 3 semanas |
| 7 | Listas, histórico, alertas, roteiros salvos | 2 semanas |
| 8 | Painel administrativo | 2–3 semanas |
| 9 | Afiliados, patrocinados, planos | 2 semanas |
| 10 | Testes completos e publicação | 2 semanas |

---

## 13. Skills para cada necessidade

| Necessidade | Skill |
|---|---|
| Especificação antes de codar | `agent-skills:spec`, `agent-skills:spec-driven-development` |
| Quebrar fases em tarefas | `agent-skills:plan`, `agent-skills:planning-and-task-breakdown` |
| Implementação incremental | `agent-skills:build`, `agent-skills:incremental-implementation` |
| Decisões arquiteturais (ADRs) | `agent-skills:documentation-and-adrs` |
| Desenho de APIs e contratos de adaptadores | `agent-skills:api-and-interface-design` |
| Docs oficiais das tecnologias | `agent-skills:source-driven-development` |
| Interface acessível e responsiva | `agent-skills:frontend-ui-engineering` |
| Testes (TDD, dedup, geo, preços) | `agent-skills:test`, `agent-skills:test-driven-development` |
| Teste no navegador | `agent-skills:browser-testing-with-devtools`, `run` |
| Segurança, LGPD, RLS | `agent-skills:security-and-hardening`, `security-review`, agente `security-auditor` |
| Revisão de código | `agent-skills:review`, `code-review` |
| Logs, monitoramento de coleta | `agent-skills:observability-and-instrumentation` |
| Desempenho | `agent-skills:performance-optimization`, `agent-skills:webperf` |
| CI/CD e jobs agendados | `agent-skills:ci-cd-and-automation` |
| Git e versionamento | `agent-skills:git-workflow-and-versioning` |
| Assistente de IA | `claude-api` (se usar Claude) |
| Gráficos do painel admin | `dataviz` |
| Publicação | `agent-skills:shipping-and-launch`, `agent-skills:ship` |
| Monetização / preço dos planos | `founder-pricing`, `founder-cfo` |

Lacunas (sem skill instalada): Supabase/PostGIS e Next.js. Proposta: buscar com `find-skills` no início da fase 2 e instalar só se a skill vier de fonte confiável.

---

## 14. Decisões validadas (29/10/2026)

1. **CNPJ:** virá no futuro → Decolar/Awin fica para depois dele.
2. **Orçamento:** 100% gratuito até o fim oficial da fase de testes. Vercel Hobby serve enquanto não houver monetização.
3. **Nome provisório:** **PertoDali**.
4. **Repositório:** GitHub **privado** (GitHub Actions limitado a 2.000 min/mês → jobs de coleta preferem `pg_cron`).
5. **Cadastro de estabelecimentos:** entra no MVP como fonte de preços autorizada.
6. **IA:** Gemini API gratuita. Regra: nunca enviar dados pessoais nos prompts.
