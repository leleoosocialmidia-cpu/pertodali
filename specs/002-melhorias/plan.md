# Plano 002: melhorias (correções e 3 funcionalidades)

Duas correções e três funcionalidades pequenas, sem serviço novo e sem tabela nova. Só uma migration (função `attractions_nearby`) e nenhuma mudança de RLS.

Antes de escrever código Next.js, ler em `node_modules/next/dist/docs/` os guias de componentes cliente e de `cacheComponents` (o projeto usa Next 16; ver `AGENTS.md`).

## Decisões

### D1. "Mais informações" em hospedagem com responsável

- **Comportamento:** se `owner_id` não for nulo, a seção esconde as etiquetas do OSM que o responsável mantém ou que poderiam contradizê-lo:
  - capacidade: `rooms`, `beds`, `capacity` (o responsável edita `max_guests`);
  - comodidades: `internet_access`, `internet_access:fee`, `air_conditioning`, `swimming_pool`;
  - contato: `email` e `contact:email` (o responsável cuida dos contatos e não tem como corrigir esse e-mail).

  O resto (estrelas, check-in/out, acessibilidade, animais, fumar etc.) continua aparecendo, com a nota "Fonte: OpenStreetMap (não verificado)" que já existe. A descrição do OSM não entra nessa lista: `placeDetails` já não mostra a descrição.
- **Rótulo do que o dono informa:** na caixa de contatos (aside), aparece a linha "Contatos informados pelo estabelecimento" quando há responsável. Sem responsável, a linha diz "Contatos segundo o OpenStreetMap". Hoje telefone e site aparecem sem fonte, o que fere o princípio II.
- **Gatilho `apply_osm_details`: NÃO muda.** `details` é o registro do que o OSM diz, e o responsável não edita esse campo. Se o gatilho deixasse de gravar, `details` ficaria velho e continuaria rotulado como OSM. Filtrar na exibição resolve tudo num ponto só e não precisa de migration nem de pgTAP. O gatilho também já não toca em `phone`, `website` nem `description` (quem protege esses campos é o `ingest` de hospedagens, com `.is("owner_id", null)`).

### D2. Slug duplicado na varredura

A hipótese "mesmo nome gera o mesmo slug" **não bate com o código**. O slug já leva o id do OSM: `${slugify(nome)}-osm-node123` (`src/modules/attractions/ingest.ts:42`). Dois elementos diferentes não chegam ao mesmo slug.

**Causa provável:** atração órfã. Em `ingestAttractions`, o `insert` em `attractions` dá certo e o `insert` em `source_records` falha logo depois (banco ocupado ou tempo esgotado). A varredura (`scripts/sweep.ts:119-134`) então regrava o lote um a um. Como não existe `source_record`, o registro parece novo, o código tenta inserir o mesmo slug e recebe `attractions_slug_key`. Hospedagens não têm esse problema: a deduplicação encontra a órfã (mesmo nome, distância 0) e reaproveita o registro.

**Correção:** no caminho de criação, gravar com `upsert(..., { onConflict: "slug" })` em vez de `insert`. Isso é seguro porque um slug igual só sai do mesmo elemento do OSM: a órfã é reaproveitada e o `source_record` é ligado a ela na mesma execução. Não muda o formato do slug, então os links existentes continuam valendo.

## Funcionalidades: escolhidas e descartadas

| Item | Decisão | Motivo (uma linha) |
|---|---|---|
| Mensagem pronta de cotação | **Escolhida** | Resolve a falta de preço (quase nenhuma hospedagem tem preço autorizado) sem inventar número; custo zero e nada guardado. |
| Selo "preço atualizado" | **Escolhida** | Torna visível a idade do preço e avisa quando está velho; reforça o princípio II com uma função pura. |
| Filtros nas atrações | **Escolhida só "acessível"** | `wheelchair` já está em `details` (OSM) e pode ser filtrado com honestidade; "gratuito" já existe (`gratis` em `/explorar`); "dia de chuva" foi descartado porque não há etiqueta `indoor` gravada, e deduzir pela categoria seria inventar (o filtro de categoria já permite escolher museus). |
| Custo estimado do roteiro | Descartada | `entry_price` quase sempre vazio e preço de hospedagem raro: a soma seria quase toda chute, com alto risco de parecer preço confirmado. |
| Hospedagem patrocinada perto do roteiro | Descartada | Monetização bloqueada até ter hospedagem comercial e CNPJ; o bloco `Sponsored` já existe no Explorar para quando for a hora. |
| Plano B2B para estabelecimentos | Descartada | Exige pagamento, CNPJ e plano comercial (fere o custo zero da fase de testes); a reivindicação grátis já cobre o essencial. |

## Tarefas

### Fase 1: correções

#### T1. Esconder do OSM o que o responsável mantém (S)

- **Arquivos:**
  - `src/lib/place-details.ts`: exportar `OWNER_MANAGED_KEYS` e a função `withoutOwnerManaged(details)`, que devolve uma cópia sem essas chaves;
  - `src/lib/place-details.test.ts`;
  - `src/app/hospedagem/[slug]/page.tsx`: na linha 122, passar `a.owner_id ? withoutOwnerManaged(details) : details`; no aside, uma linha de fonte dos contatos.
- **Não toca** `src/components/PlaceMedia.tsx` nem a migration do gatilho.
- **Pronto quando:**
  - em hospedagem com dono e `details` com `beds`, `swimming_pool`, `email` e `stars`, só "Estrelas" aparece;
  - em hospedagem sem dono, nada muda;
  - o aside mostra a fonte dos contatos;
  - a página de atração (`src/app/atracao/[slug]/page.tsx`) continua igual.
- **Teste:** Vitest em `place-details.test.ts`. A função remove as chaves da lista, mantém as outras e não altera o objeto original.

#### T2. Confirmar a causa do slug duplicado (XS, só leitura)

- **Arquivos:** nenhum.
- **Como fazer:** pegar os 3 ids do log `registro falhou:` (GitHub Actions) e rodar no SQL Editor:

  ```sql
  select a.id, a.slug, s.id as source_id
  from public.attractions a
  left join public.source_records s on s.attraction_id = a.id
  where a.slug like '%-osm-' || '<node123>';
  ```

- **Pronto quando:** cada um dos 3 tem atração com `source_id` nulo, o que confirma D2. Se algum tiver `source_id` preenchido, parar e devolver ao arquiteto antes da T3.

#### T3. Criação idempotente de atração (XS)

- **Arquivos:** `src/modules/attractions/ingest.ts` (linhas 38-47: `insert` vira `upsert` com `onConflict: "slug"`).
- **Pronto quando:**
  - rodar `npx tsx scripts/sweep.ts` (ou o workflow manual) termina sem `attractions_slug_key`;
  - as 3 atrações passam a ter `source_record`;
  - a consulta abaixo devolve 0:

    ```sql
    select count(*) from public.attractions a
    where not exists (select 1 from public.source_records s where s.attraction_id = a.id);
    ```

- **Teste:** não há teste de ingestão hoje, porque o módulo depende do banco. A verificação é a varredura acima e a consulta de órfãs. `npm run typecheck`.

**Checkpoint 1:** `npm run lint`, `npm run typecheck` e `npm test` passam. Conferir à mão uma hospedagem reivindicada e uma sem dono.

### Fase 2: funcionalidades

#### T4. Mensagem pronta de cotação (M)

- **Arquivos:**
  - `src/modules/accommodations/quote.ts` (novo): `quoteMessage({ name, checkIn, checkOut, guests })` e `whatsappUrl(phone, text)`;
  - `src/modules/accommodations/quote.test.ts` (novo);
  - `src/components/QuoteMessage.tsx` (novo, `"use client"`): datas, hóspedes, botões "Copiar" e "Abrir no WhatsApp";
  - `src/app/hospedagem/[slug]/page.tsx`: inserir no aside, abaixo dos contatos.
- **Regras:**
  - o texto é um modelo fixo, sem IA (princípio VI);
  - datas e hóspedes ficam só no navegador: nada é gravado nem enviado ao PertoDali (LGPD);
  - o link `wa.me` só aparece com telefone, com o aviso "se o número atender por WhatsApp";
  - sem telefone, fica só o "Copiar";
  - não mostra preço nenhum.
- **Pronto quando:** a mensagem traz o nome do lugar, as datas em formato brasileiro, o número de noites e o de hóspedes; saída antes da entrada é rejeitada; o número sai normalizado para `55DDDNUMERO`.
- **Teste:** Vitest para:
  - cálculo de noites;
  - datas inválidas;
  - normalização do telefone (com e sem `+55`, com máscara, número curto que deve ser recusado);
  - texto com `encodeURIComponent`.

#### T5. Selo "preço atualizado" (S)

- **Arquivos:**
  - `src/lib/verification.ts`: `priceFreshness(lastCheckedAt, now)` devolve `{ label, stale }`, com label "conferido hoje" ou "conferido há N dias" e `stale` quando passa de 30 dias (constante `STALE_PRICE_DAYS`);
  - `src/lib/verification.test.ts` (novo);
  - `src/app/hospedagem/[slug]/page.tsx`: coluna "Consulta" da tabela e o bloco "A partir de" do aside.
- **Regras:**
  - o selo diz "conferido", nunca "confirmado";
  - preço vencido mostra "pode ter mudado, confirme com o estabelecimento";
  - preço do responsável (`integration_id = "owner"`) aparece como "informado pelo estabelecimento em DD/MM/AAAA".
- **Cuidado com `cacheComponents`:** o "agora" é lido dentro do componente que já é dinâmico (em `Suspense`, lê cookies). Ler o guia antes de usar `Date.now()`.
- **Pronto quando:** cada preço mostra a idade, e preço com mais de 30 dias mostra o aviso.
- **Teste:** Vitest para hoje, 1 dia, 30 e 31 dias e data nula.

#### T6. Filtro "acessível a cadeirantes" nas atrações (M)

- **Arquivos:**
  - `supabase/migrations/20261106000017_attractions_wheelchair.sql` (novo): `drop` e `create` de `attractions_nearby`, com a coluna extra `wheelchair text` (`a.details ->> 'wheelchair'`) e o mesmo corpo de `20261030000006_attractions.sql`;
  - `supabase/tests/geo.test.sql`: atração com `details = '{"wheelchair":"yes"}'` devolve `wheelchair = 'yes'`;
  - `src/app/explorar/page.tsx`: parâmetro `acessivel` no zod e no filtro da linha 137, mais a contagem de atrações com `yes` na área;
  - `src/app/explorar/Explorer.tsx`: caixa "Acessível a cadeirantes (segundo o OpenStreetMap)" ao lado de "Só entrada gratuita", mostrada só quando a área tem atrações marcadas, com a contagem.
- **Regras:**
  - filtra só `wheelchair = yes`;
  - `limited` não entra no filtro, só aparece na página da atração, como já acontece;
  - o rótulo deixa claro que poucos lugares têm a marcação: "sem marcação não quer dizer inacessível".
- **Pronto quando:** em `/explorar?acessivel=1` só aparecem atrações com `yes`; sem marcação na área, a caixa não aparece.
- **Teste:** pgTAP em `geo.test.sql` (`npm run test:db`). Não é mudança de RLS, mas a função é pública e muda de assinatura. Publicar com `npx supabase db push` **antes** do deploy do código.

**Checkpoint 2:** `npm run lint`, `npm run typecheck`, `npm test` e `npm run test:db` passam. Conferir à mão a cotação, o selo e o filtro numa área real. Registrar a entrega em `docs/` (relatório de fase).

## Ordem e paralelismo

- T1, T3 e T4/T5 podem andar em paralelo, mas T1, T4 e T5 mexem em `src/app/hospedagem/[slug]/page.tsx`. Fazer na sequência T1, T5, T4 ou com um único dono do arquivo.
- T2 antes de T3.
- Em T6, a migration vai antes do código.

## Constitution Check

- **I. Fontes:** nada novo; acessibilidade vem do OSM, já autorizado. OK
- **II. Procedência:**
  - T1 tira a contradição e mostra a fonte dos contatos;
  - T4 não mostra preço;
  - T5 deixa visível a idade do preço;
  - T6 rotula a fonte e o limite da marcação.

  OK
- **III. Segurança:** sem RLS nova; T4 não guarda dados pessoais; T6 tem pgTAP. OK
- **IV. Custo zero:** `wa.me` é link comum, sem API e sem serviço novo. OK
- **V. Monetização:** nada entra na ordenação; patrocínio e B2B ficaram de fora. OK
- **VI. IA:** não participa (a cotação é um modelo fixo). OK
- **VII. Simplicidade:** nenhuma tabela nova; uma migration de função; dois módulos pequenos com uso imediato. OK

## Riscos

| Risco | Impacto | Mitigação |
|---|---|---|
| T2 não confirmar órfãs | Médio | Parar e reanalisar antes de mudar o `ingest` |
| Atração órfã cujo nome mudou no OSM gera slug novo e a órfã fica | Baixo | A consulta de órfãs da T3 mostra o caso; limpeza manual pelo Admin |
| Pouquíssimas atrações com `wheelchair` | Baixo | A caixa só aparece quando há marcação, com a contagem |
| WhatsApp em telefone fixo | Baixo | Aviso no botão; "Copiar" sempre disponível |
