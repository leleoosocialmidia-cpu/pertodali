# Fase 5 — Explorador turístico (relatório)

Data: 30/10/2026

## 1. O que foi desenvolvido

- **Coleta de atrações no OpenStreetMap** (`src/integrations/osm/attractions.ts`), na mesma fila por células das hospedagens: cachoeiras, praias, picos, grutas, nascentes, trilhas (rotas de caminhada), mirantes, museus, galerias, parques temáticos e aquáticos, zoológicos, parques urbanos e naturais, áreas protegidas, monumentos, sítios históricos, centros culturais e teatros. Restaurantes, bares e templos entram só quando têm Wikidata (relevância turística) — sem isso uma capital traria milhares de registros por célula e estouraria o banco gratuito.
- **Categorização automática** por regras sobre as tags (ex.: `man_made=monument` → Monumento; qualquer `historic=*` → Turismo histórico). **Categorias dinâmicas**: o filtro mostra só as categorias que existem na área pesquisada, com contagem.
- **Enriquecimento Wikimedia** (`src/integrations/wikidata/`): para atrações com Wikidata, busca descrição (Wikipédia pt > Wikidata > OSM), site oficial e foto do Wikimedia Commons. **Só fotos com licença livre que permite uso comercial** (CC0, CC BY, CC BY-SA, domínio público — NC/ND recusadas), sempre exibidas com autor, licença e link. Lotes de até 50, pausa entre chamadas, novas tentativas em 429/503 respeitando `Retry-After`.
- **Filtros no /explorar**: categorias de atração, "só entrada gratuita"; ordenação por distância, avaliação, relevância (com Wikipédia/foto primeiro) e mais recentes; cards com foto.
- **Página da atração** `/atracao/[slug]`: categoria, endereço e coordenadas, **distância do ponto de referência da busca**, foto com crédito, descrição com a fonte, horários (traduzidos do formato OSM), entrada, avaliações, contato, site, redes, mapa, link para hospedagens próximas e a lista de fontes (OSM, Wikidata, Wikipédia, Commons) com datas. Dados colaborativos aparecem marcados "(não verificado)".

## 2. Arquivos

Criados: `supabase/migrations/20261030000006_attractions.sql`, `src/integrations/osm/attractions{,.test}.ts`, `src/integrations/wikidata/wikimedia{,.test}.ts`, `src/modules/attractions/{ingest,enrich}.ts`, `src/app/atracao/[slug]/page.tsx`.
Modificados: `src/integrations/types.ts`, `src/modules/collection/collect.ts` (coleta genérica por tipo), `src/app/api/cron/collect/route.ts` (`tipo=hospedagens|atracoes|todos`), `src/app/explorar/{page,Explorer}.tsx`, `src/modules/accommodations/sort.ts`, `src/modules/geo/coords{,.test}.ts` (haversine, horários).

## 3. Testes realizados

| Teste | Resultado |
|---|---|
| Unitários: categorização (13 casos), normalização, licenças livres (aceita CC BY/SA/CC0/PD, recusa NC/ND/fair use), limpeza de HTML do autor, haversine, horários + anteriores | 53/53 |
| Banco (pgTAP) — todos os anteriores | 30/30 |
| Coleta real Rio de Janeiro (1 célula): 1.127 atrações; 337 com Wikidata, todas enriquecidas; 217 com foto livre; 194 com texto da Wikipédia | ok |
| Coleta automática pela página em Campos do Jordão: resultados chegando em segundo plano até "pronto" (70 atrações, 10 categorias) | ok |
| Edge headless: Rio 3 km → 125 atrações; categorias dinâmicas; só mirantes (6); mirantes gratuitos (0 — nenhum tem `fee=no` no OSM); cards com fotos | ok |
| Edge headless: Cristo Redentor → 5 m do ponto de referência, foto "Arne Müseler · CC BY-SA 3.0 de", descrição "Wikipédia (CC BY-SA 4.0)", 4 fontes listadas | ok |
| `build`, `lint`, `typecheck` | ok |

## 4. Problemas encontrados e resolvidos

- **Licença**: a primeira versão aceitaria fotos "CC BY-NC" (uso não comercial), incompatíveis com um site que vai ter receita — o teste pegou e a regra foi corrigida.
- **Wikipédia 429**: o enriquecimento estourou o limite de requisições; agora há pausa, chamadas em sequência e novas tentativas com espera.
- **Cristo Redentor como "Outro"**: as tags eram `tourism=attraction` + `man_made=monument`; regras ampliadas (monumentos, qualquer `historic`, centros culturais). "Outro" caiu de 65 para 42 no Rio.

## 5. Limitações conhecidas

- **Eventos e festivais**: não há fonte aberta e estruturada no OSM/Wikidata para agenda de eventos; ficam para uma integração futura (ex.: portais de turismo municipais/estaduais com dados abertos), a pesquisar.
- **Avaliações**: nenhuma fonte gratuita e autorizada fornece notas; ficarão com as avaliações dos próprios usuários (fase 7) — por isso "Sem avaliações ainda".
- **Horários e preços de entrada**: vêm do OSM (colaborativo) e muitas vezes não existem; a página orienta confirmar com o local.
- **Sem deduplicação de atrações** entre fontes (hoje só existe uma) — anotado no código.
- Fotos são carregadas direto do Wikimedia (sem cópia), dentro dos termos de uso.

## 6. Limites dos serviços usados

| Serviço | Limite / etiqueta | Uso |
|---|---|---|
| Overpass | ~10 mil consultas/dia | +1 consulta por célula para atrações |
| Wikidata / Wikipédia / Commons | User-Agent identificado; sem cota fixa, 429 em excesso | até 600 atrações enriquecidas por execução, lotes de 50/20, pausa de 0,5 s |
| Supabase Free (500 MB) | — | ~1.300 atrações + ~200 hospedagens no teste; o JSON bruto da fonte é o maior consumo — revisar retenção na fase 10 |

## 7. Próximas tarefas (Fase 6 — inteligência artificial)

1. Interface de IA trocável; Gemini API gratuita (precisa de chave — **pendente**).
2. Interpretar pedidos em linguagem natural → filtros estruturados (local, raio, datas, orçamento, tipo, comodidades, categorias de atração), validados por esquema.
3. Executar a busca real e explicar as recomendações citando só registros existentes.
4. Gerador de roteiros de 1+ dias com distâncias, horários e orçamento.
