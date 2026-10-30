# Fase 4 — Hospedagens (relatório)

Data: 30/10/2026

## 1. O que foi desenvolvido

- **Fonte OpenStreetMap** (`src/integrations/osm/`): consulta Overpass por célula de 0,25° (~28 km) para hotéis, pousadas, hostels, motéis, apartamentos, chalés, campings, áreas de trailer e cabanas. Normaliza tipo (pela tag e pelo nome: "Resort", "Hotel Fazenda", "Chalés"…), endereço, UF, telefone, site, redes sociais e comodidades (piscina, Wi-Fi, estacionamento, café da manhã, ar-condicionado, aceita animais). Registros sem nome são descartados.
- **Coleta sob demanda**: ao buscar uma região ainda não coletada (ou com dados de mais de 30 dias), a página responde na hora e coleta até 4 células em segundo plano (`after()`); a interface avisa "Coletando dados desta região". Reserva atômica de células evita coleta duplicada. Cada execução fica em `collection_logs`; uma fonte com erro não interrompe as outras.
- **Rota de coleta agendada** `GET /api/cron/collect?at=lat,lng&r=km&cells=n`, protegida por `CRON_SECRET`.
- **Deduplicação** (`src/modules/accommodations/dedup.ts`): nome (trigram sem acento), distância, telefone e domínio do site. ≥ 0,90 agrupa automaticamente; 0,60–0,89 cria separado e envia para revisão (`duplicate_candidates`); abaixo disso, separado.
- **Busca com filtros**: tipo, comodidades, avaliação mínima, diária mínima/máxima. Ordenação: menor distância, menor preço, melhor avaliação, custo-benefício, mais relevantes, mais recentes (sem o dado, o item vai para o fim — nunca vira zero). Exibição em **lista, cards ou só mapa**.
- **Página da hospedagem** `/hospedagem/[slug]`: tipo, endereço, confiabilidade e status de verificação, data da última consulta, comodidades, contato, site, redes, mapa, link "explorar arredores", tabela de preços por fonte (preço, base, condições, situação, data) e lista de fontes com link para o registro original. Sem preço autorizado, diz isso — nunca estima. Links de busca comuns (Booking, Google) marcados como "sem preço consultado por nós".
- **Cadastro pelo estabelecimento** `/anunciar` (exige login): nome, tipo, endereço (geocodificado) ou coordenadas, contato, descrição, capacidade, comodidades, diária e condições. Nasce **em análise**, visível só para o dono até aprovação; aparece em "Meus estabelecimentos" na conta.

## 2. Arquivos

Criados: `supabase/migrations/20261030000005_accommodations.sql`, `supabase/tests/owner.test.sql`, `src/integrations/{types.ts, osm/normalize.ts, osm/normalize.test.ts, osm/overpass.ts}`, `src/modules/accommodations/{dedup,dedup.test,ingest,sort,sort.test,owner-actions}.ts`, `src/modules/collection/{cells,cells.test,collect}.ts`, `src/app/api/cron/collect/route.ts`, `src/app/hospedagem/[slug]/page.tsx`, `src/app/anunciar/{page,ListingForm}.tsx`, `src/components/PlaceMap.tsx`, `src/lib/{format,verification}.ts`.
Modificados: `src/app/explorar/{page,Explorer}.tsx`, `src/app/conta/page.tsx`, `src/app/page.tsx`, `src/proxy.ts`, `src/lib/supabase/server.ts`, `src/lib/auth/user.ts`, `supabase/tests/rls.test.sql`, `.env.example`.

## 3. Testes realizados

| Teste | Resultado |
|---|---|
| Unitários: normalização OSM (tipos, UF, comodidades, descarte), deduplicação (6 cenários), células, ordenações | 34/34 |
| Banco: filtros de tipo/comodidade/avaliação/preço, menor diária; dono cadastra só como pendente, não publica sozinho, não altera verificação, informa preço só da própria hospedagem; pendente invisível a outros usuários e à busca pública; público não reserva coleta; + testes anteriores | 30/30 |
| Coleta real (Campos do Jordão, 4 células): 187 hospedagens, 105 a até 10 km | ok |
| Deduplicação real: "Pousada Vila Agi" × "Pousadas Villa Agi" (3 m) e "Hotel Estoril" × "Hotel Estoril II" foram para revisão, nada agrupado sem certeza | ok |
| Edge headless: filtro só pousadas (48), só campings (8), modo cards, página individual com fonte e sem preço inventado | ok |
| Edge headless: `/anunciar` sem login → `/entrar`; cadastro → página "em análise" com R$ 320,00 "Cadastro do estabelecimento"; visitante não vê o cadastro pendente | ok |
| `build`, `lint`, `typecheck` | ok |

## 4. Problemas encontrados e resolvidos

- **Bug de segurança/consistência**: o gatilho de histórico de preço rodava com a permissão de quem alterava a oferta; o dono não conseguia salvar preço. Agora o histórico é gravado pelo sistema (`security definer`).
- Coordenadas chegavam em binário pela API → colunas `lat`/`lng` geradas no banco.
- Aviso do Next 16 sobre `Date.now()` em páginas novas → `connection()` passou para o cliente Supabase do servidor, cobrindo todas as páginas.
- Overpass respondeu 504 (sobrecarga) na primeira tentativa; a célula ficou como "erro" e foi coletada com sucesso na tentativa seguinte (até 5 tentativas).

## 5. Pendências e dependências

| Item | Situação |
|---|---|
| Aprovar cadastros de estabelecimentos e revisar duplicidades | **sem tela ainda** — painel administrativo na fase 8. Até lá, aprovação manual no banco |
| Coleta agendada automática | rota pronta; o agendamento (Vercel Cron ou GitHub Actions) depende do deploy. O Vercel Hobby só permite cron diário |
| Booking/Decolar com preço | continuam dependendo de afiliação/CNPJ; hoje só links de busca comuns |
| Fotos | nenhuma exibida: OSM raramente tem e não reproduzimos fotos sem licença. Upload pelo dono pode entrar com a fase 7/8 |

## 6. Limites dos serviços usados

| Serviço | Limite | Uso atual |
|---|---|---|
| Overpass (público) | ~10 mil consultas e 1 GB por dia; 429/504 sob carga | 1 consulta por célula, no máximo 4 por busca, recoleta a cada 30 dias |
| Supabase Free | 500 MB | ~190 hospedagens ≈ poucos MB (inclui o JSON bruto da fonte). Monitorar ao coletar regiões grandes |
| Vercel Hobby | `after()` limitado ao tempo máximo da função | 4 células ≈ 50 s; se estourar, as restantes ficam para a próxima busca |

Limitação conhecida: a ingestão faz algumas consultas por registro (marcado no código); se a coleta ficar lenta em cidades grandes, trocar por gravação em lote.

## 7. Próximas tarefas (Fase 5 — explorador turístico)

1. Coleta de atrações no OSM (cachoeiras, mirantes, praias, trilhas, museus, monumentos, igrejas, parques, restaurantes…) com categorização automática pelas tags.
2. Enriquecimento com Wikidata/Wikipedia (descrição e fotos com licença livre, com atribuição).
3. Página individual da atração (horários, entrada, contato, fonte, data da verificação, confirmado × não verificado).
4. Filtros por categoria e ordenação no `/explorar`.
