# Fase 3 — Sistema geográfico (relatório)

Data: 30/10/2026

## 1. O que foi desenvolvido

- **Página `/explorar`**: busca por cidade, endereço, bairro ou coordenadas; clique no mapa define o ponto de referência; raio de 5, 10, 25, 50 (padrão), 100, 150, 200 km ou personalizado (até 500 km). O estado fica na URL (`?lat=&lng=&r=&label=`), então toda busca pode ser compartilhada.
- **Mapa** MapLibre GL com tiles OpenFreeMap: círculo do raio, marcador do ponto, hospedagens (azul) e atrações (laranja) com o nome no clique.
- **Geocodificação** (`src/modules/geo/geocode.ts`): Nominatim respeitando a [política de uso](https://operations.osmfoundation.org/policies/nominatim/) — no máximo 1 requisição/s, User-Agent próprio, **sem autocompletar** (busca só ao enviar), resultados guardados por 90 dias em `geocode_cache`. Geoapify entra como reserva se houver `GEOAPIFY_API_KEY`. Coordenadas digitadas são lidas localmente, sem chamar nenhum serviço.
- **Distâncias**: linha reta calculada no PostGIS (`accommodations_nearby`, `attractions_nearby`, com índice GiST); distância por estrada via OpenRouteService sob demanda, com cache — exibidas separadamente.
- **Rate limiting** nas rotas `/api/geo/search` (20/min por IP) e `/api/geo/road` (30/min por IP).
- **Dados de demonstração** em `supabase/seed.sql`, nomes começando com "[Demonstração]", só no banco local.

### Decisão revista
Leaflet + tiles OSM → **MapLibre + OpenFreeMap**: os tiles do OSM proíbem uso intenso; OpenFreeMap não pede chave, não tem limite de requisições e permite uso comercial.

## 2. Arquivos

Criados: `supabase/migrations/20261030000004_geo.sql`, `supabase/tests/geo.test.sql`, `supabase/seed.sql`, `src/modules/geo/{coords,coords.test,geocode,road}.ts`, `src/lib/rate-limit{,.test}.ts`, `src/lib/supabase/admin.ts`, `src/app/api/geo/{search,road}/route.ts`, `src/app/explorar/{page,Explorer}.tsx`, `src/components/MapView.tsx`.
Modificados: `src/app/page.tsx`, `src/components/Header.tsx`, `supabase/tests/rls.test.sql`, `package.json` (maplibre-gl, postinstall), `eslint.config.mjs`, `.gitignore`, `.env.example`, `README.md`, `docs/fase-1-planejamento.md`.

## 3. Testes realizados

| Teste | Resultado |
|---|---|
| Unitários (Vitest): leitura de coordenadas (9 casos), formatação de distância, polígono do raio, rate limit | 20/20 |
| Banco (pgTAP): raio de 50 km inclui as duas próximas em ordem e exclui a de 140 km; 200 km inclui; distância ~1 km correta; registro mesclado oculto; atrações; raio 0 recusado; cache fechado ao público + RLS da fase 2 | 16/16 |
| Nominatim real: "Gramado RS" → 2 resultados; repetição servida do cache em 0,1 s | ok |
| Edge headless: buscar "Gramado RS" → escolher → mapa centraliza | ok |
| Edge headless: clique no mapa → nova busca "Ponto no mapa" | ok |
| Edge headless: São Paulo, raio 10 km → 2 hospedagens e 1 atração (demonstração) | ok |
| Distância por estrada sem chave → aviso claro, sem quebrar | ok |
| Celular 375 px: sem rolagem horizontal | ok |
| `build`, `lint`, `typecheck` | ok |

Observação: o painel de navegador do app estava oculto e não desenha quadros, o que impede o React de revelar conteúdo em streaming; por isso a verificação visual foi feita com Microsoft Edge headless (Playwright).

## 4. Problemas encontrados e resolvidos

- O bundler não emite o *worker* do MapLibre → `postinstall` copia o arquivo para `public/vendor/` e o mapa aponta para ele.
- Clique no mapa antes de o estilo carregar gerava erro → protegido.
- Parâmetros SQL `lat/lng` colidiam com as colunas de retorno → renomeados para `p_lat`, `p_lng`, `p_radius_km`.
- Testes de banco passaram a isolar os dados de demonstração.
- `supabase db reset` apaga as contas locais: a conta de teste da fase 2 precisa ser recriada pelo `/cadastro` quando necessário.

## 5. Integrações que dependem de credenciais

| Integração | Situação | O que fazer |
|---|---|---|
| OpenRouteService (distância por estrada) | **estrutura pronta, sem chave** — mostra "indisponível" | criar conta gratuita em openrouteservice.org e pôr a chave em `OPENROUTESERVICE_API_KEY` |
| Geoapify (reserva de endereços) | **estrutura pronta, sem chave** — sem ela só o Nominatim é usado | criar conta gratuita em geoapify.com e pôr a chave em `GEOAPIFY_API_KEY` |
| Nominatim | funcionando | definir `GEOCODER_USER_AGENT` com um contato seu (a política pede identificação; não pus seu e-mail sem autorização) |

O formato da chamada ao OpenRouteService (`POST /v2/directions/driving-car`, chave no cabeçalho `Authorization`) segue a documentação, mas **só será confirmado na prática quando houver chave**.

## 6. Limites dos serviços usados

| Serviço | Limite | Como o app respeita |
|---|---|---|
| Nominatim | 1 req/s no app todo; sem autocompletar; cache obrigatório | fila com intervalo de 1,1 s, busca só ao enviar, cache de 90 dias |
| OpenFreeMap | sem limite publicado; exige atribuição | atribuição automática no mapa e no rodapé |
| OpenRouteService (quando houver chave) | 2.000 rotas/dia, 40/min | cálculo só ao clicar, cache por par de pontos (~11 m) |
| Geoapify (quando houver chave) | 3.000 créditos/dia | só usado se o Nominatim falhar |

Limitação conhecida: a fila do Nominatim e o rate limit vivem na memória de cada instância do servidor. Com várias instâncias (produção na Vercel) o limite precisa ser coordenado pelo banco — anotado no código como atalho a ser substituído antes do lançamento público.

## 7. Próximas tarefas (Fase 4 — hospedagens)

1. Adaptador OpenStreetMap (Overpass) por região, com coleta em lote agendada e registro em `collection_logs`.
2. Normalização (tipos, comodidades, endereço) e `source_records` com a fonte de cada dado.
3. Deduplicação com pontuação de confiança e fila de revisão.
4. Página individual da hospedagem e filtros (tipo, comodidades, avaliação, preço quando houver).
5. Cadastro de estabelecimentos pelo proprietário (fonte autorizada de preços).
