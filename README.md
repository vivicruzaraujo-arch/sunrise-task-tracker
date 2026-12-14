# FlowState Planner

Crie um aplicativo web de rastreamento de rotina diária com estilo 

agenda/planner — organizado, clássico, mas com identidade visual forte 

e moderna. O foco principal é produtividade, seguido de saúde, 

alimentação, finanças e leitura.

---

### PALETA DE CORES

Use esta paleta exata:

- Rosa vibrante (ação/destaque principal): #F70071

- Rosa médio (hover, badges suaves): #E99FAD

- Rosa claro (fundos de cards): #FFE3ED

- Teal médio (seções secundárias, ícones): #65BAA9

- Teal claro (fundos alternativos): #C4FCEF

- Teal escuro (textos sobre fundo claro, bordas): #4D8076

- Fundo geral: #FAFAF7 (creme muito suave)

- Texto principal: #1A1A1A

Botões primários: #F70071 com texto branco

Botões secundários: #65BAA9 com texto branco

Cards de tarefas: borda esquerda #F70071

Cards de saúde/exercício: borda esquerda #65BAA9

Cards de finanças: borda esquerda #4D8076

---

### ESTRUTURA GERAL

- Tela principal: Dashboard com visão do DIA ATUAL

- Menu lateral fixo (desktop) ou bottom nav (mobile):

  Calendário | Hoje | Histórico | Configurações

- Design: fonte serif para títulos, sans-serif para corpo,

  cards com sombra suave, bordas arredondadas (8–12px)

---

### TELA "CALENDÁRIO" — PRIORIDADE ALTA

Esta é uma das telas mais importantes do app.

- Exibir calendário mensal completo (mês atual com navegação ← →)

- Cada dia no calendário mostra indicadores visuais:

    • Ponto rosa (#F70071) se houver tarefas pendentes

    • Ponto teal (#65BAA9) se houver atividades físicas

    • Número em negrito se for o dia atual

- Ao CLICAR em qualquer dia, abrir painel lateral (ou modal) 

  com a VISÃO HORA A HORA daquele dia:

    • Timeline das 06h às 23h, com slots de 1 hora

    • Cada slot exibe os eventos/tarefas agendadas naquele horário

    • Blocos coloridos por categoria:

        – Rosa: tarefas de trabalho

        – Rosa claro: tarefas pessoais

        – Teal: exercícios

        – Teal claro: leitura / estudos

    • Horários vazios aparecem como linhas finas tracejadas

    • Botão "+" em cada slot para adicionar tarefa/evento naquele horário

    • O painel deve mostrar também o resumo do dia:

        total de calorias, total gasto, páginas lidas

---

### SEÇÕES DA TELA "HOJE"

#### 1. TAREFAS DO TRABALHO

- Lista de tarefas com checkbox

- Adicionar tarefa: campo de texto + horário + prioridade (Alta/Média/Baixa)

- Botão "+" rápido

- Progresso visual: "3 de 5 tarefas concluídas" com barra rosa

#### 2. TAREFAS PESSOAIS

- Mesma estrutura, separada visualmente

- Barra de progresso em rosa claro (#E99FAD)

#### 3. SAÚDE & EXERCÍCIOS

- Lista de atividades físicas do dia com horário agendado

- Botão rápido ✓ para marcar como feito

- Campo para adicionar nova atividade + horário

- Indicador de % concluído em teal

#### 4. ALIMENTAÇÃO & CALORIAS

- Abas: Café da manhã | Almoço | Lanche | Jantar

- Dentro de cada aba: adicionar alimento + calorias (manual)

- Total de calorias do dia em destaque com barra de progresso rosa

- Meta diária configurável (ex: 2000 kcal)

#### 5. FINANÇAS DO DIA

- Botão "+ Gasto" (rosa vibrante): descrição + valor + categoria

- Categorias: Alimentação, Transporte, Lazer, Saúde, Outros

- Total gasto em destaque

- Lista de lançamentos do dia com ícone por categoria

#### 6. LEITURA & ESTUDOS

- Contador de páginas lidas (botões − e +)

- Meta diária de páginas com barra de progresso teal

- Bloco de horário para leitura (ex: 21h–22h)

- Bloco de horário para estudos

- Livro atual: título + progresso (ex: "Página 87 de 320")

---

### FUNCIONALIDADES GERAIS

- Todos os dados salvos em localStorage (sem backend necessário)

- Dados persistem ao recarregar; ao virar o dia, tela começa zerada

- Histórico acessível pelo calendário (clicar no dia passado mostra dados)

- Tela "Configurações": metas de calorias, páginas, gasto máximo, 

  horários fixos de leitura/estudos, livro atual

---

### ESTILO VISUAL

- Fonte títulos: Playfair Display (serif, elegante)

- Fonte corpo: Inter (sans-serif, legível)

- Cards: fundo branco ou #FFE3ED, sombra leve, bordas coloridas à esquerda

- Separadores horizontais suaves entre seções

- Ícones: Lucide Icons (minimalistas)

- Responsivo: desktop (menu lateral) e mobile (bottom navigation)

- Micro-interações: checkbox com animação ao marcar, 

  barra de progresso com transição suave

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://sunrise-task-tracker.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/c7390106-4604-4ec6-8939-966729fdb9b9).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
