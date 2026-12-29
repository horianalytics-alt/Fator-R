-- =========================================================================
-- DESPESAS PESSOAIS (CASA): Templates recorrentes + Lançamentos mensais
-- Idempotente
-- =========================================================================

-- 1. Tabela de templates de despesas fixas recorrentes (cadastradas livremente)
CREATE TABLE IF NOT EXISTS public.personal_expense_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  default_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  due_day INTEGER NOT NULL DEFAULT 10 CHECK (due_day >= 1 AND due_day <= 31),
  is_active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Tabela de lançamentos mensais de despesas da casa (fixas materializadas ou variáveis)
CREATE TABLE IF NOT EXISTS public.personal_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  template_id UUID REFERENCES public.personal_expense_templates(id) ON DELETE SET NULL,
  reference_month DATE NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  due_date DATE NOT NULL,
  is_fixed BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'pago')),
  paid_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Índices
CREATE INDEX IF NOT EXISTS idx_personal_expense_templates_user
  ON public.personal_expense_templates(user_id, is_active);

CREATE INDEX IF NOT EXISTS idx_personal_expenses_month
  ON public.personal_expenses(reference_month);

CREATE INDEX IF NOT EXISTS idx_personal_expenses_status
  ON public.personal_expenses(status);

CREATE UNIQUE INDEX IF NOT EXISTS uq_personal_expenses_template_month
  ON public.personal_expenses(template_id, reference_month)
  WHERE template_id IS NOT NULL;

-- 4. Triggers de updated_at
DROP TRIGGER IF EXISTS tr_personal_expense_templates_updated_at ON public.personal_expense_templates;
CREATE TRIGGER tr_personal_expense_templates_updated_at
  BEFORE UPDATE ON public.personal_expense_templates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS tr_personal_expenses_updated_at ON public.personal_expenses;
CREATE TRIGGER tr_personal_expenses_updated_at
  BEFORE UPDATE ON public.personal_expenses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- 5. RLS (Row Level Security) usando public.is_office_member()
ALTER TABLE public.personal_expense_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "personal_expense_templates_select" ON public.personal_expense_templates;
CREATE POLICY "personal_expense_templates_select" ON public.personal_expense_templates
  FOR SELECT TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "personal_expense_templates_insert" ON public.personal_expense_templates;
CREATE POLICY "personal_expense_templates_insert" ON public.personal_expense_templates
  FOR INSERT TO authenticated WITH CHECK (public.is_office_member() AND user_id = auth.uid());

DROP POLICY IF EXISTS "personal_expense_templates_update" ON public.personal_expense_templates;
CREATE POLICY "personal_expense_templates_update" ON public.personal_expense_templates
  FOR UPDATE TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "personal_expense_templates_delete" ON public.personal_expense_templates;
CREATE POLICY "personal_expense_templates_delete" ON public.personal_expense_templates
  FOR DELETE TO authenticated USING (public.is_office_member());

ALTER TABLE public.personal_expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "personal_expenses_select" ON public.personal_expenses;
CREATE POLICY "personal_expenses_select" ON public.personal_expenses
  FOR SELECT TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "personal_expenses_insert" ON public.personal_expenses;
CREATE POLICY "personal_expenses_insert" ON public.personal_expenses
  FOR INSERT TO authenticated WITH CHECK (public.is_office_member() AND user_id = auth.uid());

DROP POLICY IF EXISTS "personal_expenses_update" ON public.personal_expenses;
CREATE POLICY "personal_expenses_update" ON public.personal_expenses
  FOR UPDATE TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "personal_expenses_delete" ON public.personal_expenses;
CREATE POLICY "personal_expenses_delete" ON public.personal_expenses
  FOR DELETE TO authenticated USING (public.is_office_member());
