ALTER TABLE public.tarefas ADD COLUMN IF NOT EXISTS notas TEXT;
ALTER TABLE public.tarefas_recorrentes ADD COLUMN IF NOT EXISTS notas TEXT;