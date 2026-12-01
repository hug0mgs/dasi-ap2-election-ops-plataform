# Execution issues — inicialização de @eops/shared na Vercel

## ISSUE-001

- Categoria: DEPENDENCY
- Severidade: blocking
- Etapa: runtime após deploy
- Estado: partially-resolved
- Agente: codex/model-unavailable

Após habilitar `NODE_OPTIONS=--experimental-require-module`, a API passou a falhar com `ReferenceError: init_auth is not defined` no arquivo gerado `packages/shared/src/index.cjs`, com o runtime do Rolldown na pilha.

Os serviços de análise e de integridade de urnas passaram a importar as mesmas funções pelos submódulos públicos de `@eops/shared`. A busca nos módulos de servidor confirmou a ausência de imports pelo índice geral. A causa interna do código gerado não foi confirmada. O próximo deploy precisa verificar o carregamento da API em `/api/health`.
