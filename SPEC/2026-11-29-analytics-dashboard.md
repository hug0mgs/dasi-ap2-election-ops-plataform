# Painel de análise operacional

## Status

`proposed`

## SPEC Gate

`NEW_SPEC`

## Objetivo

Oferecer um painel único de análise operacional para supervisores e gestores, consolidando indicadores já produzidos pelo plugin `analytics/reports` e pelo Command Center. O painel deve responder, com dados persistidos, o que exige atenção, onde está o desvio, qual a tendência e qual módulo abrir para agir.

Esta SPEC é uma evolução do plugin existente `plugins/analytics/reports` (`@eops/plugin-reports`). Não cria um segundo domínio analítico, não duplica métricas e não substitui os relatórios por domínio já existentes.

## Escopo

- Nova rota web `/reports/operational` no plugin `analytics/reports`.
- Consolidação visual de:
  - saúde operacional do pleito e das zonas;
  - incidentes ativos, SLA, escalonamento e MTTR;
  - cobertura de turnos e equipes de campo;
  - rotas, entregas e atrasos logísticos;
  - transmissão e disponibilidade;
  - inventário indisponível ou em manutenção;
  - vistorias e pendências impeditivas, quando o domínio estiver disponível.
- Filtros por pleito, zona, local, período e `includeSimulated`, reutilizando o contrato `@eops/shared/reports`.
- Drill-down para as entidades de origem, usando os deep links já publicados por `/reports/drilldown`.
- Ações de exportação CSV, PDF e JSON já existentes, condicionadas a `reports.export`.
- Estados explícitos de carregamento, erro, vazio, ausência de permissão e dados insuficientes.

## Fora de escopo

- Criar plugin novo, tabela, migration, métrica fora de `REPORT_METRICS` ou endpoint paralelo.
- Substituir `ReportsDashboardPage`, `ReportsSlaPage`, `ReportsZonesPage` ou as páginas por domínio; o novo painel é complementar e deve reutilizar os mesmos serviços.
- Previsão, aprendizado de máquina, séries infinitas, streaming ou atualização em tempo real.
- Adicionar biblioteca de gráficos. O `BarChart` existente e os componentes de `@eops/ui` são a base visual.
- Alterar regras de negócio, permissões ou eventos dos domínios analisados.

## Ownership e fronteiras

- `analytics/reports` continua proprietário das agregações, séries, SLA, comparação de zonas, drill-down, visões salvas e exportações.
- `monitoring/command-center` continua proprietário do feed de atenção e da análise de impacto. O painel apenas consome leitura pública.
- Nenhum plugin importa `src/` de outro workspace. Dados cross-domain chegam por endpoints públicos, contratos compartilhados ou leitura Prisma somente-leitura com `select` explícito, conforme a arquitetura vigente.
- O painel não persiste cópia de métricas; usa as consultas existentes. Se uma lacuna real exigir novo endpoint, ele pertence a `analytics/reports` e usa as permissões `reports.read`/`reports.manage`.

## Requisitos funcionais

1. O painel abre com o pleito ativo quando houver exatamente um pleito nesse estado; caso contrário, exige seleção explícita.
2. Cada seção declara a fonte, o período efetivo, o denominador e `sampleSize` quando aplicável.
3. Indicadores sem amostra exibem "sem dados", nunca `0` inventado.
4. Rankings normalizados exibem o denominador e não são apresentados quando o denominador é zero.
5. O painel não mistura artefatos simulados com operação real por padrão; `includeSimulated=true` é explícito na interface.
6. Cada cartão ou gráfico oferece caminho de drill-down quando a métrica subjacente tiver deep link real.
7. Filtros são refletidos na URL para permitir recarregar, compartilhar e voltar sem perder estado.
8. Exportações usam os endpoints existentes e preservam os filtros da tela; a exportação por visão salva continua sendo a fonte canônica quando `viewId` for informado.
9. A interface não depende de cor como único sinal; status usam rótulo textual e contraste adequado.
10. Em ausência de `reports.read`, a rota não aparece na navegação e o acesso direto exibe estado de permissão negada, sem chamar endpoints protegidos.

## Interface

- Rota: `/reports/operational`.
- Arquivo principal sugerido: `plugins/analytics/reports/src/client/pages/ReportsOperationalPage.tsx`.
- Navegação: item "Análise operacional" no `ReportNav`, visível apenas com `reports.read`.
- Layout:
  - faixa de contexto com pleito, período e filtros;
  - bloco "Atenção agora" com incidentes críticos, SLA vencido e pendências impeditivas;
  - grade de KPIs operacionais;
  - séries temporais e comparação de zonas;
  - tabela de drill-down com paginação/limite real;
  - atalhos para os módulos de ação.
- Componentes: reutilizar `@eops/ui`, `BarChart`, `EmptyState`, `ErrorState`, `Loading` e `useAsync`.
- Acessibilidade: navegação por teclado, foco visível, `aria-label` em controles, tabelas com cabeçalhos, gráficos com resumo textual e respeito a `prefers-reduced-motion`.
- Responsividade: layout em uma coluna em telas estreitas, sem overflow horizontal de tabelas; filtros empilhados.

## API reutilizada

```http
GET /reports/executive
GET /reports/operations
GET /reports/incidents
GET /reports/transmission
GET /reports/workforce
GET /reports/logistics
GET /reports/assets
GET /reports/timeseries
GET /reports/sla
GET /reports/zones
GET /reports/drilldown
GET /reports/views
GET /reports/export.csv
GET /reports/export.pdf
GET /reports/export.json
```

Nenhum endpoint novo é obrigatório para o aceite. Se a implementação identificar lacuna, a SPEC deve ser atualizada antes do código.

## Permissões

- `reports.read`: acessar painel, filtros, séries, SLA, zonas, drill-down e visões.
- `reports.export`: exportar CSV, PDF e JSON.
- `reports.manage`: criar, editar, compartilhar e remover visões salvas.

Nenhuma permissão nova. A autorização é verificada no backend, não apenas pela navegação.

## Eventos e auditoria

- Leitura analítica não produz evento de domínio.
- Criação, edição, compartilhamento e remoção de visões continuam emitindo os eventos já definidos em `@eops/event-bus` (`report_view.created`, `report_view.shared`).
- Nenhuma escrita em Incident, Task, Asset, Route, Shift ou FieldDispatch.

## Critérios de aceite

1. O painel exibe apenas métricas do vocabulário `REPORT_METRICS` e rejeita filtros inválidos com mensagem clara.
2. Todos os números exibidos têm origem em resposta real da API; não há valor hardcoded, mock ou fallback silencioso.
3. Indicadores sem amostra aparecem como "sem dados" e rankings sem denominador não são exibidos.
4. Filtros por pleito, zona, local, período e `includeSimulated` alteram os dados e a URL de forma consistente.
5. Drill-down abre a entidade correta quando o deep link existe e não é oferecido quando não existe.
6. Exportações respeitam `reports.export` e os filtros efetivos da tela.
7. Estados de loading, erro, vazio e permissão negada são explícitos e acessíveis.
8. Layout funciona em desktop e mobile, sem overflow horizontal indevido, e mantém foco visível e navegação por teclado.
9. Nenhuma biblioteca de gráficos nova é adicionada.
10. `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test` e `npm run build` passam.

## Testes e validação

- Unitários junto ao código: derivação de seções, seleção de pleito padrão, tratamento de `null`/`sampleSize`, filtros de URL e permissões de exibição.
- Integração: chamadas reais aos endpoints de reports com banco semeado, incluindo filtros e drill-down.
- E2E em `tests/e2e/`: abrir `/reports/operational`, aplicar filtros, abrir drill-down, exportar CSV e validar estados de permissão.
- Executar `npm run spec:check`, `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` e `npm run e2e` quando a infraestrutura estiver disponível.
- Registrar saída real e pendências de infraestrutura; não declarar E2E aprovado sem execução.

## Decisões abertas

- Nome final da rota (`/reports/operational` ou `/reports/analysis`) e posição no menu.
- Quais seções entram no primeiro incremento e quais ficam para incrementos seguintes.
- Se o painel deve abrir por padrão no pleito ativo ou exigir seleção explícita em todos os casos.
