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

resolved

### Decisão e evidência de encerramento

Registro inicial: após a remoção da entrada MCP, a configuração JSON e a
rastreabilidade ainda precisavam de validação local, e o próximo deploy
precisava confirmar que o build da Vercel passava.

Encerramento: a entrada `mcp-task-server` foi removida de `vercel.json`,
preservando as entradas `api` e `web`. O log do deploy do commit `98f1a5a`
confirmou dois serviços, `Build Completed` e `Deployment completed`, sem
tentar criar o serviço MCP. A configuração JSON e a rastreabilidade também
passaram nas verificações locais.

---

## ISSUE-002

### Categoria

DEPENDENCY

### Severidade

non-blocking

### Etapa

build

### Problema observado

`apps/api/src/app.module.ts` importa `@eops/plugin-external-api/server`, mas
`apps/api/package.json` não declarava o workspace como dependência direta. O
link de workspace na instalação raiz permitia o typecheck local, mas não
garantia que o empacotamento remoto do serviço incluísse o plugin.

### Evidência

O log Vercel do commit `98f1a5a` registrou `UNRESOLVED_IMPORT` para
`@eops/plugin-external-api/server`; a implantação terminou, portanto o aviso
não foi fatal nessa execução. Depois da correção, o comando abaixo confirmou
a dependência direta:

```powershell
npm ls --workspace=@eops/api @eops/plugin-external-api --depth=0
```

### O que era esperado

Cada workspace importado pelo composition root deveria estar declarado em
`apps/api/package.json` e no lockfile.

### Impacto

A composição remota podia externalizar o módulo sem garantir sua inclusão no
artefato de runtime.

### Contorno utilizado

A dependência direta foi declarada e o lockfile foi sincronizado com os
manifests dos workspaces.

### Correção estrutural sugerida

Manter o conjunto de imports públicos da API sincronizado com suas
dependências de workspace e revalidar a inicialização após novo deploy.

### Estado

partially-resolved

### Decisão e evidência de encerramento

`@eops/plugin-external-api` foi adicionado a `apps/api/package.json` e ao
`package-lock.json`; `npm ls` e o typecheck da API passaram. A confirmação de
runtime depende do próximo deploy. Os avisos de imports já declarados podem
continuar como externalizações do empacotador e não significam, por si sós,
falha de build.
