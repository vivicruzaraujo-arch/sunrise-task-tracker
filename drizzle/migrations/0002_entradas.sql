-- ============================================================================
-- ENTRADAS (dinheiro que entrou: salário, Pix recebido, rendimentos, freelas...)
-- Somadas ao "Quanto ganhei" digitado à mão em financas_mes.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.entradas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  descricao TEXT NOT NULL,
  valor NUMERIC(12,2) NOT NULL CHECK (valor >= 0),
  tipo TEXT NOT NULL DEFAULT 'outros'
    CHECK (tipo IN ('salario', 'pix_recebido', 'rendimento', 'reembolso', 'freela', 'beneficio', 'outros')),
  data DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.entradas TO authenticated;
GRANT ALL ON public.entradas TO service_role;
ALTER TABLE public.entradas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own entradas" ON public.entradas FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS entradas_user_data_idx ON public.entradas (user_id, data);
