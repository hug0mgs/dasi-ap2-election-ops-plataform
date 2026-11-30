# Auditoria de integridade e votação paralela das urnas eletrônicas

## Status

`proposed`

## SPEC Gate

`NEW_SPEC`

## Objetivo

Orquestrar e registrar formalmente as sessões de auditoria de integridade das urnas eletrônicas, incluindo verificação de hash de software, votação paralela com cédulas simuladas, reconciliação de resultados, teste de autenticidade em seção com biometria e emissão de ata auditável.

O domínio responde "qual urna foi auditada, com qual software, quais votos eram esperados, o que a urna computou, qual foi a divergência e quem validou o resultado".

## Escopo

- Novo plugin `plugins/operations/urna-integrity`, package `@eops/plugin-urna-integrity`, rota web `/urna-integrity`, API `/urna-integrity`.
- Cadastro de digests oficiais de software por pleito e versão.
- Sessões de auditoria por urna, seção, zona e pleito.
- Verificação de hash SHA-512 do pacote instalado contra o digest oficial.
- Votação paralela: lotes de cédulas simuladas, votos esperados e votos computados.
- Reconciliação por candidato/partido/branco/nulo e detecção de divergência.
- Teste de autenticidade em seção eleitoral com biometria.
- Ata de auditoria com decisão, responsáveis e assinaturas/aceites.
- Dashboard de conformidade e pendências.
- Eventos de domínio e trilha de auditoria.

## Fora de escopo

- Cadastro físico, número de série, status, movimentação, reserva ou manutenção de urna; isso pertence a `logistics/inventory`.
- Cadastro de pleito, zona, local ou seção; isso pertence a `operations/elections`, `operations/electoral-zones`, `operations/polling-places` e `operations/polling-sections`.
- Execução criptográfica real de assinatura digital, PKI ou certificação externa nesta fase; o plugin registra digests e aceites, não substitui a cerimônia oficial.
- Integração com o sistema oficial do TSE, leitura de RDV real ou importação de BU oficial.
- Votação real, apuração oficial ou resultado eleitoral.
- Armazenamento de vídeo, áudio ou evidência binária; o vínculo é opaco ao domínio de evidências.
- Criação automática de incidente ou tarefa.

## Ownership e fronteiras

- `inventory` é proprietário da urna física (`Asset`), número de série, status e histórico.
- `elections`, `electoral-zones`, `polling-places` e `polling-sections` são proprietários da estrutura eleitoral.
- `documents-evidence` é proprietário de arquivos, checksums e storage; a auditoria guarda apenas vínculo e metadados.
- `operations/urna-integrity` é proprietário das sessões, digests, lotes simulados, reconciliações, achados e atas.
- Nenhum plugin importa `src/` de outro workspace. A urna é referenciada por `assetId` persistido; a seção por `pollingSectionId`; o pleito por `electionId`.
- A leitura de dados externos usa contrato público ou Prisma somente-leitura com `select` explícito; não há escrita em tabelas alheias.

## Vocabulário e lifecycle

- **sessão:** auditoria de uma urna em uma modalidade (`PARALLEL_VOTING` ou `SECTION_BIOMETRIC`).
- **digest:** hash SHA-512 oficial de um pacote de software, associado a pleito, versão e origem.
- **lote simulado:** conjunto de cédulas de papel com votos esperados.
- **reconciliação:** comparação entre votos esperados e votos computados.
- **divergência:** diferença entre esperado e computado, por opção.
- **ata:** registro formal da sessão com decisão e responsáveis.

```text
SCHEDULED → PREPARATION → VOTING → RECONCILING → CONCLUDED
     └──────────────┴──────────────┴──────────────→ INVALIDATED
```

Regras:

1. Uma urna não pode ter duas sessões ativas na mesma modalidade e pleito.
2. `PREPARATION` exige urna existente, seção válida, digest oficial e zerésima conferida.
3. `VOTING` só aceita lotes previamente registrados e votos dentro do catálogo do pleito.
4. `RECONCILING` compara totais por opção e calcula divergência absoluta e relativa.
5. `CONCLUDED` exige divergência zero ou justificativa técnica registrada por auditor.
6. `INVALIDATED` exige motivo e ator; não apaga histórico.
7. Transições fora da tabela são rejeitadas no backend.

## Modelo de dados

```text
UrnaSoftwareDigest
  id
  electionId          String
  version             String
  packageName         String
  algorithm           String @default("SHA-512")
  digest              String
  source              String
  publishedAt         DateTime?
  active              Boolean @default(true)
  createdAt
  @@unique([electionId, version, packageName])
  @@index([electionId, active])

UrnaIntegritySession
  id
  electionId          String
  electoralZoneId     String
  pollingPlaceId      String
  pollingSectionId    String
  assetId             String
  mode                UrnaIntegrityMode
  status              UrnaIntegrityStatus @default(SCHEDULED)
  digestId            String?
  hashVerifiedAt      DateTime?
  hashVerifiedById    String?
  startedAt           DateTime?
  concludedAt         DateTime?
  invalidatedAt       DateTime?
  invalidatedById     String?
  invalidationReason  String?
  result              UrnaIntegrityResult? // PASSED | FAILED | INCONCLUSIVE
  notes               String?
  createdById         String
  createdAt
  updatedAt
  @@index([electionId, status])
  @@index([assetId, status])
  @@index([pollingSectionId, status])

MockBallotBatch
  id
  sessionId           String
  label               String
  expectedTotal       Int
  createdAt
  @@index([sessionId])

MockBallot
  id
  batchId             String
  sequence            Int
  votes               Json // [{ optionType, optionId?, quantity }]
  @@unique([batchId, sequence])

UrnaHashVerification
  id
  sessionId           String
  digestId            String
  computedDigest      String
  matched             Boolean
  verifiedById        String
  verifiedAt          DateTime
  notes               String?
  @@index([sessionId, verifiedAt])

UrnaIntegrityReconciliation
  id
  sessionId           String
  expected            Json
  computed            Json
  divergence          Json
  totalExpected       Int
  totalComputed       Int
  absoluteDivergence  Int
  matched             Boolean
  reconciledById      String
  reconciledAt        DateTime
  @@index([sessionId, reconciledAt])

UrnaIntegrityFinding
  id
  sessionId           String
  title               String
  description         String @db.Text
  severity            UrnaIntegritySeverity
  status              UrnaIntegrityFindingStatus @default(OPEN)
  resolution          String?
  resolvedAt          DateTime?
  resolvedById        String?
  @@index([sessionId, status])

UrnaIntegritySignature
  id
  sessionId           String
  role                String // OPERATOR | AUDITOR | PARTY_REPRESENTATIVE
  signerName          String
  signerDocument      String?
  acceptedAt          DateTime
  @@index([sessionId, role])
```

Regras:

- `votes` usa um contrato fechado de opções; não aceita texto livre sem catálogo.
- `divergence` é calculada no servidor, nunca informada pelo cliente.
- Nenhum dado biométrico é persistido; o teste registra apenas presença/resultado.
- `signerDocument` é opcional e, quando existir, é tratado como dado pessoal com acesso restrito.

## API

```http
GET    /urna-integrity/dashboard
GET    /urna-integrity/sessions
POST   /urna-integrity/sessions
GET    /urna-integrity/sessions/:id
PATCH  /urna-integrity/sessions/:id
POST   /urna-integrity/sessions/:id/start
POST   /urna-integrity/sessions/:id/verify-hash
POST   /urna-integrity/sessions/:id/batches
POST   /urna-integrity/sessions/:id/reconcile
POST   /urna-integrity/sessions/:id/conclude
POST   /urna-integrity/sessions/:id/invalidate
GET    /urna-integrity/sessions/:id/history
GET    /urna-integrity/digests
POST   /urna-integrity/digests
PATCH  /urna-integrity/digests/:id
```

- `verify-hash` recebe o digest calculado e compara com o digest oficial; nunca aceita "matched" do cliente.
- `reconcile` recebe os totais computados e calcula divergência.
- `conclude` exige reconciliação, resultado e aceites mínimos.
- `invalidate` exige motivo.
- Paginação e filtros por pleito, zona, seção, urna, modalidade, status e período.

## Permissões

Adicionar ao catálogo:

```text
urna-integrity.read
urna-integrity.create
urna-integrity.execute
urna-integrity.audit
urna-integrity.manage
```

- `read`: dashboard, listas, detalhe e histórico.
- `create`: abrir sessão.
- `execute`: iniciar, registrar lotes, verificar hash e reconciliar.
- `audit`: concluir, invalidar e assinar como auditor.
- `manage`: administrar digests oficiais.

A autorização é verificada no backend; o frontend apenas reflete permissões.

## Eventos e auditoria

```text
urna_integrity.session_created
urna_integrity.session_started
urna_integrity.hash_verified
urna_integrity.batch_registered
urna_integrity.reconciliation_completed
urna_integrity.session_concluded
urna_integrity.session_invalidated
urna_integrity.digest_published
```

- Eventos contêm `entityId`, `sessionId`, `electionId`, `assetId`, status e ator.
- Divergências e resultados são resumidos; nenhum dado biométrico ou segredo é emitido.
- A auditoria global observa os eventos; o histórico da sessão é imutável.

## Interface

```text
/urna-integrity                  dashboard
/urna-integrity/sessions         listagem e filtros
/urna-integrity/sessions/new     abertura
/urna-integrity/sessions/:id     cockpit de execução
/urna-integrity/digests          catálogo de hashes
```

Requisitos:

- dashboard com sessões por status, conformidade, divergências e urnas pendentes;
- lista filtrável por pleito, zona, seção, urna, modalidade e status;
- cockpit com etapas, hash, lotes, reconciliação, achados, ata e histórico;
- formulário de lote com totais esperados e validação;
- estados de loading, erro, vazio e permissão negada;
- acessibilidade por teclado, foco visível, rótulos e contraste;
- CSS em CSS Modules do plugin; shell recebe apenas o manifest.

## Critérios de aceite

1. Usuário com `urna-integrity.create` abre sessão para urna e seção válidas, sem duplicar sessão ativa.
2. Verificação de hash compara o digest calculado com o oficial e registra divergência quando diferente.
3. Lotes simulados só aceitam opções do catálogo do pleito e totais consistentes.
4. Reconciliação calcula divergência no servidor e identifica qualquer diferença.
5. Conclusão exige divergência zero ou justificativa de auditor; ata registra responsáveis e aceites.
6. Invalidação exige motivo e preserva histórico.
7. Permissões são verificadas no backend para cada ação.
8. Nenhum dado biométrico, segredo ou binário é persistido.
9. `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` e `npm run db:validate` passam.

## Testes e validação

- Unitários: transições, hash, reconciliação, divergência, validação de lote, ata, invalidação e permissões.
- Integração: sessão real com banco, unique constraints, histórico, eventos e RBAC.
- E2E: abrir sessão, verificar hash, registrar lote, reconciliar, concluir e conferir ata; caso de divergência e invalidação.
- Executar `npm run spec:check`, `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run db:validate` e `npm run e2e` quando a infraestrutura estiver disponível.
- Registrar saída real; não declarar E2E aprovado sem execução.

## Decisões abertas

- Origem oficial dos digests e formato do catálogo de opções de voto.
- Se o teste biométrico usa integração real ou apenas registro manual nesta fase.
- Se a ata exige assinatura digital ou aceite autenticado simples.
- Política de retenção de sessões e dados de signatários.
