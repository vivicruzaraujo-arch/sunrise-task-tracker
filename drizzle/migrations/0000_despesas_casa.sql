-- ============================================================================
-- DESPESAS DA CASA (divididas com o parceiro)
-- A parte da usuária vira uma linha em "gastos" (categoria Casa), ligada por gasto_id.
-- tipo = 'despesa' (conta da casa) ou 'acerto' (um pagou o outro para zerar o saldo)
-- ============================================================================
CREATE TABLE public.despesas_casa (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL DEFAULT 'despesa' CHECK (tipo IN ('despesa', 'acerto')),
  descricao TEXT NOT NULL,
  valor_total NUMERIC(10,2) NOT NULL CHECK (valor_total >= 0),
  minha_parte_pct NUMERIC(5,2) NOT NULL DEFAULT 50 CHECK (minha_parte_pct BETWEEN 0 AND 100),
  pago_por TEXT NOT NULL CHECK (pago_por IN ('eu', 'parceiro')),
  data DATE NOT NULL,
  gasto_id UUID REFERENCES public.gastos(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.despesas_casa TO authenticated;
GRANT ALL ON public.despesas_casa TO service_role;
ALTER TABLE public.despesas_casa ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own despesas_casa" ON public.despesas_casa FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX despesas_casa_user_data_idx ON public.despesas_casa (user_id, data);
