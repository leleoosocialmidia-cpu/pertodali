# Fase 6 — Inteligência artificial (relatório)

Data: 30/10/2026

## 1. O que foi desenvolvido

- **Camada de IA trocável** (`src/modules/ai/provider.ts`): o app só conhece `generateJson`; hoje usa a **Gemini API** (`gemini-3.5-flash-lite`, configurável por `GEMINI_MODEL`) com resposta em JSON validada por esquema. Sem chave, o assistente avisa que está indisponível — nada é simulado.
- **Assistente** `/assistente`, em linguagem natural:
  1. Remove e-mails, telefones e CPFs do texto antes de enviá-lo à IA (LGPD).
  2. A IA converte o pedido em filtros **restritos ao catálogo** (destino, raio, noites, data, hóspedes, orçamento total ou por diária, tipos, comodidades, categorias, preferências). Valores fora do catálogo ou dos limites são descartados por validação.
  3. Geocodifica o destino e faz a **busca real** no banco. Se um filtro zera ou quase zera os resultados, relaxa e avisa.
  4. Calcula o teto por diária e **diz qual premissa usou** ("orçamento total dividido pelas noites…").
  5. A IA escolhe e explica opções **apenas entre os candidatos enviados**. O código descarta ids inventados, apaga motivos que citam preço inexistente nos dados e descarta o resumo se ele citar preço. Nomes, distâncias e preços exibidos vêm sempre do banco.
  6. Mostra "O que entendi", avisos, sugestões com links para as páginas, "Ver tudo no mapa" (abre o /explorar com os filtros) e campo **"Ajustar a pesquisa"**.
- **Gerador de roteiros** `/roteiro` (determinístico e testado, `src/modules/itinerary/plan.ts`): de 1 a 7 dias, saída e volta ao ponto de partida, das 09:00 às 18:00; ordem pelo vizinho mais próximo, com prioridade para lugares conhecidos (Wikipédia/foto); permanência média por tipo de atração; deslocamento estimado (linha reta × 1,4 a 35 km/h, informado na tela); horários e entrada exibidos com "(confirme)"; remove duplicatas de mesmo nome a menos de 500 m. **Editar**: remover paradas e mudar o número de dias. **Compartilhar**: link (Web Share ou copiar). Acesso também por "Montar roteiro a partir daqui" na página da hospedagem.

## 2. Arquivos

Criados: `src/modules/ai/{provider,redact,intent,grounding,assistant,ai.test}.ts`, `src/modules/itinerary/plan{,.test}.ts`, `src/app/assistente/{page,Assistant,actions}.tsx|ts`, `src/app/roteiro/{page,RouteMap,ShareButton}.tsx`, `vitest.config.ts`.
Modificados: `src/components/Header.tsx`, `src/app/page.tsx`, `src/app/hospedagem/[slug]/page.tsx`, `src/app/explorar/Explorer.tsx`, `src/app/privacidade/page.tsx`, `.env.example`.

## 3. Testes realizados

| Teste | Resultado |
|---|---|
| Unitários: validação da intenção (catálogo, limites, resposta quebrada), teto por diária, remoção de dados pessoais, anti-invenção (ids e preços), roteiro (ordem, horários, limite das 18:00, dias seguintes, lugar inalcançável, fator de estrada, prioridade, duplicatas) + anteriores | 64/64 |
| Banco (pgTAP) | 30/30 |
| **IA real** com o exemplo do requisito ("…R$ 1.500 em três dias, pousada tranquila com piscina, atrações naturais…" + um e-mail no texto): entendeu destino, 2 noites, 2 hóspedes, R$ 1.500, pousada, piscina, 9 categorias naturais, "tranquilo/romântico"; teto de R$ 750/diária com a premissa; 3 pousadas e 3 atrações reais (Parque Estadual dos Mananciais, Pedra do Baú, Cachoeira Véu da Noiva); avisos de preço não informado e de coleta em andamento | ok |
| Ajuste "prefiro chalé" → refaz incluindo chalé | ok |
| Pedido sem destino → "Para onde você quer ir?" | ok |
| Roteiro de 3 dias: 13 paradas, Pedra do Baú incluída, sem duplicatas; remover parada some do roteiro | ok |
| Celular 375 px sem rolagem horizontal; `build`, `lint`, `typecheck` | ok |

## 4. Problemas encontrados e resolvidos

- Pedido com piscina trazia só 1 hospedagem (poucas fontes informam comodidades) → completa com as demais e avisa para confirmar.
- Roteiro incluía o mesmo morro duas vezes (OSM com "mirante" e "pico") e deixava de fora a Pedra do Baú → remoção de duplicatas e prioridade para lugares conhecidos.
- Concordância ("Entrada gratuito", "Poucas hospedagem") corrigida.
- Vitest não resolvia o atalho `@/` → `vitest.config.ts`.

## 5. Segurança e privacidade

- A chave da Gemini fica só em `.env.local` (fora do Git) e é usada apenas no servidor.
- Limite de 8 pedidos por hora por visitante no assistente (a cota gratuita da Gemini é pequena).
- A política de privacidade (rascunho) passou a explicar o envio ao Google Gemini e o possível uso para treino no plano gratuito.
- **Recomendação:** a chave foi colada no chat desta sessão. Quando sair da fase de testes, gere uma nova no Google AI Studio e apague a antiga.

## 6. Integrações e limites

| Serviço | Situação | Limite |
|---|---|---|
| Gemini API (gratuita) | **funcionando** | cota diária pequena e variável por modelo (consultar no AI Studio); cada pedido usa 2 chamadas. Ao esgotar, o assistente avisa e sugere a busca |
| Distância por estrada no roteiro | estimada (sem OpenRouteService) | trocar pela rota real quando houver a chave do ORS |

## 7. Limitações conhecidas

- O roteiro não verifica horário de funcionamento automaticamente (o formato do OSM é complexo e muitas vezes falta) — mostra o horário e pede confirmação.
- O orçamento não inclui custos de passeios, alimentação e transporte (não há fonte autorizada desses valores).
- Salvar roteiros na conta fica para a fase 7.

## 8. Próximas tarefas (Fase 7 — usuários)

Favoritos, listas de viagem, histórico de pesquisa, comparações salvas, roteiros salvos, preferências, alertas de preço (com a última atualização dos dados bem visível) e avaliações dos próprios usuários.
