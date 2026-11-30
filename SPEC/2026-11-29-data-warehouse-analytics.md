# Data warehouse e análises históricas

## Status

`proposed`

## SPEC Gate

`NEW_SPEC`

## Objetivo

Criar uma camada analítica histórica para consultas consolidadas e comparáveis ao longo do tempo, sem duplicar o domínio transacional e sem transformar o banco operacional em fonte de relatórios pesados.

A camada é uma extensão interna do plugin `plugins/analytics/reports` (`@eops/plugin-reports`), no módulo `warehouse`. Não cria um segundo plugin analítico nem uma cópia integral do banco.

## Escopo

- Modelos Prisma próprios para snapshots agregados e execuções de carga.
- Processo de carga idempotente a partir de dados persistidos nos domínios existentes.
- Consulta histórica por métrica, granularidade e escopo (pleito, zona, local).
- Reprocessamento de janelas para corrigir dados atrasados.
- Registro de execuções, origem, janela, volumes e erros.
- API de status, execução manual e consulta de séries históricas.
- Interface administrativa mínima para acompanhar execuções e disparar recarga autorizada.

## Fora de escopo

- Resultados eleitorais oficiais, votos, candidatos ou partidos: esses dados não existem no modelo atual e não serão inventados.
- Data lake, Spark, Kafka, Airflow, Metabase ou banco analítico externo.
- Scheduler novo. O repositório não possui dependência de agendamento; a execução é manual/administrativa nesta fase, podendo ser acionada por cron externo documentado.
- Substituir as consultas em tempo real de `analytics/reports`.
- Copiar dados pessoais, credenciais, payloads de auditoria ou conteúdo de evidências.
- Criar plugin novo ou alterar o banco operacional de outros domínios.

## Ownership e fronteiras

- `analytics/reports` permanece proprietário das métricas, agregações, SLA, zonas, drill-down, visões e exportações.
- O módulo `warehouse` pertence ao mesmo plugin e pode reutilizar os serviços de agregação, sem importar `src/` de outro workspace.
- A leitura cross-domain usa Prisma somente-leitura com `select` explícito, contratos compartilhados ou endpoints públicos. O warehouse nunca escreve em tabelas de Incident, Task, Asset, Route, Shift, FieldDispatch ou qualquer outro domínio.
- O warehouse não é fonte de verdade operacional; é derivado, reprocessável e descartável.

## Modelo de dados

```text
AnalyticsMetricSnapshot
  id
  metric            String
  granularity       String   // hour | day | week
  bucketStart       DateTime
  bucketEnd         DateTime
  scopeKey          String   // ALL | ELECTION:<id> | ZONE:<id> | PLACE:<id>
  electionId        String?
  electoralZoneId   String?
  pollingPlaceId    String?
  value             Float?
  sampleSize        Int
  source            String   // REPORTS | COMMAND_CENTER | DOMAIN_READ
  computedAt        DateTime
  @@unique([metric, granularity, bucketStart, scopeKey])
  @@index([metric, bucketStart])
  @@index([scopeKey, bucketStart])
  @@index([electionId, bucketStart])

AnalyticsEtlRun
  id
  status            AnalyticsEtlRunStatus // RUNNING | COMPLETED | FAILED | PARTIAL
  windowFrom        DateTime
  windowTo          DateTime
  metrics           String[]
  recordsRead       Int
  recordsWritten    Int
  errorSummary      String?
  triggeredById     String?
  startedAt         DateTime
  finishedAt        DateTime?
  @@index([status, startedAt])
```

Regras:

- `value` é `null` quando não há amostra; `sampleSize` é `0` nesse caso. Nunca inventar `0`.
- `scopeKey` é obrigatório e canônico (`ALL`, `ELECTION:<id>`, `ZONE:<id>` ou `PLACE:<id>`). Ele evita a semântica de `NULL` distinto em chave única do PostgreSQL e garante idempotência por métrica, granularidade, bucket e escopo.
- A chave única garante idempotência por métrica, granularidade, bucket e `scopeKey`.
- `source` identifica a origem lógica, sem copiar payload bruto.
- Nenhum dado pessoal, segredo ou conteúdo de evidência é persistido.

## Processo de carga

1. Receber `windowFrom`, `windowTo`, métricas e escopo opcional.
2. Validar janela máxima de 366 dias, granularidade e métricas do vocabulário `REPORT_METRICS`.
3. Criar `AnalyticsEtlRun` com status `RUNNING`.
4. Para cada métrica e bucket, calcular a partir das fontes existentes, usando os mesmos critérios de `analytics/reports`.
5. Fazer `upsert` idempotente em `AnalyticsMetricSnapshot`.
6. Atualizar a execução com volumes, status e erro resumido.
7. Em falha parcial, manter os snapshots já gravados e registrar `PARTIAL`; a próxima execução reprocessa a janela.

A carga não pode:
- executar duas vezes a mesma janela e duplicar valores;
- contar o mesmo incidente em dois buckets;
- incluir artefatos simulados por padrão;
- alterar o estado dos domínios de origem;
- bloquear a operação por tempo indefinido.

## API

```http
GET  /reports/warehouse/status
POST /reports/warehouse/rebuild
GET  /reports/warehouse/runs
GET  /reports/warehouse/runs/:id
GET  /reports/warehouse/series
```

- `status`: última execução, cobertura por métrica e janela disponível.
- `rebuild`: exige `reports.manage`, recebe janela, métricas e escopo; retorna o `runId`.
- `runs`: paginado, filtrável por status e período.
- `runs/:id`: detalhe e erro resumido, sem payload sensível.
- `series`: mesma semântica de `/reports/timeseries`, com `source=WAREHOUSE`; se não houver snapshot para o bucket, retorna `value=null`/`sampleSize=0` ou o último snapshot disponível conforme decisão explícita da SPEC.

## Permissões

- `reports.read`: consultar status, execuções e séries históricas.
- `reports.manage`: disparar recarga e reprocessar janelas.
- `reports.export`: exportar séries históricas quando a interface oferecer exportação.

Nenhuma permissão nova. A autorização é verificada no backend.

## Eventos e auditoria

```text
analytics.warehouse_run_started
analytics.warehouse_run_completed
analytics.warehouse_run_failed
```

- Eventos contêm `runId`, janela, métricas e volumes; não contêm dados pessoais.
- A execução manual registra ator em `triggeredById`.
- O Event Bus permanece in-process; falhas de entrega não podem corromper os snapshots.

## Interface

- Rota administrativa em `/reports/warehouse` ou seção em `/reports/views`, conforme decisão de produto.
- Exibe última execução, status, janela, volumes, erro resumido e cobertura.
- Ação "Reprocessar janela" visível apenas com `reports.manage`.
- Estados de loading, erro, vazio e permissão negada explícitos.
- Não adicionar biblioteca de gráficos; usar tabelas e componentes de `@eops/ui`.

## Critérios de aceite

1. Uma execução da mesma janela duas vezes não altera valores nem duplica linhas.
2. Métricas sem amostra são persistidas com `value=null` e `sampleSize=0`, e a leitura não as converte em zero.
3. Artefatos simulados ficam fora da carga por padrão; inclusão exige parâmetro explícito e é registrada.
4. A carga não escreve em tabelas de outros domínios e não copia dados pessoais ou segredos.
5. Falha parcial mantém snapshots anteriores íntegros e registra `PARTIAL` com erro resumido.
6. `reports.manage` é exigido para rebuild; `reports.read` é suficiente para status e séries.
7. A janela máxima de 366 dias e o vocabulário de métricas são validados no backend.
8. A interface exibe status real e não inventa cobertura.
9. `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` e `npm run db:validate` passam.

## Testes e validação

- Unitários: idempotência, cálculo de buckets, validação de janela/métrica, `null`/`sampleSize`, falha parcial e permissões.
- Integração: carga real com banco semeado, reprocessamento, unique constraint e leitura de séries.
- E2E: disparar rebuild autorizado, acompanhar execução e consultar série; negar rebuild sem permissão.
- Executar `npm run spec:check`, `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run db:validate` e `npm run e2e` quando a infraestrutura estiver disponível.
- Registrar saída real; não declarar sucesso sem execução.

## Decisões abertas

- Granularidade inicial (hora/dia/semana) e período de retenção.
- Se a série histórica deve preencher buckets sem snapshot com `null` ou repetir o último valor conhecido.
- Se o rebuild será síncrono com limite de janela ou assíncrono com acompanhamento por `runId`.
- Nome final da rota e posição na navegação.
