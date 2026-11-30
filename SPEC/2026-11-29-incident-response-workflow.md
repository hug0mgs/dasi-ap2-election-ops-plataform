# Fluxo de resposta a incidentes

## Status

`proposed`

## SPEC Gate

`NEW_SPEC`

## Objetivo

Adicionar um fluxo de resposta guiado por playbooks ao domínio de incidentes existente, conectando triagem, ações obrigatórias, comunicação, escalonamento e encerramento com evidência auditável. O objetivo é reduzir improviso e garantir que incidentes de maior severidade não sejam fechados sem as ações e comunicações exigidas.

Esta SPEC é uma extensão de `plugins/monitoring/incidents`. O lifecycle, SLA, acknowledgment, escalonamento e fila definidos em `SPEC/2026-10-04-incident-response-audit-notifications.md` permanecem a base e não são substituídos.

## Escopo

- Planos de resposta versionados por categoria, severidade e escopo.
- Passos obrigatórios e opcionais com responsável, prazo e critério de conclusão.
- Ações de resposta por incidente, com status e histórico.
- Registro de comunicações internas e externas relevantes ao incidente.
- Bloqueio de encerramento quando passo obrigatório estiver aberto, salvo justificativa autorizada.
- Vínculo com postmortem para incidentes de alta severidade.
- Interface de execução do plano no detalhe do incidente.

## Fora de escopo

- Criar um segundo plugin de incidentes ou um segundo lifecycle.
- Criar editor visual genérico de workflow, BPMN, Temporal ou BullMQ.
- Enviar e-mail, SMS, Slack ou push; comunicação externa continua registrada, não enviada por este plugin.
- Substituir o plugin de comunicações, postmortems, tarefas ou notificações.
- Automatizar escalonamento por tempo sem decisão explícita de produto.
- Alterar as transições existentes de `IncidentStatus`.

## Ownership e fronteiras

- `monitoring/incidents` é proprietário dos planos, passos, ações, comunicações e vínculo de postmortem.
- `operations/postmortems` continua proprietário do postmortem e da publicação.
- `operations/communications` continua proprietário de comunicados e audiências.
- `operations/tasks` continua proprietário de tarefas operacionais; uma ação de resposta não é uma `Task` e não deve duplicá-la.
- `system/notifications` continua proprietário da entrega de notificações.
- O fluxo lê dados de outros domínios por contrato público ou leitura somente-leitura; não escreve em tabelas alheias.

## Modelo de dados

```text
IncidentResponsePlan
  id
  name                 String
  description          String?
  categoryId           String?
  severity             IncidentSeverity?
  electionId           String?
  active               Boolean @default(true)
  version              Int @default(1)
  createdById          String
  createdAt
  updatedAt
  @@index([active, categoryId, severity])
  @@index([electionId, active])

IncidentResponseStep
  id
  planId               String
  order                Int
  title                String
  description          String?
  required             Boolean @default(true)
  responsiblePermission String? // permissão necessária para concluir
  dueMinutes           Int?
  @@unique([planId, order])
  @@index([planId, order])

IncidentResponseAction
  id
  incidentId           String
  stepId               String?
  title                String
  description          String?
  status               IncidentResponseActionStatus // PENDING | IN_PROGRESS | DONE | SKIPPED
  assigneeId           String?
  dueAt                DateTime?
  completedAt          DateTime?
  completedById        String?
  notes                String?
  createdAt
  updatedAt
  @@unique([incidentId, stepId])
  @@index([incidentId, status])
  @@index([assigneeId, status])

IncidentCommunicationLog
  id
  incidentId           String
  channel              String // INTERNAL | PHONE | RADIO | EMAIL | MEETING | OTHER
  audience             String
  message              String @db.Text
  sentAt               DateTime @default(now())
  sentById             String
  externalReference    String?
  @@index([incidentId, sentAt])
```

Regras:

- Um incidente tem no máximo um plano ativo aplicado por vez; a aplicação gera ações a partir dos passos.
- `@@unique([incidentId, stepId])` impede duplicar ação gerada para o mesmo passo; ações avulsas usam `stepId` nulo.
- Passo obrigatório aberto bloqueia `CLOSED`, salvo justificativa registrada por quem tem `incidents.close`.
- `SKIPPED` exige motivo e permissão de gestão; não conta como concluído para o bloqueio sem justificativa.
- Comunicação registrada é histórica; não é reenvio automático.
- Postmortem é vinculado por ID; o conteúdo permanece no domínio de postmortems.

## API

```http
GET    /incidents/response-plans
POST   /incidents/response-plans
PATCH  /incidents/response-plans/:id
POST   /incidents/:id/response-plan
GET    /incidents/:id/response-plan
POST   /incidents/:id/actions
PATCH  /incidents/:id/actions/:actionId
POST   /incidents/:id/actions/:actionId/complete
POST   /incidents/:id/actions/:actionId/skip
GET    /incidents/:id/communications
POST   /incidents/:id/communications
POST   /incidents/:id/postmortem-link
```

- Aplicar plano exige `incidents.update`; criar/editar plano exige `incidents.response.manage`.
- Concluir ação exige `incidents.update` ou a permissão definida no passo.
- Pular ação obrigatória exige `incidents.response.manage` e motivo.
- Encerrar incidente com pendência obrigatória exige `incidents.close` e justificativa.
- Vincular postmortem exige `incidents.update` e `postmortems.read`; a criação/publicação continua no domínio de postmortems.

## Permissões

Reutilizar:

```text
incidents.read
incidents.update
incidents.assign
incidents.resolve
incidents.close
postmortems.read
```

Adicionar:

```text
incidents.response.manage
```

A autorização é verificada no backend. O frontend apenas oculta ações não permitidas; não é a barreira de segurança.

## Eventos e auditoria

```text
incident.response_started
incident.response_step_completed
incident.response_step_skipped
incident.communication_logged
incident.postmortem_linked
incident.response_plan_created
incident.response_plan_updated
```

- Eventos contêm `entityId`, `code`, plano, passo/ação, ator e motivo quando aplicável.
- Nenhum conteúdo sensível de comunicação é enviado ao Event Bus; o evento referencia o registro.
- A auditoria global observa os eventos; o histórico do incidente permanece imutável.

## Interface

- Detalhe do incidente ganha a seção "Plano de resposta" com progresso, passos, responsáveis, prazos e ações.
- Aplicar plano, concluir, pular e registrar comunicação são ações explícitas com confirmação e feedback.
- Encerramento com pendência obrigatória exibe bloqueio e campo de justificativa quando permitido.
- Link para postmortem quando existir; criação continua no módulo de postmortems.
- Estados de loading, erro, vazio e permissão negada explícitos.
- Acessibilidade: teclado, foco visível, rótulos, contraste e leitura de progresso.

## Critérios de aceite

1. Aplicar um plano gera ações correspondentes aos passos, sem duplicar ações já existentes.
2. Passo obrigatório aberto impede `CLOSED`; a tentativa retorna erro claro.
3. `incidents.close` com justificativa registrada permite encerrar com pendência, e o histórico guarda o motivo.
4. Conclusão e pulo de ação registram ator, momento e motivo.
5. Comunicação registrada aparece no histórico e não é reenviada automaticamente.
6. Vínculo de postmortem referencia um postmortem existente e visível ao ator.
7. Permissões são verificadas no backend para aplicar plano, concluir, pular, comunicar e encerrar.
8. O lifecycle e o SLA existentes não são alterados.
9. `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` e `npm run db:validate` passam.

## Testes e validação

- Unitários: aplicação de plano, geração de ações, bloqueio de encerramento, justificativa, pulo, permissões e eventos.
- Integração: plano real com banco, ações, comunicação, vínculo de postmortem e histórico.
- E2E: abrir incidente, aplicar plano, concluir passos, tentar encerrar com pendência, justificar, encerrar e conferir timeline.
- Executar `npm run spec:check`, `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run db:validate` e `npm run e2e` quando a infraestrutura estiver disponível.
- Registrar saída real e pendências; não declarar E2E aprovado sem execução.

## Decisões abertas

- Quais categorias/severidades exigem plano e postmortem no primeiro incremento.
- Se o plano é aplicado automaticamente na criação do incidente ou por ação do operador.
- Se ações podem ser atribuídas a usuários sem `incidents.assign`.
- Política de versionamento de plano já aplicado a incidentes históricos.
