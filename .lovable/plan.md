
## Escopo

Substituir totalmente `localStorage` por Supabase, adicionar auth com confirmação de email, migrar dados existentes do navegador na primeira sessão e proteger todas as rotas do app.

## 1. Banco de dados (migração SQL)

Criar as 10 tabelas do briefing (`tarefas`, `treinos`, `refeicoes`, `agua`, `leitura`, `gastos`, `gastos_fixos`, `compras_parceladas`, `financas_mes`, `configuracoes`) mais duas que faltam no briefing e que o app já usa:

- `tarefas_recorrentes` (título, tipo, horário, duração, prioridade, frequência daily/weekdays/weekly, data_inicio, data_fim, done_dates[], skipped_dates[])
- `treinos_recorrentes` (equivalente para exercícios fixos)

Todas com `user_id uuid references auth.users`, GRANTs para `authenticated` e `service_role`, RLS ligada e uma policy `FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid())` por tabela.

Índices em `(user_id, data)` para leitura por dia/semana/mês.

Trigger `on_auth_user_created` que cria a linha default em `configuracoes` no signup.

## 2. Autenticação

- Rota pública `/auth` com abas Login e Cadastro (nome, email, senha). `signUp` com `emailRedirectTo` → app confirma pelo email.
- Rota pública `/auth/callback` para processar o link de confirmação.
- Layout `_authenticated` protegendo tudo o mais (`/`, `/semana`, `/calendario`, `/financas`, `/pomodoro`, `/historico`, `/configuracoes`).
- Sessão persistida via `@supabase/supabase-js` (já configurado no template).
- Botão Sair no menu lateral e no menu inferior mobile.

## 3. Camada de dados

Reescrever `src/lib/store.ts` como cliente Supabase (mantendo a API `useDay`, `useSettings`, `actions.*`, `useRecurring` etc. para não reescrever cada componente):

- Cache local em memória por `dateKey` alimentado por queries do Supabase.
- Hook `useDay(key)` dispara `select` do dia + expande recorrentes; retorna `{ loading, data }`.
- `actions.*` viram async e fazem `insert/update/delete` no Supabase seguidos de refetch da chave afetada.
- Realtime opcional: subscribe por `user_id` para invalidar cache em múltiplas abas (fase seguinte, não bloqueante).

## 4. Migração de dados do navegador

No primeiro login bem-sucedido, se `localStorage[routine.v1]` ou `routine.settings.v1` existirem:

1. Ler o dump local.
2. Chamar um único server function `migrateLegacyData` que insere tudo em lote respeitando o `user_id` do token.
3. Setar `localStorage[routine.migrated]=true` e limpar as chaves antigas.

## 5. Loading e UX

- Skeleton nas seções enquanto `useDay` está `loading`.
- Toast em erros de rede (usar `sonner` já instalado).
- `Semana` busca 7 dias, `Calendário` busca o mês, `Finanças` busca `financas_mes` + gastos do mês + `gastos_fixos` + `compras_parceladas`.

## Detalhes técnicos

- Cliente browser: `@/integrations/supabase/client` (já existe).
- Server functions apenas para: `migrateLegacyData` e queries pesadas de calendário/semana se precisarmos evitar N+1. Leituras/escritas simples ficam client-side (RLS garante segurança).
- Categoria em `gastos`, `gastos_fixos`, `compras_parceladas` guardada como texto livre (as 7 categorias atuais do app).
- Recorrentes: schema com `done_dates date[]` e `skipped_dates date[]` para bater com a lógica atual sem criar tabela de junção; alternativa em tabela `tarefas_recorrentes_status(rec_id,data,done,skipped)` se preferir normalizado — vou usar arrays por simplicidade.
- Email de confirmação: habilitado no Supabase Auth (configurado via `supabase--configure_auth` no fim).

## Ordem de execução

1. Migração SQL (todas as tabelas + RLS + trigger).
2. Rotas `/auth`, `/auth/callback` + layout `_authenticated`.
3. Botão de logout no `AppLayout`.
4. Reescrita do `store.ts` para Supabase mantendo a mesma API pública.
5. Estados de loading nas seções principais.
6. Função de migração do localStorage no primeiro login.
7. Ativar confirmação de email.

## Fora de escopo (não vou fazer sem pedido)

- Recuperação de senha (posso adicionar depois).
- OAuth Google/Apple.
- Realtime multi-aba.
- Undo/optimistic UI além do que já existe.
