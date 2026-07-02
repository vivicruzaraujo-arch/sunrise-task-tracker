
-- ============================================================================
-- TAREFAS
-- ============================================================================
CREATE TABLE public.tarefas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('trabalho', 'pessoal')),
  horario TIME,
  duracao_min INTEGER,
  prioridade TEXT NOT NULL DEFAULT 'Média' CHECK (prioridade IN ('Alta', 'Média', 'Baixa')),
  concluida BOOLEAN NOT NULL DEFAULT false,
  data DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tarefas TO authenticated;
GRANT ALL ON public.tarefas TO service_role;
ALTER TABLE public.tarefas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own tarefas" ON public.tarefas FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX tarefas_user_data_idx ON public.tarefas (user_id, data);

-- ============================================================================
-- TAREFAS RECORRENTES
-- ============================================================================
CREATE TABLE public.tarefas_recorrentes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('trabalho', 'pessoal')),
  horario TIME,
  duracao_min INTEGER,
  prioridade TEXT NOT NULL DEFAULT 'Média' CHECK (prioridade IN ('Alta', 'Média', 'Baixa')),
  frequencia TEXT NOT NULL CHECK (frequencia IN ('daily', 'weekdays', 'weekly')),
  data_inicio DATE NOT NULL,
  data_fim DATE,
  done_dates DATE[] NOT NULL DEFAULT '{}',
  skipped_dates DATE[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tarefas_recorrentes TO authenticated;
GRANT ALL ON public.tarefas_recorrentes TO service_role;
ALTER TABLE public.tarefas_recorrentes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own tarefas_recorrentes" ON public.tarefas_recorrentes FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX tarefas_rec_user_idx ON public.tarefas_recorrentes (user_id);

-- ============================================================================
-- TREINOS
-- ============================================================================
CREATE TABLE public.treinos (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  modalidade TEXT NOT NULL,
  calorias_gastas INTEGER,
  horario_inicio TIME,
  horario_fim TIME,
  concluido BOOLEAN NOT NULL DEFAULT false,
  fixar_horario BOOLEAN NOT NULL DEFAULT false,
  data DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.treinos TO authenticated;
GRANT ALL ON public.treinos TO service_role;
ALTER TABLE public.treinos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own treinos" ON public.treinos FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX treinos_user_data_idx ON public.treinos (user_id, data);

-- ============================================================================
-- TREINOS RECORRENTES
-- ============================================================================
CREATE TABLE public.treinos_recorrentes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  modalidade TEXT NOT NULL,
  calorias_gastas INTEGER,
  horario_inicio TIME,
  horario_fim TIME,
  frequencia TEXT NOT NULL CHECK (frequencia IN ('daily', 'weekdays', 'weekly')),
  data_inicio DATE NOT NULL,
  data_fim DATE,
  done_dates DATE[] NOT NULL DEFAULT '{}',
  skipped_dates DATE[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.treinos_recorrentes TO authenticated;
GRANT ALL ON public.treinos_recorrentes TO service_role;
ALTER TABLE public.treinos_recorrentes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own treinos_recorrentes" ON public.treinos_recorrentes FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX treinos_rec_user_idx ON public.treinos_recorrentes (user_id);

-- ============================================================================
-- REFEIÇÕES
-- ============================================================================
CREATE TABLE public.refeicoes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('cafe', 'almoco', 'lanche', 'jantar')),
  alimento TEXT NOT NULL,
  calorias INTEGER NOT NULL DEFAULT 0,
  data DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.refeicoes TO authenticated;
GRANT ALL ON public.refeicoes TO service_role;
ALTER TABLE public.refeicoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own refeicoes" ON public.refeicoes FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX refeicoes_user_data_idx ON public.refeicoes (user_id, data);

-- ============================================================================
-- ÁGUA (uma linha por dia)
-- ============================================================================
CREATE TABLE public.agua (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  litros NUMERIC(4,2) NOT NULL DEFAULT 0,
  data DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, data)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agua TO authenticated;
GRANT ALL ON public.agua TO service_role;
ALTER TABLE public.agua ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own agua" ON public.agua FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- LEITURA (uma linha por dia)
-- ============================================================================
CREATE TABLE public.leitura (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  paginas_lidas INTEGER NOT NULL DEFAULT 0,
  data DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, data)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.leitura TO authenticated;
GRANT ALL ON public.leitura TO service_role;
ALTER TABLE public.leitura ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own leitura" ON public.leitura FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- GASTOS DO DIA
-- ============================================================================
CREATE TABLE public.gastos (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  descricao TEXT NOT NULL,
  valor NUMERIC(10,2) NOT NULL,
  categoria TEXT,
  data DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gastos TO authenticated;
GRANT ALL ON public.gastos TO service_role;
ALTER TABLE public.gastos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own gastos" ON public.gastos FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX gastos_user_data_idx ON public.gastos (user_id, data);

-- ============================================================================
-- GASTOS FIXOS MENSAIS
-- ============================================================================
CREATE TABLE public.gastos_fixos (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  descricao TEXT NOT NULL,
  valor NUMERIC(10,2) NOT NULL,
  categoria TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gastos_fixos TO authenticated;
GRANT ALL ON public.gastos_fixos TO service_role;
ALTER TABLE public.gastos_fixos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own gastos_fixos" ON public.gastos_fixos FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- COMPRAS PARCELADAS
-- ============================================================================
CREATE TABLE public.compras_parceladas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  descricao TEXT NOT NULL,
  valor_total NUMERIC(10,2) NOT NULL,
  total_parcelas INTEGER NOT NULL,
  categoria TEXT,
  data_inicio DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.compras_parceladas TO authenticated;
GRANT ALL ON public.compras_parceladas TO service_role;
ALTER TABLE public.compras_parceladas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own compras_parceladas" ON public.compras_parceladas FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- FINANÇAS DO MÊS (salário, guardado)
-- ============================================================================
CREATE TABLE public.financas_mes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mes INTEGER NOT NULL CHECK (mes BETWEEN 1 AND 12),
  ano INTEGER NOT NULL,
  salario NUMERIC(10,2) NOT NULL DEFAULT 0,
  guardado NUMERIC(10,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, mes, ano)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financas_mes TO authenticated;
GRANT ALL ON public.financas_mes TO service_role;
ALTER TABLE public.financas_mes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own financas_mes" ON public.financas_mes FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- CONFIGURAÇÕES (uma linha por usuário)
-- ============================================================================
CREATE TABLE public.configuracoes (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome TEXT,
  meta_calorias INTEGER NOT NULL DEFAULT 2000,
  basal INTEGER NOT NULL DEFAULT 1250,
  neat INTEGER NOT NULL DEFAULT 200,
  meta_paginas INTEGER NOT NULL DEFAULT 20,
  meta_agua NUMERIC(4,2) NOT NULL DEFAULT 2.5,
  spend_max NUMERIC(10,2) NOT NULL DEFAULT 100,
  reading_time TEXT NOT NULL DEFAULT '21:00-22:00',
  study_time TEXT NOT NULL DEFAULT '19:00-20:00',
  work_time TEXT NOT NULL DEFAULT '09:00-18:00',
  work_times JSONB NOT NULL DEFAULT '{}'::jsonb,
  current_book JSONB NOT NULL DEFAULT '{"title":"Meu livro atual","page":0,"total":300}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.configuracoes TO authenticated;
GRANT ALL ON public.configuracoes TO service_role;
ALTER TABLE public.configuracoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own configuracoes" ON public.configuracoes FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- TRIGGER: cria linha de configurações no cadastro
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.configuracoes (user_id, nome)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nome', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
