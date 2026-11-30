# Integração com API externa

## Status

`proposed`

## SPEC Gate

`NEW_SPEC`

## Objetivo

Permitir que a plataforma sincronize dados com uma API externa por meio de um adaptador isolado, com execução controlada, idempotência, rastreabilidade e tratamento explícito de falhas, sem acoplar o domínio operacional ao formato de um fornecedor específico.

O primeiro provedor, seu contrato, autenticação e mapeamento de campos são uma decisão de produto ainda aberta. Esta SPEC define o contrato interno do plugin e os critérios que qualquer adaptador deve cumprir.

## Escopo

- Novo plugin `plugins/integrations/external-api`, package `@eops/plugin-external-api`, rota web `/integrations/external-api`.
- Cadastro de conexões externas com URL base, tipo de autenticação, referência de segredo e estado ativo.
- Execução de sincronização manual e por comando externo documentado.
- Mapeamento explícito entre registros externos e entidades locais.
- Registro de execuções, volumes, erros e idempotência.
- Consulta de status e histórico de sincronizações.
- Adaptador de teste (`mock`) para validar o contrato sem credenciais reais.

## Fora de escopo

- Definir ou inventar o contrato real da API externa antes da decisão do provedor.
- Sincronização bidirecional, webhooks de entrada ou escrita no sistema externo.
- Armazenar segredo em texto puro no banco, log ou resposta de API.
- Criar cópia integral de bases externas, data lake ou ETL genérico.
- Alterar regras de negócio, permissões ou modelos dos domínios de destino.
- Dependência nova de fila, scheduler ou mensageria.

## Ownership e fronteiras

- O plugin `integrations/external-api` é proprietário das conexões, execuções, vínculos de registros e adaptadores.
- Os domínios de destino continuam proprietários de suas entidades. A sincronização usa serviços públicos ou endpoints internos autorizados; não escreve diretamente em tabelas de outro plugin.
- Se o destino for um domínio sem API de escrita adequada, a SPEC de destino deve ser atualizada antes da implementação.
- O plugin não importa `src/` de outro workspace e não expõe segredo em contrato público.

## Modelo de dados

```text
ExternalApiConnection
  id
  key               String @unique
  name              String
  baseUrl           String
  authType          ExternalAuthType // NONE | API_KEY | BEARER | BASIC | OAUTH2
  secretRef         String?          // nome da variável de ambiente, nunca o valor
  adapter           String           // mock | <provider>
  active            Boolean @default(true)
  timeoutMs         Int @default(15000)
  rateLimitPerMinute Int?
  createdAt
  updatedAt
  @@index([active, name])

ExternalSyncRun
  id
  connectionId      String
  status            ExternalSyncStatus // RUNNING | COMPLETED | PARTIAL | FAILED
  startedAt
  finishedAt
  recordsRead       Int @default(0)
  recordsUpserted   Int @default(0)
  recordsFailed     Int @default(0)
  errorSummary      String?
  triggeredById     String?
  @@index([connectionId, startedAt])
  @@index([status, startedAt])

ExternalRecordLink
  id
  connectionId      String
  externalType      String
  externalId        String
  localType         String
  localId           String
  checksum          String?
  lastSyncedAt      DateTime
  @@unique([connectionId, externalType, externalId])
  @@index([localType, localId])
```

Regras:

- `secretRef` referencia uma variável de ambiente; o valor nunca é persistido nem retornado.
- `checksum` permite detectar registro inalterado e evitar escrita desnecessária.
- `ExternalRecordLink` é a chave de idempotência entre origem e destino.
- Nenhum payload bruto é armazenado por padrão; erros guardam apenas resumo sanitizado.

## API

```http
GET    /external-api/connections
POST   /external-api/connections
PATCH  /external-api/connections/:id
POST   /external-api/connections/:id/test
POST   /external-api/connections/:id/sync
GET    /external-api/runs
GET    /external-api/runs/:id
```

- `test`: valida conectividade e autenticação sem persistir dados de negócio.
- `sync`: recebe `mode` (`DRY_RUN` ou `APPLY`), escopo e janela; retorna `runId`.
- `runs`: paginado, filtrável por conexão, status e período.
- `runs/:id`: detalhe com volumes e erro resumido, sem segredo ou payload sensível.

## Sincronização

1. Validar conexão ativa, adaptador, autenticação e permissão.
2. Criar `ExternalSyncRun` com status `RUNNING`.
3. Ler a origem com paginação, timeout, limite de taxa e backoff em erro transitório.
4. Validar e mapear cada registro para o contrato de destino.
5. Em `DRY_RUN`, apenas relatar o que seria feito.
6. Em `APPLY`, aplicar por página em transação idempotente, usando `ExternalRecordLink`.
7. Registrar volumes e status; falha de um registro não pode corromper os anteriores.
8. Em falha total, marcar `FAILED`; em falha parcial, `PARTIAL`, com resumo e possibilidade de reprocessar.

A sincronização não pode:
- duplicar registros em reprocessamento;
- apagar dados locais por ausência no lote externo;
- expor segredo em log, auditoria ou resposta;
- executar sem `integrations.manage`;
- alterar o estado local fora dos serviços públicos do domínio de destino.

## Permissões

Adicionar ao catálogo:

```text
integrations.read     listar conexões, execuções e status
integrations.manage   criar/editar conexão, testar e executar sync
```

A autorização é verificada no backend. `integrations.read` não permite disparar sync nem ver `secretRef` resolvido.

## Eventos e auditoria

```text
integration.connection_created
integration.connection_updated
integration.sync_started
integration.sync_completed
integration.sync_failed
```

- Eventos contêm `connectionId`, `runId`, modo, volumes e status; nunca segredo ou payload pessoal.
- Toda execução registra ator em `triggeredById` quando humana.
- A auditoria global observa os eventos pelo Event Bus, sem lista manual.

## Interface

- Rota `/integrations/external-api`.
- Lista de conexões com estado, adaptador, última execução e ações.
- Formulário de conexão com `secretRef` como nome de variável, não valor.
- Histórico de execuções com status, volumes, duração e erro resumido.
- Ação "Testar conexão" e "Sincronizar" visíveis apenas com `integrations.manage`.
- Estados de loading, erro, vazio e permissão negada explícitos.
- Não exibir segredo, token ou URL com credencial.

## Critérios de aceite

1. O adaptador `mock` permite testar o fluxo completo sem credenciais reais.
2. Repetir a mesma sincronização não duplica registros; o vínculo externo é idempotente.
3. `DRY_RUN` não escreve no destino e relata o que seria alterado.
4. Falha de autenticação, timeout e rate limit são tratados com erro claro e sem vazar segredo.
5. `integrations.manage` é exigido para criar conexão, testar e sincronizar; `integrations.read` basta para consultar.
6. Nenhum segredo é persistido, retornado, logado ou auditado.
7. A sincronização não escreve diretamente em tabelas de outros plugins.
8. O histórico de execuções reflete volumes e status reais.
9. `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` e `npm run db:validate` passam.

## Testes e validação

- Unitários: validação de conexão, mapeamento, idempotência, checksum, paginação, backoff, sanitização de erro e permissões.
- Integração: adaptador mock com banco real, reprocessamento, falha parcial e `DRY_RUN`.
- E2E: criar conexão mock, testar, executar sync, consultar histórico e negar acesso sem permissão.
- Executar `npm run spec:check`, `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run db:validate` e `npm run e2e` quando a infraestrutura estiver disponível.
- Não declarar integração real validada sem contrato e credenciais do provedor.

## Decisões abertas (bloqueantes para implementação real)

- Qual API externa será integrada, qual contrato, autenticação e frequência.
- Quais entidades locais serão destino e qual o mapeamento campo a campo.
- Se a sincronização será apenas de entrada ou também atualizará dados existentes.
- Estratégia de segredo: variável de ambiente por conexão ou cofre externo.
- Política de retenção de execuções e vínculos.
