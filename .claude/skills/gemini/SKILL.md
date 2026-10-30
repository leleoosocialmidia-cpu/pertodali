---
name: gemini
description: Delegar ao Gemini Pro tarefas de texto autocontidas e fáceis de conferir (rascunhos, traduções, resumos, listas, dados de exemplo, segunda opinião em revisão). Use quando a tarefa não exige editar vários arquivos nem decidir arquitetura, para poupar contexto do Claude.
---

# Delegar ao Gemini

Comando (rodar na raiz do pertodali):

```bash
node scripts/gemini.mjs "instrução completa" caminho/arquivo1 caminho/arquivo2
```

Instrução longa: `... | node scripts/gemini.mjs - arquivo1`. Modelo: `GEMINI_MODEL` (padrão `gemini-2.5-pro`).

## Delegue quando a tarefa for

- Texto de interface, mensagens de erro, copy em pt-BR, traduções.
- Resumo ou explicação de um arquivo grande / documentação de dependência.
- Gerar listas ou dados fictícios (fixtures de teste, casos de borda para um parser).
- Segunda opinião: "revise este arquivo procurando bugs" — trate como sugestão.
- Rascunho de função pequena e isolada com teste que você vai rodar.

## Não delegue

- Mudanças em vários arquivos, migrations, RLS, autenticação, segurança.
- Decisões de arquitetura ou qualquer coisa que dependa do histórico desta conversa.
- Nada com dados pessoais ou segredos (`.env*`, chaves, `seed.sql`): o free tier pode usar prompts para treino. O script recusa esses arquivos, mas não confie só nele.

## Regras

1. O Gemini não vê o projeto: passe na instrução o objetivo, as restrições e o formato de saída esperado, e anexe só os arquivos necessários.
2. A resposta é rascunho. Você (Claude) revisa, aplica com Edit e roda `npm run typecheck` / `npm test` antes de considerar pronto.
3. Se falhar (cota, erro 429, resposta ruim), faça você mesmo; não insista mais de uma vez.
4. Diga ao usuário que a parte X foi feita pelo Gemini.
