# Relato de incidentes e alertas

## Status

`proposed`

## SPEC Gate

`NEW_SPEC`

## Objetivo

Evoluir a Central de Incidentes existente para receber relatos estruturados de múltiplas origens, transformar sinais operacionais em alertas e garantir que a notificação chegue apenas a quem pode agir, sem duplicar o domínio de incidentes.

Esta SPEC é uma extensão de `plugins/monitoring/incidents` (`@eops/plugin-incidents`). O ciclo de vida, SLA, atribuição, escalonamento e timeline já definidos em `SPEC/2026-10-04-incident-response-audit-notifications.md` permanecem válidos e não são reimplementados.

## Escopo

- Entrada idempotente de relatos manuais, por API e por evento de domínio.
- Catálogo de regras de alerta por categoria, severidade, pleito, zona e local.
- Deduplicação de alertas por regra, escopo e janela temporal.
- Acknowledgment e resolução de alertas, com vínculo ao incidente.
- Notificação para usuários elegíveis por permissão e preferência, usando o plugin de notificações.
- Histórico auditável de recebimento, alerta, acknowledgment e resolução.
- Interface de fila de alertas e configuração de regras.

## Fora de escopo

- Criar um segundo plugin ou um segundo modelo `Incident`.
- Substituir o lifecycle, SLA, escalonamento ou fila já existentes.
- Enviar e-mail, SMS, push ou integração com Slack nesta fase. O canal é a notificação interna existente.
- Triagem automática por IA, correlação preditiva ou supressão sem regra explícita.
- Alterar categorias, severidades ou status existentes.
- Criar incidente automaticamente a partir de qualquer evento sem regra ativa e auditada.

## Ownership e fronteiras

- `monitoring/incidents` continua proprietário de `Incident`, `IncidentEvent`, `IncidentAssignment`, `IncidentCategory` e do lifecycle.
- `system/notifications` continua proprietário de `Notification` e preferências.
- `system/audit` continua observando eventos pelo Event Bus.
- O plugin de incidentes pode ler `PollingPlace`, `ElectoralZone` e `Election` por contrato público ou leitura somente-leitura; não escreve nessas tabelas.
- Nenhum outro plugin cria `Incident` diretamente; usa a API pública de intake.

## Modelo de dados

```text
IncidentAlertRule
  id
  name                 String
  active               Boolean @default(true)
  categoryId           String?
  severity             IncidentSeverity?
  electionId           String?
  electoralZoneId      String?
  pollingPlaceId       String?
  condition            Json     // predicado declarativo e validado
  dedupWindowMinutes   Int @default(30)
  notificationEvent    String   // evento catalogado em notifications
  createdById          String
  createdAt
  updatedAt
  @@index([active, categoryId])
  @@index([electionId, electoralZoneId])

IncidentAlert
  id
  ruleId               String
  incidentId           String?
  dedupKey             String
  status               IncidentAlertStatus // OPEN | ACKNOWLEDGED | RESOLVED | SUPPRESSED
  severity             IncidentSeverity
  title                String
  summary              String
  payload              Json?    // sanitizado, sem segredo
  triggeredAt          DateTime @default(now())
  acknowledgedAt       DateTime?
  acknowledgedById     String?
  resolvedAt           DateTime?
  resolvedById         String?
  occurrenceCount      Int @default(1)
  lastOccurredAt       DateTime
  @@unique([ruleId, dedupKey])
  @@index([status, triggeredAt])
  @@index([incidentId])
```

Regras:

- `condition` é um contrato fechado, validado no backend; não é código executável.
- `dedupKey` é derivado de regra + escopo + bucket temporal da janela, não de texto livre. O bucket garante que uma ocorrência após a janela gere novo alerta, em vez de reabrir indefinidamente o mesmo registro.
- `payload` é sanitizado e limitado; não contém credenciais, token ou dados pessoais desnecessários.
- Um alerta pode existir sem incidente; ao abrir incidente, o vínculo é registrado.
- `occurrenceCount` incrementa em ocorrências deduplicadas, sem criar nova linha.

## API

```http
POST   /incidents/intake
GET    /incidents/alerts
GET    /incidents/alerts/:id
POST   /incidents/alerts/:id/acknowledge
POST   /incidents/alerts/:id/resolve
GET    /incidents/alert-rules
POST   /incidents/alert-rules
PATCH  /incidents/alert-rules/:id
DELETE /incidents/alert-rules/:id
```

### `POST /incidents/intake`

Recebe:

```text
source        MANUAL | API | EVENT
externalId    obrigatório para API/EVENT; chave de idempotência
categoryKey   categoria ativa
severity      LOW | MEDIUM | HIGH | CRITICAL
title
description
electionId
electoralZoneId?
pollingPlaceId?
assetId?
occurredAt?
metadata?     objeto sanitizado e limitado
```

Comportamento:

- `source+externalId` é único; repetição retorna o incidente existente com `idempotent: true`.
- Cria `Incident` com status `NEW`, `IncidentEvent` de recebimento e evento `incident.created`.
- Avalia regras ativas; se houver correspondência, cria ou incrementa `IncidentAlert`.
- Nunca cria incidente duplicado por repetição de evento.
- Falha de regra não impede o registro do incidente; o erro fica registrado para operação.

### Alertas

- `GET /incidents/alerts` filtra por status, severidade, regra, período e escopo; paginado.
- `acknowledge` exige `incidents.update`, registra ator e momento, idempotente no estado.
- `resolve` exige `incidents.resolve` ou `incidents.update` conforme decisão; registra ator e motivo.
- Regras exigem `incidents.alerts.manage`.

## Permissões

Reutilizar:

```text
incidents.read
incidents.create
incidents.update
incidents.resolve
```

Adicionar:

```text
incidents.alerts.manage
```

- `incidents.create`: intake manual e por API autorizada.
- `incidents.update`: acknowledgment de alerta.
- `incidents.resolve`: resolução de alerta e de incidente.
- `incidents.alerts.manage`: criar, editar, ativar/desativar regras.

Nenhuma permissão é inferida pelo nome do papel. A autorização é verificada no backend.

## Eventos e auditoria

```text
incident.intake_received
incident.alert_created
incident.alert_acknowledged
incident.alert_resolved
incident.alert_suppressed
incident.alert_rule_created
incident.alert_rule_updated
```

- Eventos contêm `entityId`, `code`, severidade, escopo e ator quando humano.
- Notificações usam o catálogo de eventos do plugin `system/notifications`; a audiência é a interseção de usuário ativo, permissão `incidents.read` e preferência habilitada.
- A auditoria global observa os eventos; nenhum payload sensível é persistido.

## Interface

- `/incidents/alerts`: fila de alertas com filtros, status, severidade, ocorrências e link para o incidente.
- `/incidents/alert-rules`: lista e formulário de regras, com validação de condição, janela e evento de notificação.
- `/incidents/new` continua sendo o intake manual; o formulário pode enviar `source=MANUAL`.
- Ações visíveis conforme permissão e estado; acknowledgment e resolução com confirmação e feedback.
- Estados de loading, erro, vazio e permissão negada explícitos.
- Acessibilidade: teclado, foco visível, rótulos e contraste; não depender apenas de cor.

## Critérios de aceite

1. Repetir o mesmo `source+externalId` não cria segundo incidente e retorna o existente.
2. Um alerta deduplicado incrementa `occurrenceCount` e `lastOccurredAt` sem criar nova linha.
3. Regra inativa não gera alerta; regra ativa gera alerta apenas para o escopo correspondente.
4. Alerta acknowledgment e resolução registram ator, momento e histórico.
5. Notificações chegam apenas a usuários ativos com `incidents.read` e preferência habilitada.
6. Nenhum segredo ou dado pessoal desnecessário aparece em `payload`, evento, auditoria ou resposta.
7. `incidents.alerts.manage` é exigido para regras; `incidents.update` para acknowledgment; `incidents.resolve` para resolução.
8. Falha ao avaliar regra não perde o incidente e fica registrada de forma objetiva.
9. `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` e `npm run db:validate` passam.

## Testes e validação

- Unitários: idempotência, deduplicação, avaliação de condição, mapeamento de severidade, sanitização e permissões.
- Integração: intake real com banco, regra ativa/inativa, alerta, acknowledgment, resolução e notificação.
- E2E: relatar incidente, receber alerta, acknowledger, resolver e conferir histórico; repetir intake e confirmar idempotência.
- Executar `npm run spec:check`, `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run db:validate` e `npm run e2e` quando a infraestrutura estiver disponível.
- Registrar saída real e pendências; não declarar E2E aprovado sem execução.

## Decisões abertas

- Quais condições de regra entram no primeiro incremento.
- Se a resolução de alerta exige `incidents.resolve` ou `incidents.update`.
- Se `source=EVENT` será aberto a qualquer evento do Event Bus ou apenas a uma lista catalogada.
- Política de retenção de alertas resolvidos.
