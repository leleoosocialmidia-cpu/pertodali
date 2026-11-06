# 002 Melhorias: auditoria visual e proposta de design

Autor: web-designer. Data: 05/11/2026. Etapa: só auditoria e proposta, nenhum arquivo do projeto foi editado.
Base: leitura do código de `src/app/page.tsx`, `src/app/explorar/*`, `src/app/hospedagem/[slug]/page.tsx`, `src/app/atracao/[slug]/page.tsx`, `src/app/roteiro/page.tsx`, `src/app/premium/page.tsx`, `src/app/conta/*`, `src/app/para-estabelecimentos/page.tsx`, `src/components/*`, `src/lib/ui.ts`, `src/app/globals.css` e da constituição.

## Direção visual

O PertoDali é um guia de campo, não um portal de ofertas. A identidade "mata e terra" já em uso fica como está: verde-mata para estrutura e navegação, terracota (amber-700) só para a ação principal e para o preço, neutros de areia e Fraunces nos títulos.
O que falta é ficar seguro de usar no celular: alvos de toque de 44 px, campos com 16 px (sem o zoom automático do iPhone) e um jeito só de mostrar aviso, selo e botão.
A confiança aparece no próprio layout: distância sempre com "linha reta" ou "por estrada" ao lado, fonte e data em selos discretos, patrocinado num bloco próprio e com selo em cada item.
Sem fotos de banco e sem enfeites (brilho, gradiente em texto, emoji). Quem dá a cor são o mapa, as fotos livres e a tipografia.

## Mudanças priorizadas

A ordem é a prioridade. As mudanças 1 a 4 mexem só em arquivos compartilhados ou que não são do desenvolvedor.

### 1. Base de toque e de leitura no celular (todas as telas)
- **Problema:** `btn` e `btnPrimary` usam `py-2 text-sm`, o que dá uns 36 px de altura. `field` usa `text-sm` (14 px), e no iPhone o Safari dá zoom quando um campo menor que 16 px recebe o foco. Isso acontece na busca do Explorar, nos filtros, no roteiro e nos formulários da conta.
- **Mudança** em `src/lib/ui.ts`:
  - `btn` e `btnPrimary`: acrescentar `min-h-11 sm:min-h-10 gap-2`.
  - `field`: trocar `text-sm` por `text-base sm:text-sm` e acrescentar `min-h-11 sm:min-h-10`.
- **Arquivos:** `src/lib/ui.ts`.
- **Risco:** baixo. Os botões ficam um pouco mais altos no celular. O botão "Adicionar" do roteiro passa `min-h-8` pelo className. Como o `min-h-11` é gerado depois no CSS, ele vale e o botão cresce no celular, que é o que se quer. Avisar o desenvolvedor, que está mexendo no roteiro.

### 2. Classes novas de aviso, selo e link de ação (todas as telas)
- **Problema:**
  - O aviso âmbar `rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200` se repete pelo menos 7 vezes (Explorar, hospedagem, roteiro 3 vezes, premium).
  - O selo arredondado (`rounded-full border ... px-3 py-1`) é escrito à mão na home, na hospedagem, no roteiro e nos filtros, cada vez de um jeito.
  - O link de ação verde (`text-emerald-700 underline dark:text-emerald-400`) aparece em mais de 15 lugares.
- **Mudança** em `src/lib/ui.ts`, sem tocar nas classes que já existem:
  - `notice = "rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200"`
  - `chip = "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-zinc-200 bg-white/70 px-3 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300"`
  - `chipOn = "border-emerald-700 bg-emerald-700 text-white dark:border-emerald-600 dark:bg-emerald-700"` (chip de filtro ligado)
  - `actionLink = "font-medium text-emerald-700 underline underline-offset-2 hover:text-emerald-800 dark:text-emerald-400"`
- Aplicar agora só nos arquivos que não são do desenvolvedor (mudanças 4 a 12). Hospedagem e roteiro adotam as classes quando o desenvolvedor passar por eles.
- **Arquivos:** `src/lib/ui.ts`.
- **Risco:** nenhum. São só exportações novas.

### 3. Cabeçalho com alvos de toque reais (todas as telas, no celular)
- **Problema:** abaixo de 400 px, `navLink` usa `px-1 py-2 text-xs`. Os alvos ficam com uns 30x32 px e colados (`gap-0.5`). O botão de tema tem `p-2`, uns 36 px. "Entrar" e o nome da conta também ficam baixos. É a barra mais tocada do site.
- **Mudança** em `src/components/Header.tsx`:
  - `navLink`: `inline-flex min-h-11 items-center rounded-xl px-2 text-sm font-medium ...`. Sai o `text-xs`. Fica `px-2` a partir de 400 px e `sm:px-4`.
  - "Premium" continua escondido abaixo de 340 px, como hoje.
  - "Entrar": `${btnPrimary} px-3 sm:px-4`.
  - Link da conta: `${btn} max-w-24 truncate px-3 sm:max-w-36`.
- **Mudança** em `src/components/ThemeToggle.tsx`: `p-2` passa a `inline-flex h-11 w-11 items-center justify-center`.
- **Arquivos:** `src/components/Header.tsx`, `src/components/ThemeToggle.tsx`.
- **Risco:** médio-baixo. Em 320 px a barra fica justa. Testar em 320, 360 e 390 px. Se não couber, o botão de tema vai para o rodapé no celular.

### 4. Início: foco visível na busca e botões no padrão
- **Problema:** o campo da busca principal tem `focus:outline-none` e nenhum anel de foco no lugar. Quem navega pelo teclado não vê onde está (WCAG 2.4.7). O botão "Explorar" e os CTAs "Cadastrar grátis" e "Saiba mais" copiam à mão as classes de `btnPrimary` e `btn`.
- **Mudança** em `src/app/page.tsx`:
  - No `<Form>` da busca: acrescentar `focus-within:border-emerald-600 focus-within:ring-4 focus-within:ring-emerald-600/15`.
  - Botão "Explorar": `${btnPrimary} px-6 py-3 text-base`.
  - Destinos: `${chip} hover:border-emerald-300 hover:text-emerald-800`, sem o `hover:-translate-y-0.5`.
  - CTAs do fim da página: `${btnPrimary} px-5 py-3 text-base` e `${btn} px-5 py-3 text-base`.
- **Arquivos:** `src/app/page.tsx`.
- **Risco:** baixo.

### 5. Explorar: distância identificada em cada resultado (constituição II)
- **Problema:** cada item mostra só "2,3 km". O aviso "Distâncias em linha reta" fica numa frase no topo, longe do número. Quem rola a lista ou usa a visão em cards perde essa informação. A constituição pede a distância "sempre separada e identificada".
- **Mudança** em `src/app/explorar/Explorer.tsx` (`ResultItem`):
  - Distância: `{formatDistance(item.distance_m)} <span className="text-xs text-zinc-500">linha reta</span>`.
  - O resultado por estrada já vem identificado. O botão passa a usar `actionLink` e o texto fica em `text-sm text-zinc-700`.
  - O selo "Em análise" vira `chip` em tons âmbar (`border-amber-200 bg-amber-50 text-amber-900 min-h-6 text-xs`).
- **Arquivos:** `src/app/explorar/Explorer.tsx`.
- **Risco:** baixo. Em telas muito estreitas o nome perde uns 50 px, e o `justify-between` atual já absorve isso.

### 6. Explorar: patrocinado depois da busca e com selo em cada item (constituição V)
- **Problema:** o bloco `Sponsored` aparece antes do formulário de busca, então no celular a primeira coisa na tela é um anúncio. O rótulo é só um texto em caixa alta no topo. Se o bloco quebrar em duas linhas, o segundo item fica sem selo à vista. O visual (`rounded-lg`, borda âmbar forte) também destoa dos outros cartões.
- **Mudança:**
  - `src/app/explorar/page.tsx`: passar `<Sponsored/>` ao `Explorer` como prop `sponsored`, em vez de renderizar antes dele.
  - `src/app/explorar/Explorer.tsx`: renderizar `{sponsored}` logo depois dos filtros e do modo de exibição, antes da seção de resultados.
  - `src/components/Sponsored.tsx`:
    - `aside` com `rounded-2xl border border-amber-200 bg-amber-50/60 p-4`.
    - Título "Patrocinado" em `text-sm font-semibold`, seguido de "Fora da ordem dos resultados" em `text-xs text-zinc-600`, em caixa normal (sai o `uppercase tracking-wide`).
    - Cada item com um `chip` âmbar "Patrocinado" ao lado do nome.
- **Arquivos:** `src/app/explorar/page.tsx`, `src/app/explorar/Explorer.tsx`, `src/components/Sponsored.tsx`.
- **Risco:** baixo. A consulta é a mesma e o patrocínio continua fora da ordenação. Conferir que o `Suspense` continua em volta.

### 7. Explorar no celular: mapa e seletor de exibição
- **Problema:** nas visões "Lista" e "Cards", o mapa de 60vh fica no fim da página no celular, depois de 24 ou mais resultados, e ninguém chega até ele. Os botões Lista/Cards/Mapa têm `py-1.5` (32 px) e ficam num `<nav>`, embora troquem a visão em vez de navegar.
- **Mudança** em `src/app/explorar/Explorer.tsx`:
  - Contêiner do mapa lateral: `hidden lg:block lg:sticky ...`. No celular, o mapa fica na aba "Mapa".
  - Altura do mapa na visão "Mapa": `h-[calc(100dvh-9rem)]`.
  - Seletor: `<div role="group" aria-label="Modo de exibição">` no lugar do `nav`, com botões `min-h-10 px-4`. Abaixo de `sm`, `w-full` no grupo e `flex-1` em cada botão.
- **Arquivos:** `src/app/explorar/Explorer.tsx`.
- **Risco:** médio. Hoje alguém pode estar usando o mapa embaixo da lista no celular. A aba "Mapa" cobre esse uso, mas o testador precisa confirmar que tocar no mapa para escolher o ponto continua funcionando nela.

### 8. Explorar: filtros como chips fáceis de tocar
- **Problema:** os checkboxes de tipo, comodidade e categoria são `label` com `gap-y-1`. Os alvos têm uns 20 px e ficam colados. Com 10 ou mais comodidades, viram um parágrafo difícil de tocar. Os campos de preço abrem o teclado de texto.
- **Mudança** em `src/app/explorar/Explorer.tsx` (`Filters`):
  - Cada `label` vira `${chip} cursor-pointer has-checked:border-emerald-700 has-checked:bg-emerald-50 has-checked:text-emerald-900`. O checkbox fica visível dentro do chip (sem `sr-only`, para o leitor de tela não perder o estado). Grupos com `gap-2`.
  - Campos de preço: `inputMode="numeric"`.
  - Botão "Aplicar": `w-full sm:w-auto`.
  - `summary`: `min-h-11 flex items-center`.
- **Arquivos:** `src/app/explorar/Explorer.tsx`.
- **Risco:** baixo. O `has-checked:` existe no Tailwind 4 e o formulário GET não muda.

### 9. Página de atração alinhada com a de hospedagem
- **Problema:** as duas páginas de lugar parecem de sites diferentes. Na atração:
  - a categoria é texto cinza solto (na hospedagem é selo);
  - as coordenadas cruas (`-22.73912, -45.59100`) aparecem na linha do endereço;
  - a confiabilidade é uma frase longa (na hospedagem são selos);
  - o mapa (`h-72`) não tem borda nem cantos arredondados;
  - o contato é uma lista de links, sem botão de ligar.
- **Mudança** em `src/app/atracao/[slug]/page.tsx`:
  - Categoria: `chip` verde (`bg-emerald-50 text-emerald-800 border-emerald-100`).
  - Endereço sem as coordenadas. Elas vão para uma linha `text-xs text-zinc-500` abaixo do mapa ("Coordenadas: ...").
  - Confiabilidade, verificação e data: `<ul className="flex flex-wrap gap-2">` de `chip`, como na hospedagem.
  - Distância de referência: continua com "em linha reta", agora dentro de um `chip`.
  - Mapa: `h-72 overflow-hidden rounded-2xl border border-zinc-200/80 dark:border-zinc-800` e, a partir de `md`, `md:sticky md:top-20 md:self-start`.
  - Contato: telefone como `${btnPrimary}` "Ligar · número" e site como `${btn}` "Site oficial", iguais aos da hospedagem. Redes sociais continuam como links.
  - Link "Ver hospedagens e atrações perto daqui": `actionLink`.
  - Seção "Fontes": mesmo texto, com `text-zinc-600`, igual à da hospedagem.
- **Arquivos:** `src/app/atracao/[slug]/page.tsx`.
- **Risco:** baixo. Não toca `PlaceMedia.tsx` nem a página de hospedagem.

### 10. Premium: tabela que cabe no celular e preço legível
- **Problema:** a tabela tem `min-w-[32rem]` e obriga a rolar para o lado em 360 px. O CTA principal copia classes à mão. O aviso "Preços previstos..." usa o âmbar escrito à mão.
- **Mudança** em `src/app/premium/page.tsx`:
  - Tirar o `min-w-[32rem]`.
  - Células com `p-3 sm:p-4` e coluna de recurso com `w-1/2`.
  - CTA: `${btnPrimary} mt-4`.
  - Aviso de preços: `notice`.
  - Cartão anual: um `chip` "equivale a R$ X/mês" no lugar da linha solta.
- **Arquivos:** `src/app/premium/page.tsx`.
- **Risco:** baixo. Conferir que os textos longos da coluna "Recurso" quebram bem em 320 px.

### 11. Conta: botões e abas no padrão
- **Problema:** "Sair" usa `rounded-md` e `hover:bg-zinc-100`, fora do padrão `btn`. "Baixar meus dados" e "Cadastrar estabelecimento" são links sublinhados soltos. As sete abas da `SubNav` rolam para o lado no celular sem nenhum sinal de que existem mais.
- **Mudança:**
  - `src/app/conta/page.tsx`:
    - "Sair" passa a `btn`.
    - Os links passam a `actionLink`.
    - A lista "Meus estabelecimentos" ganha `gap-2`, e o estado de moderação vira um `chip` pequeno.
  - `src/components/SubNav.tsx`:
    - `snap-x scroll-px-1` no `nav` e `snap-start min-h-10` nos links.
    - No celular, uma máscara na borda direita indica que há mais abas: `[mask-image:linear-gradient(to_right,black_85%,transparent)] sm:[mask-image:none]`.
- **Arquivos:** `src/app/conta/page.tsx`, `src/components/SubNav.tsx` (o admin também usa a SubNav e ganha o mesmo ajuste).
- **Risco:** baixo. A máscara pode apagar um pouco a aba ativa quando ela é a última da linha. Se incomodar, a correção é rolar a aba ativa para dentro da vista.

### 12. Para estabelecimentos: página fácil de percorrer
- **Problema:** a página é uma parede de texto. Os `h2` forçam `text-xl font-semibold`, o que anula o peso definido para títulos no `globals.css`. Há um único CTA, no meio do texto. O dono de pousada, lendo no celular, não encontra logo os três caminhos: cadastrar, reivindicar e destacar.
- **Mudança** em `src/app/para-estabelecimentos/page.tsx`:
  - As três seções (Cadastro gratuito, Seu lugar já aparece aqui?, Destaque patrocinado) viram `card` numa grade `grid gap-4 md:grid-cols-3`.
  - Cada cartão tem:
    - um número em `font-display text-amber-700` (01, 02, 03, como na home);
    - um `h2 text-2xl` sem `font-semibold`;
    - um CTA no fim: `btnPrimary` "Cadastrar gratuitamente" no primeiro, `btn` "Procurar meu lugar" (para `/explorar`) no segundo e o texto da fase de testes no patrocinado.
  - "Como ganhamos dinheiro" fica abaixo da grade, como texto, com `max-w-2xl`.
  - Os textos continuam os atuais. Se o copywriter quiser títulos mais curtos para os cartões, o layout aceita até 4 palavras por título.
- **Arquivos:** `src/app/para-estabelecimentos/page.tsx`.
- **Risco:** baixo.

## Recomendações para o desenvolvedor (arquivos dele, sem conflito agora)

Para aplicar quando ele já estiver mexendo nesses arquivos:
- **`hospedagem/[slug]/page.tsx`:**
  - A tabela "Preços encontrados" tem 5 colunas e rola para o lado no celular. Abaixo de `sm`, cada oferta pode virar um cartão: fonte e situação no topo, preço grande, condições e data embaixo.
  - Na tabela, os `th` devem receber `scope="col"`.
  - "Ligar" e "Site oficial" podem usar `btnPrimary` e `btn`.
  - Os selos do cabeçalho podem usar `chip`, e os avisos, `notice`.
- **`roteiro/page.tsx`:**
  - Os 3 avisos âmbar podem usar `notice`.
  - Os chips de categoria podem usar `chip` + `chipOn`.
  - Os selects com `min-h-8` passam a `field` (16 px no celular).
  - "remover" e "Limpar roteiro", em vermelho sublinhado, podem ganhar `min-h-10`.

## Fora desta lista (precisa de decisão ou de texto)

- Um "cartão de exemplo" no topo da home, mostrando como é um resultado (distância em linha reta, fonte, data). Seria a peça que mais mostra o diferencial do produto. Precisa de texto do copywriter e do selo "Exemplo ilustrativo", para não parecer um lugar real (constituição II). Fica para a próxima etapa.

## O que NÃO mexer

- A paleta e as escalas redefinidas no `globals.css` (zinc em tons de areia, emerald em verde-mata), o contraste já revisado e o ajuste do `zinc-500` no tema escuro.
- As fontes Fraunces e Plus Jakarta Sans, os pesos de `h1`/`h2` e o `text-wrap: balance`.
- O `:focus-visible` global, o `prefers-reduced-motion`, o link "Pular para o conteúdo" e o script que aplica o tema antes da primeira pintura.
- O rodapé verde-escuro e a faixa de pilares da home, que já têm caráter próprio.
- O `NoPhoto` (ilustração honesta do tipo de lugar, sem fingir que é foto) e a legenda de autor e licença das fotos.
- `PlaceMedia.tsx`, `src/modules/**`, a página de hospedagem e o roteiro, que estão com o desenvolvedor (ver as recomendações acima).
- A ordenação e a lógica do patrocinado: muda só a posição na tela e o selo.
- Nada de foto de banco de imagens, gradiente em texto, brilho ou emoji como ícone.

## Conferência depois da implementação

- Larguras de 320, 360, 390 e 1280 px, nos temas claro e escuro.
- Navegação só pelo teclado na home, no Explorar e na atração.
- Foco nos campos no iPhone (Safari), conferindo que não há zoom.
- Alvos de toque do cabeçalho medidos no DevTools (pelo menos 44 px).
