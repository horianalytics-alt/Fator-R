-- =========================================================================
-- ATUALIZAÇÃO: Fluxo de Caixa / Recorrência, Valor em Tarefas Avulsas,
-- Valor de Mensalidade nos Clientes e Múltiplas NFs em dias diferentes.
-- =========================================================================

-- 1. Permitir múltiplas obrigações do mesmo tipo por cliente (ex: várias NFs em dias diferentes)
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.client_obligations'::regclass
      AND contype = 'u'
  LOOP
    EXECUTE format('ALTER TABLE public.client_obligations DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;

CREATE INDEX IF NOT EXISTS idx_client_obligations_client_type
  ON public.client_obligations(client_id, obligation_type_id);

-- 2. Adicionar campo de Valor da Mensalidade (recorrência) e Dia de Vencimento nos Clientes
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS monthly_fee NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS fee_due_day INTEGER CHECK (fee_due_day IS NULL OR (fee_due_day >= 1 AND fee_due_day <= 31));

-- 3. Adicionar Valor e Status de Pagamento nas Tarefas (para Tarefas Avulsas cobradas à parte)
ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_paid BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ;

-- 4. Tabela de Lançamentos Financeiros / Mensalidades (Fluxo de Caixa / Recorrência)
CREATE TABLE IF NOT EXISTS public.monthly_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
  reference_month DATE NOT NULL,
  description TEXT NOT NULL DEFAULT 'Mensalidade Contábil',
  entry_type TEXT NOT NULL DEFAULT 'mensalidade' CHECK (entry_type IN ('mensalidade', 'avulso', 'outro')),
  amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'pago')),
  paid_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_monthly_payments_user_month ON public.monthly_payments(user_id, reference_month);
CREATE INDEX IF NOT EXISTS idx_monthly_payments_client_month ON public.monthly_payments(client_id, reference_month);
CREATE INDEX IF NOT EXISTS idx_monthly_payments_status ON public.monthly_payments(user_id, status);

CREATE UNIQUE INDEX IF NOT EXISTS uq_monthly_payments_mensalidade
  ON public.monthly_payments(client_id, reference_month)
  WHERE entry_type = 'mensalidade' AND client_id IS NOT NULL;

-- Trigger updated_at
DROP TRIGGER IF EXISTS tr_monthly_payments_updated_at ON public.monthly_payments;
CREATE TRIGGER tr_monthly_payments_updated_at
  BEFORE UPDATE ON public.monthly_payments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- RLS (4 policies)
ALTER TABLE public.monthly_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "monthly_payments_select" ON public.monthly_payments;
CREATE POLICY "monthly_payments_select" ON public.monthly_payments FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "monthly_payments_insert" ON public.monthly_payments;
CREATE POLICY "monthly_payments_insert" ON public.monthly_payments FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "monthly_payments_update" ON public.monthly_payments;
CREATE POLICY "monthly_payments_update" ON public.monthly_payments FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "monthly_payments_delete" ON public.monthly_payments;
CREATE POLICY "monthly_payments_delete" ON public.monthly_payments FOR DELETE USING (auth.uid() = user_id);
