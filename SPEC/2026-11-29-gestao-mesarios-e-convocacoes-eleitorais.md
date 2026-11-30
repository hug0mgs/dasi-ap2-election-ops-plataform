# Gestão de mesários, convocações e treinamentos eleitorais

## Status

`proposed`

## SPEC Gate

`NEW_SPEC`

## Objetivo

Gerenciar a força de trabalho cidadã das seções eleitorais: mesários, presidentes de mesa, secretários e administradores de prédio. O domínio cobre convocação, confirmação, dispensa, treinamento, composição da mesa, check-in de comparecimento e emissão de certidões.

O domínio responde "quem foi convocado, quem confirmou, quem está apto, quem compareceu e qual a composição de cada seção".

## Escopo

- Novo plugin `plugins/operations/poll-workers`, package `@eops/plugin-poll-workers`, rota web `/poll-workers`, API `/poll-workers`.
- Cadastro de mesários e convocados, vinculados a pleito, zona e seção.
- Convocação, confirmação, dispensa e substituição.
- Trilhas de capacitação e registro de conclusão.
- Composição da mesa receptora por função.
- Check-in de comparecimento no dia da eleição.
- Detecção de ausência e acionamento de reserva.
- Certidões e relatórios de comparecimento.
- Histórico e eventos de domínio.

## Fora de escopo

- Cadastro de eleitores, título eleitoral, biometria ou base oficial do TSE.
- Cadastro de pleito, zona, local ou seção; isso pertence aos plugins de estrutura eleitoral.
- Usuários da plataforma, autenticação e perfis; isso pertence a `system/access-control`.
- Equipes de campo operacionais; isso pertence a `operations/field-teams`.
- Pagamento, folha, financeiro ou cálculo de remuneração.
- Penalidade eleitoral automática; o relatório identifica faltosos, a decisão é humana.
- Envio real de carta, e-mail ou SMS; o plugin registra a convocação e pode emitir documento.
- Armazenamento de documento pessoal binário; usa vínculo opaco ao domínio de evidências.

## Ownership e fronteiras

- `elections`, `electoral-zones`, `polling-places` e `polling-sections` são proprietários da estrutura.
- `field-teams` é proprietário de equipes operacionais de campo, escalas e alocações; um mesário não é automaticamente membro de equipe de campo.
- `access-control` é proprietário de usuários da plataforma; um mesário pode existir sem login.
- `documents-evidence` é proprietário de arquivos e storage; o plugin guarda apenas vínculo e metadados.
- `poll-workers` é proprietário de mesários, convocações, dispensas, treinamentos, composição, check-in e certidões.
- Nenhum plugin importa `src/` de outro workspace.

## Vocabulário e lifecycle

- **mesário:** pessoa convocada para atuar em seção, com ou sem usuário na plataforma.
- **convocação:** designação para pleito, zona, seção e função.
- **dispensa:** decisão formal que libera o convocado.
- **treinamento:** capacitação obrigatória ou complementar.
- **composição:** conjunto de funções da mesa receptora.
- **check-in:** registro de comparecimento no dia da eleição.

```text
DRAFT → SUMMONED → CONFIRMED → CHECKED_IN → COMPLETED
   └────────────→ DISPENSED
   └────────────→ NO_SHOW
```

Regras:

1. `SUMMONED` exige pleito, zona, seção e função.
2. `CONFIRMED` exige aceite do convocado ou registro autorizado.
3. `DISPENSED` exige motivo e decisão formal.
4. `CHECKED_IN` só é permitido no dia da eleição e na seção designada.
5. `NO_SHOW` é derivado da ausência de check-in após o horário limite.
6. `COMPLETED` encerra a participação e permite certidão.
7. Transições fora da tabela são rejeitadas no backend.

## Modelo de dados

```text
PollWorker
  id
  electionId          String
  electoralZoneId     String
  fullName            String
  document            String? // dado pessoal restrito
  email               String?
  phone               String?
  notes               String?
  status              PollWorkerStatus @default(ACTIVE)
  createdAt
  updatedAt
  @@index([electionId, electoralZoneId])
  @@index([fullName])

PollWorkerSummons
  id
  pollWorkerId        String
  electionId          String
  electoralZoneId     String
  pollingPlaceId      String
  pollingSectionId    String
  role                PollWorkerRole // PRESIDENT | FIRST_MEMBER | SECOND_MEMBER | FIRST_SECRETARY | BUILDING_ADMIN
  status              PollWorkerSummonsStatus @default(SUMMONED)
  summonedAt          DateTime @default(now())
  confirmedAt         DateTime?
  dispensedAt         DateTime?
  dispenseReason      String?
  checkedInAt         DateTime?
  completedAt         DateTime?
  @@unique([pollWorkerId, electionId, pollingSectionId, role])
  @@index([pollingSectionId, status])
  @@index([electionId, status])

PollWorkerDismissal
  id
  summonsId           String
  reason              String @db.Text
  decision            String // APPROVED | REJECTED
  decidedById         String
  decidedAt           DateTime
  documentEvidenceId  String?
  @@index([summonsId])

PollWorkerTraining
  id
  electionId          String
  title               String
  description         String?
  required            Boolean @default(true)
  hours               Int?
  active              Boolean @default(true)
  @@index([electionId, active])

PollWorkerTrainingRecord
  id
  pollWorkerId        String
  trainingId          String
  status              PollWorkerTrainingStatus // PENDING | COMPLETED | FAILED | WAIVED
  score               Decimal? @db.Decimal(5,2)
  completedAt         DateTime?
  recordedById        String?
  notes               String?
  @@unique([pollWorkerId, trainingId])
  @@index([trainingId, status])

PollWorkerCheckIn
  id
  summonsId           String
  method              PollWorkerCheckInMethod // MANUAL | QR | BIOMETRIC
  checkedInAt         DateTime @default(now())
  checkedInById       String?
  notes               String?
  @@unique([summonsId])
  @@index([checkedInAt])
```

Regras:

- `document` é opcional, restrito e nunca retornado em listagens amplas.
- `PollWorker` não exige usuário de plataforma; `pollWorkerId` é a identidade do domínio.
- A composição de uma seção é derivada das convocações ativas; não há tabela paralela de composição.
- Check-in não persiste biometria; registra método e resultado.
- Certidão é gerada a partir de convocações concluídas; não é um documento oficial assinado nesta fase.

## API

```http
GET    /poll-workers
POST   /poll-workers
GET    /poll-workers/:id
PATCH  /poll-workers/:id
GET    /poll-workers/summons
POST   /poll-workers/summons
GET    /poll-workers/summons/:id
POST   /poll-workers/summons/:id/confirm
POST   /poll-workers/summons/:id/dispense
POST   /poll-workers/summons/:id/check-in
POST   /poll-workers/summons/:id/complete
GET    /poll-workers/trainings
POST   /poll-workers/trainings
POST   /poll-workers/trainings/:id/records
GET    /poll-workers/sections/:sectionId/composition
GET    /poll-workers/reports/attendance
GET    /poll-workers/reports/certificates
```

- Filtros por pleito, zona, local, seção, função, status e treinamento.
- `composition` retorna as funções preenchidas, vagas e ausências.
- `attendance` consolida presença, faltas e reservas acionadas.
- `certificates` lista elegíveis e emite PDF/CSV quando aplicável.

## Permissões

Adicionar ao catálogo:

```text
poll-workers.read
poll-workers.manage
poll-workers.summon
poll-workers.checkin
poll-workers.train
poll-workers.report
```

- `read`: listas, detalhe, composição e relatórios.
- `manage`: cadastrar/editar mesário e treinamento.
- `summon`: convocar, confirmar, dispensar e substituir.
- `checkin`: registrar comparecimento e ausência.
- `train`: registrar conclusão de treinamento.
- `report`: emitir relatórios e certidões.

A autorização é verificada no backend.

## Eventos e auditoria

```text
poll_worker.created
poll_worker.summoned
poll_worker.confirmed
poll_worker.dispensed
poll_worker.checked_in
poll_worker.no_show
poll_worker.training_completed
poll_worker.composition_changed
```

- Eventos contêm `entityId`, pleito, zona, seção, função e status; não contêm documento ou contato pessoal.
- A auditoria global observa os eventos; o histórico da convocação é imutável.
- Notificações internas podem usar o catálogo existente, sem envio externo automático.

## Interface

```text
/poll-workers                    dashboard
/poll-workers/list               mesários e filtros
/poll-workers/:id                detalhe e histórico
/poll-workers/summons            convocações
/poll-workers/summons/new        nova convocação
/poll-workers/trainings          trilhas e registros
/poll-workers/sections/:id       composição da seção
/poll-workers/attendance         check-in e faltas
/poll-workers/reports            certidões e relatórios
```

Requisitos:

- dashboard com convocações, confirmações, dispensas, treinamentos pendentes e seções incompletas;
- lista filtrável e escaneável;
- detalhe com convocações, treinamentos, check-in e histórico;
- composição da seção com funções, vagas e alertas;
- check-in rápido com confirmação e feedback;
- estados de loading, erro, vazio e permissão negada;
- acessibilidade por teclado, foco visível, rótulos e contraste;
- CSS em CSS Modules do plugin.

## Critérios de aceite

1. Convocação exige pleito, zona, seção e função válidos, sem duplicar a mesma pessoa/função/seção.
2. Confirmação e dispensa registram ator, momento e motivo.
3. Composição da seção reflete convocações ativas e identifica vagas.
4. Check-in só é aceito para convocação válida e registra método e momento.
5. Ausência gera indicação de `NO_SHOW` sem aplicar penalidade automática.
6. Treinamento obrigatório pendente é visível e pode bloquear confirmação conforme decisão de produto.
7. Relatórios usam dados persistidos e não inventam comparecimento.
8. Documento e contato pessoal não aparecem em listagens amplas nem em eventos.
9. `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` e `npm run db:validate` passam.

## Testes e validação

- Unitários: transições, unicidade de convocação, composição, check-in, treinamento, dispensa e permissões.
- Integração: convocação real com banco, composição, check-in, relatório e eventos.
- E2E: cadastrar mesário, convocar, confirmar, registrar treinamento, check-in, consultar composição e emitir relatório; caso de dispensa e falta.
- Executar `npm run spec:check`, `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run db:validate` e `npm run e2e` quando a infraestrutura estiver disponível.
- Registrar saída real; não declarar E2E aprovado sem execução.

## Decisões abertas

- Se treinamento obrigatório bloqueia confirmação ou apenas gera alerta.
- Se o mesário pode ter login na plataforma e como vincular ao usuário.
- Catálogo inicial de funções e regras de composição mínima.
- Se check-in biométrico será integrado ou apenas registrado manualmente nesta fase.
- Formato e validade jurídica da certidão emitida.
