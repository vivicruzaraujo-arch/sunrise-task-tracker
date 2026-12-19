-- Mês em que a compra começou e número total de parcelas da compra (para mostrar parcela X de Y).
ALTER TABLE public.compras_parceladas
  ADD COLUMN IF NOT EXISTS inicio_compra DATE,
  ADD COLUMN IF NOT EXISTS parcelas_total INTEGER;
