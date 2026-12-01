# Plano de apresentação do Paysandu

- Objetivo: adaptar o pleito fictício populado para uma apresentação da eleição presidencial do Paysandu.
- SPEC Gate: EXISTING_SPEC_OK, `SPEC/2026-09-30-election-structure-map.md`.
- Execução: Codex (`model-unavailable`). Primeiro preparar o seed e a atualização direcionada do banco. Depois ajustar o enquadramento em `OperationalMap.tsx`.
- Aceite: preservar os IDs e vínculos do pleito de demonstração, situar os 32 locais fictícios em Belém e enquadrá-los no mapa. Verificar o build web e as respostas autenticadas do pleito e do mapa.
- Go/no-go: só atualizar o banco se houver um único pleito demonstrativo e se as quatro zonas e os 32 locais esperados estiverem presentes. O alvo de produção deve ser o banco cujo login publicado já foi confirmado.
