# Relatório de Consumo de Tokens e Esforço Computacional — Election Ops Platform

**Autores:**
- HUGO MARTINS GASPAR DA SILVA — Matrícula: 202311140020
- THIAGO RIBEIRO MARQUES — Matrícula: 202311140009

---

## 1. Visão Geral do Consumo

Este documento consolida o volume de tokens processados nas ferramentas e modelos de inteligência artificial utilizados durante o ciclo de desenvolvimento da **Election Ops Platform** desde o início do fork, abrangendo concepção arquitetural, redação de especificações normativas (SPEC), implementação de código, depuração e suítes de testes automatizados.

O consumo total registrado entre todos os fluxos de trabalho foi de **859.560.436** (*oitocentos e cinquenta e nove milhões, quinhentos e sessenta mil, quatrocentos e trinta e seis tokens*).

---

## 2. Distribuição por Ferramenta e Modelo

| Ferramenta / Modelo | Papel Predominante no Desenvolvimento | Tokens Consumidos | Extenso | Participação (%) |
| :--- | :--- | :---: | :--- | :---: |
| **ChatGPT** | Arquitetura modular, planejamento das SPECs, geração estrutural e refatorações de contexto longo | **526.248.913** | *quinhentos e vinte e seis milhões, duzentos e quarenta e oito mil, novecentos e treze tokens* | 61,22% |
| **OpenCode / DeepSeek** | Implementação contínua no editor, ajustes de tipagem, correção de testes e iterações de código | **314.872.419** | *trezentos e quatorze milhões, oitocentos e setenta e dois mil, quatrocentos e dezenove tokens* | 36,63% |
| **Antigravity / Gemini Flash 5.8** | Consultas pontuais, formatação, validações rápidas e tarefas auxiliares de baixo contexto | **18.439.104** | *dezoito milhões, quatrocentos e trinta e nove mil, cento e quatro tokens* | 2,15% |
| **Total Consolidado** | **Ciclo completo de engenharia assistida** | **859.560.436** | ***oitocentos e cinquenta e nove milhões, quinhentos e sessenta mil, quatrocentos e trinta e seis tokens*** | **100,00%** |

---

## 3. Análise Técnica da Distribuição

1. **Predominância do ChatGPT (61,22%):** Concentrou o maior volume de tokens devido ao carregamento recorrente de contextos extensos do repositório, definição de contratos entre plugins, redação das especificações normativas e resolução de fluxos complexos de domínio.
2. **Atuação Intensiva do OpenCode / DeepSeek (36,63%):** Atuou como segundo principal motor de produção, operando diretamente no ciclo de codificação incremental, resolução de erros de compilação em TypeScript, ajustes no Prisma Schema e estabilização dos mais de 850 testes automatizados.
3. **Uso Residual do Antigravity / Gemini Flash 5.8 (2,15%):** Empregado de forma pontual e cirúrgica para tarefas rápidas e revisões isoladas, sem necessidade de indexação contínua da base integral de código.

---

## 4. Correlação com as Entregas do Projeto

O volume de **859.560.436** tokens sustenta diretamente a produção técnica auditada desde o início do fork:
- **6 novas especificações normativas (SPEC)** integralmente implementadas;
- **5 especificações pré-existentes** evoluídas e consolidadas;
- **29.913 linhas líquidas de código** versionadas (predominantemente em TypeScript, Prisma Schema e SQL);
- **Mais de 850 testes automatizados** validados em checkpoints consolidados.