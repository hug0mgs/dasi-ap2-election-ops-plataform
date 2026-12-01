# Execution issues — MCP stdio incluído como serviço Vercel

## Contexto

- Data: 2026-12-01
- Prompt/sessão: diagnóstico de falha de deploy informada pelo usuário
- SPEC: `SPEC/2026-10-20-mcp-task-server.md`
- Agente: `copilot/model-unavailable`
- Escopo: configuração do serviço MCP no `vercel.json`

---

## ISSUE-001

### Categoria

REPO_DIVERGENCE

### Severidade

blocking

### Etapa

build

### Problema observado

`vercel.json` registrava `mcp-task-server` como serviço Node sem entrypoint.
O pacote implementa transporte MCP stdio, não um servidor HTTP destinado a
ser invocado como serviço da Vercel.

### Evidência

Mensagem do deploy: `Service "mcp-task-server" detected framework "node" in
"packages/mcp-task-server" and must specify an "entrypoint" for runtime "node"`.
`packages/mcp-task-server/src/index.ts` conecta o servidor a
`StdioServerTransport`.

### O que era esperado

A configuração da Vercel deveria incluir apenas serviços compatíveis com o
runtime de deploy pretendido, sem converter implicitamente o processo MCP
stdio em serviço remoto.

### Impacto

O deploy falhava ao tentar configurar o serviço MCP.

### Contorno utilizado

O usuário confirmou manter o MCP stdio local no VS Code e excluí-lo da Vercel.

### Correção estrutural sugerida

Manter `vercel.json` alinhado ao transporte MCP documentado na SPEC; um
transporte remoto exigiria decisão e especificação próprias.

### Estado

partially-resolved

### Decisão e evidência de encerramento

A entrada `mcp-task-server` foi removida de `vercel.json`, preservando as
entradas `api` e `web`. A configuração JSON e a rastreabilidade serão
verificadas localmente; o resultado do próximo deploy ainda precisa confirmar
que o build da Vercel passou.
