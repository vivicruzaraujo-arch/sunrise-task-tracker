CREATE TABLE public.tarefas_backlog (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  titulo text NOT NULL,
  prioridade text NOT NULL DEFAULT 'Média',
  notas text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tarefas_backlog TO authenticated;
GRANT ALL ON public.tarefas_backlog TO service_role;
ALTER TABLE public.tarefas_backlog ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own tarefas_backlog" ON public.tarefas_backlog FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);