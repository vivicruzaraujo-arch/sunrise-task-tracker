-- ============================================================================
-- CATEGORIAS DE GASTO criadas pela própria pessoa (além das padrão).
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.categorias_gasto (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nome TEXT NOT NULL CHECK (char_length(nome) BETWEEN 1 AND 30),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, nome)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.categorias_gasto TO authenticated;
GRANT ALL ON public.categorias_gasto TO service_role;
ALTER TABLE public.categorias_gasto ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own categorias_gasto" ON public.categorias_gasto FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
