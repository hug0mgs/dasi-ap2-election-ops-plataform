# Redesign do dashboard administrativo

## Status

`proposed`

## SPEC Gate

`NEW_SPEC`

## Objetivo

Reformular a experiência do dashboard administrativo e da home operacional do shell para que o usuário entenda, em poucos segundos, o estado da operação, o que exige atenção e qual módulo abrir para agir. O redesign é visual e de interação, sem alterar regras de backend, permissões ou contratos de domínio.

## Escopo

- Home operacional do shell em `apps/web/src/components/HomeDashboard.tsx`.
- Shell e navegação em `apps/web/src/App.tsx` quando necessário para hierarquia, header, estados e responsividade.
- Páginas administrativas de acesso em `plugins/system/access-control/src/client/pages/`:
  - `UsersListPage.tsx`;
  - `UserDetailPage.tsx`;
  - `RolesListPage.tsx`;
  - `RoleDetailPage.tsx`;
  - `RoleMatrixPage.tsx`.
- Estilos compartilhados em `apps/web/src/styles/global.css` e `plugins/system/access-control/src/client/styles/access.module.css`.
- Componentes de `@eops/ui` e ícones já usados pelo shell.
- Estados de loading, erro, vazio, permissão negada e dados insuficientes.
- Responsividade, acessibilidade e consistência com `docs/UI-DESIGN-GUIDE.md`.

## Fora de escopo

- Criar plugin `admin-ui` ou qualquer plugin novo. O dashboard pertence ao shell e às páginas existentes.
- Criar arquivos fictícios como `AdminDashboard.tsx`, `StatsCard.tsx` ou `UserTable.tsx` sem correspondência no repositório.
- Alterar backend, banco, permissões, eventos ou contratos de API.
- Adicionar biblioteca de gráficos, tema claro/escuro novo ou sistema de design paralelo.
- Redesenhar todos os plugins; o escopo é a home e a administração de acessos.
- Substituir `@eops/ui` por componentes locais incompatíveis.

## Ownership e fronteiras

- O shell é proprietário da home, navegação, header e estados globais.
- `system/access-control` é proprietário das páginas de usuários, perfis e permissões.
- `@eops/ui` é a biblioteca visual compartilhada; alterações nela devem ser compatíveis com todos os consumidores e justificadas.
- Nenhum componente do shell importa `src/` interno de plugin; usa exports públicos e o registry.
- O redesign não altera a lógica de autorização; apenas reflete permissões já calculadas pelo backend e pelo `AuthContext`.

## Direção visual

Seguir `docs/UI-DESIGN-GUIDE.md`:

- dark mode como tema principal;
- fundo azul-marinho quase preto, superfícies em navy e bordas discretas;
- azul/ciano para interação e informação;
- verde para normal/sucesso, âmbar para atenção, vermelho para crítico;
- roxo apenas com significado real de governança/sistema;
- evitar excesso de brilho/neon e cartões decorativos sem informação;
- tipografia hierárquica, densidade operacional e leitura rápida;
- a home sintetiza; os plugins detalham e permitem ação.

## Requisitos funcionais

1. A home deve priorizar "o que exige atenção agora" antes de métricas históricas.
2. Cada cartão deve ter título, valor, contexto, estado e link de ação quando aplicável.
3. Dados devem vir das APIs existentes; não é permitido hardcode, mock ou fallback silencioso.
4. Falha de uma fonte não pode derrubar a home inteira; a seção afetada exibe erro e as demais continuam.
5. Estados vazios devem explicar o que falta e oferecer ação quando possível.
6. A navegação deve refletir permissões e manter o item ativo visível.
7. O layout deve funcionar em desktop, tablet e mobile, sem overflow horizontal indevido.
8. Tabelas administrativas devem ter cabeçalhos, ordenação quando já existente, paginação e ações claras.
9. O redesign não pode introduzir mudança de contrato ou de regra de negócio.

## Acessibilidade

- Contraste mínimo WCAG 2.1 AA para texto e controles.
- Navegação completa por teclado e foco visível.
- Rótulos acessíveis em botões de ícone, menus e filtros.
- Não depender apenas de cor para status; usar texto, ícone e/ou padrão.
- Respeitar `prefers-reduced-motion` para animações.
- Tabelas com `caption`/`aria-label` quando necessário e cabeçalhos associados.
- Mensagens de erro e sucesso anunciadas de forma acessível.

## Interface

- Home:
  - cabeçalho de contexto com pleito, período e status geral;
  - faixa "Atenção agora" com incidentes críticos, SLA, locais offline e pendências;
  - grade de indicadores operacionais;
  - mapa operacional existente, quando disponível;
  - linha do tempo/atividade recente;
  - atalhos para módulos de ação.
- Administração:
  - lista de usuários com busca, status, perfis e ações;
  - detalhe de usuário com perfis, permissões efetivas e status;
  - lista de perfis, detalhe e matriz de permissões com agrupamento legível;
  - confirmação e feedback em mutações.
- Componentes:
  - reutilizar `EmptyState`, `ErrorState`, `Loading`, `useAsync` e demais exports de `@eops/ui`;
  - CSS Modules para estilos específicos; tokens globais para cores, espaçamento e tipografia;
  - não criar biblioteca paralela.

## Critérios de aceite

1. A home exibe dados reais das APIs existentes e não contém valores hardcoded.
2. A seção "Atenção agora" é visualmente prioritária e leva à entidade correta.
3. Falha de uma fonte exibe erro localizado e não impede as demais seções.
4. Todos os estados de loading, erro, vazio e permissão negada são explícitos.
5. Navegação por teclado, foco visível e contraste AA são verificados.
6. Layout responde a desktop, tablet e mobile sem overflow horizontal indevido.
7. Páginas de usuários, perfis e matriz mantêm as ações e permissões existentes.
8. Nenhum plugin novo, backend alterado ou biblioteca de gráficos adicionada.
9. Testes existentes continuam passando e os fluxos de administração são cobertos por E2E.
10. `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test` e `npm run build` passam.

## Testes e validação

- Testes de componente/unitários quando houver lógica de derivação de estado, priorização ou permissão.
- E2E em `tests/e2e/`: login, home com dados, estado de erro localizado, navegação para usuários/perfis, matriz de permissões e responsividade básica.
- Verificação manual de contraste e teclado documentada no handoff.
- Executar `npm run spec:check`, `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` e `npm run e2e` quando a infraestrutura estiver disponível.
- Não criar testes de snapshot visual com ferramenta nova sem aprovação.

## Decisões abertas

- Se o redesign inclui um toggle de tema ou apenas consolida o dark mode existente.
- Quais indicadores entram na faixa "Atenção agora" no primeiro incremento.
- Se a home será personalizável por perfil ou terá layout único.
- Se a matriz de permissões será agrupada por domínio ou por papel.
