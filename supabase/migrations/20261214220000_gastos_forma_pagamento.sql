-- Forma de pagamento de cada gasto (Pix, crédito, débito, vale ou dinheiro). Opcional.
ALTER TABLE public.gastos
  ADD COLUMN IF NOT EXISTS forma_pagamento TEXT
  CHECK (forma_pagamento IS NULL OR forma_pagamento IN ('pix', 'credito', 'debito', 'vale', 'dinheiro'));
