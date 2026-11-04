# Reivindicar cadastro de hospedagem

Quase todas as hospedagens vieram do OpenStreetMap, sem foto e com poucas informações. Quem pode completar é o responsável pelo lugar, mas hoje ele só consegue criar um cadastro novo (que duplicaria o existente).

## Histórias

1. **Responsável pede o cadastro.** Na página de uma hospedagem publicada e sem dono, um usuário logado informa seu vínculo, um telefone e como confirmar. O pedido fica em análise e ele acompanha em "Minha conta".
2. **Equipe decide.** No painel, o admin vê os pedidos pendentes ao lado do telefone e do site públicos do lugar, confere fora do site e aprova ou recusa com motivo.
3. **Responsável completa.** Aprovado, ele envia fotos e edita telefone, site, descrição, capacidade, comodidades e preço. A varredura semanal não sobrescreve esses dados.

## Regras

- Só hospedagens publicadas, sem dono e não agrupadas podem ser reivindicadas. Atrações ficam de fora: não têm dono no modelo de dados.
- Um pedido pendente por usuário e lugar; no máximo 5 pedidos por usuário em 24 h.
- Aprovar um pedido recusa os outros pendentes do mesmo lugar.
- Telefone e comprovação são apagados quando o pedido é decidido (LGPD: só servem para a análise).
- Edições do responsável aprovado entram no ar sem nova análise, como as fotos já entram; o admin pode despublicar.

## Fora do escopo

Aviso por e-mail (sem SMTP na fase de testes; o aviso vai para as notificações do site), verificação automática, transferência de cadastro já com dono.

## Plano

- **Banco:** tabela `listing_claims` (cliente só lê os próprios pedidos) e função `review_listing_claim`, que decide de forma atômica.
- **Servidor:** `requestClaim` (usuário), `reviewClaim` (admin) e `updateListing` (responsável), gravando com a secret key depois de conferir a permissão.
- **Telas:** `/reivindicar/[slug]`, `/admin/reivindicacoes`, chamada na página da hospedagem, editor do responsável e pedidos em `/conta`.

## Constitution Check

- I. Fontes: "cadastro feito pelo próprio estabelecimento" já é fonte autorizada. OK
- II. Procedência: registro `owner` em `source_records`; preço aparece como informado pelo estabelecimento. OK
- III. Segurança: RLS e teste pgTAP; dados da comprovação apagados após a decisão, incluídos na exportação; nada vai para IA. OK
- IV. Custo zero: sem serviço novo. OK
- V. Monetização: não afeta ordenação. OK
- VI. IA: não participa. OK
- VII. Simplicidade: uma tabela e uma função, ambas usadas nesta feature. OK
