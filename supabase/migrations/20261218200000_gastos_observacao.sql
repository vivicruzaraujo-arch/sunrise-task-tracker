-- Nota livre de cada gasto (observações). Opcional.
ALTER TABLE public.gastos
  ADD COLUMN IF NOT EXISTS observacao TEXT;
