-- =========================================================================
-- MODO WORKSPACE / ESCRITÓRIO COMPARTILHADO (Idempotente)
-- Permite que todos os membros autenticados do escritório (ex: Heitor e Bob)
-- visualizem e editem os mesmos dados usando logins diferentes, mantendo
-- user_id nos inserts para rastreabilidade do autor.
-- =========================================================================

-- -------------------------------------------------------------------------
-- 1. Atualiza policies RLS das 7 tabelas existentes
--    SELECT, UPDATE, DELETE -> auth.uid() IS NOT NULL
--    INSERT                 -> auth.uid() IS NOT NULL AND user_id = auth.uid()
-- -------------------------------------------------------------------------

-- clients
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "clients_select" ON public.clients;
CREATE POLICY "clients_select" ON public.clients
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "clients_insert" ON public.clients;
CREATE POLICY "clients_insert" ON public.clients
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND user_id = auth.uid());

DROP POLICY IF EXISTS "clients_update" ON public.clients;
CREATE POLICY "clients_update" ON public.clients
  FOR UPDATE USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "clients_delete" ON public.clients;
CREATE POLICY "clients_delete" ON public.clients
  FOR DELETE USING (auth.uid() IS NOT NULL);

-- obligation_types
ALTER TABLE public.obligation_types ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "obligation_types_select" ON public.obligation_types;
CREATE POLICY "obligation_types_select" ON public.obligation_types
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "obligation_types_insert" ON public.obligation_types;
CREATE POLICY "obligation_types_insert" ON public.obligation_types
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND user_id = auth.uid());

DROP POLICY IF EXISTS "obligation_types_update" ON public.obligation_types;
CREATE POLICY "obligation_types_update" ON public.obligation_types
  FOR UPDATE USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "obligation_types_delete" ON public.obligation_types;
CREATE POLICY "obligation_types_delete" ON public.obligation_types
  FOR DELETE USING (auth.uid() IS NOT NULL);

-- client_obligations
ALTER TABLE public.client_obligations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "client_obligations_select" ON public.client_obligations;
CREATE POLICY "client_obligations_select" ON public.client_obligations
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "client_obligations_insert" ON public.client_obligations;
CREATE POLICY "client_obligations_insert" ON public.client_obligations
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND user_id = auth.uid());

DROP POLICY IF EXISTS "client_obligations_update" ON public.client_obligations;
CREATE POLICY "client_obligations_update" ON public.client_obligations
  FOR UPDATE USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "client_obligations_delete" ON public.client_obligations;
CREATE POLICY "client_obligations_delete" ON public.client_obligations
  FOR DELETE USING (auth.uid() IS NOT NULL);

-- tasks
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tasks_select" ON public.tasks;
CREATE POLICY "tasks_select" ON public.tasks
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "tasks_insert" ON public.tasks;
CREATE POLICY "tasks_insert" ON public.tasks
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND user_id = auth.uid());

DROP POLICY IF EXISTS "tasks_update" ON public.tasks;
CREATE POLICY "tasks_update" ON public.tasks
  FOR UPDATE USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "tasks_delete" ON public.tasks;
CREATE POLICY "tasks_delete" ON public.tasks
  FOR DELETE USING (auth.uid() IS NOT NULL);

-- pending_docs
ALTER TABLE public.pending_docs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pending_docs_select" ON public.pending_docs;
CREATE POLICY "pending_docs_select" ON public.pending_docs
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "pending_docs_insert" ON public.pending_docs;
CREATE POLICY "pending_docs_insert" ON public.pending_docs
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND user_id = auth.uid());

DROP POLICY IF EXISTS "pending_docs_update" ON public.pending_docs;
CREATE POLICY "pending_docs_update" ON public.pending_docs
  FOR UPDATE USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "pending_docs_delete" ON public.pending_docs;
CREATE POLICY "pending_docs_delete" ON public.pending_docs
  FOR DELETE USING (auth.uid() IS NOT NULL);

-- holds
ALTER TABLE public.holds ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "holds_select" ON public.holds;
CREATE POLICY "holds_select" ON public.holds
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "holds_insert" ON public.holds;
CREATE POLICY "holds_insert" ON public.holds
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND user_id = auth.uid());

DROP POLICY IF EXISTS "holds_update" ON public.holds;
CREATE POLICY "holds_update" ON public.holds
  FOR UPDATE USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "holds_delete" ON public.holds;
CREATE POLICY "holds_delete" ON public.holds
  FOR DELETE USING (auth.uid() IS NOT NULL);

-- monthly_payments
ALTER TABLE public.monthly_payments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "monthly_payments_select" ON public.monthly_payments;
CREATE POLICY "monthly_payments_select" ON public.monthly_payments
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "monthly_payments_insert" ON public.monthly_payments;
CREATE POLICY "monthly_payments_insert" ON public.monthly_payments
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND user_id = auth.uid());

DROP POLICY IF EXISTS "monthly_payments_update" ON public.monthly_payments;
CREATE POLICY "monthly_payments_update" ON public.monthly_payments
  FOR UPDATE USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "monthly_payments_delete" ON public.monthly_payments;
CREATE POLICY "monthly_payments_delete" ON public.monthly_payments
  FOR DELETE USING (auth.uid() IS NOT NULL);

-- -------------------------------------------------------------------------
-- 2. Tabela compartilhada de configurações do escritório (office_settings)
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.office_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  pix_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS tr_office_settings_updated_at ON public.office_settings;
CREATE TRIGGER tr_office_settings_updated_at
  BEFORE UPDATE ON public.office_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE public.office_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "office_settings_select" ON public.office_settings;
CREATE POLICY "office_settings_select" ON public.office_settings
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "office_settings_insert" ON public.office_settings;
CREATE POLICY "office_settings_insert" ON public.office_settings
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "office_settings_update" ON public.office_settings;
CREATE POLICY "office_settings_update" ON public.office_settings
  FOR UPDATE USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "office_settings_delete" ON public.office_settings;
CREATE POLICY "office_settings_delete" ON public.office_settings
  FOR DELETE USING (auth.uid() IS NOT NULL);

-- -------------------------------------------------------------------------
-- 3. Garantia idempotente para tipos de obrigação padrão
--    Como obligation_types agora é compartilhada pelo escritório, todos os
--    tipos já existentes ficam visíveis para ambos os logins automaticamente.
--    Este bloco só popula os tipos padrão caso a tabela esteja vazia.
-- -------------------------------------------------------------------------
DO $$
DECLARE
  v_seed_user_id UUID;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'obligation_types') THEN
    IF NOT EXISTS (SELECT 1 FROM public.obligation_types) THEN
      SELECT id INTO v_seed_user_id FROM auth.users ORDER BY created_at ASC LIMIT 1;

      IF v_seed_user_id IS NOT NULL THEN
        INSERT INTO public.obligation_types (user_id, name, description, default_due_day) VALUES
          (v_seed_user_id, 'DAS - Simples Nacional', 'Documento de Arrecadação do Simples Nacional', 20),
          (v_seed_user_id, 'DCTF', 'Declaração de Débitos e Créditos Tributários Federais', 15),
          (v_seed_user_id, 'Folha de Pagamento', 'Processamento da folha mensal', 5),
          (v_seed_user_id, 'FGTS Digital', 'Guia de recolhimento do FGTS', 20),
          (v_seed_user_id, 'INSS (GPS)', 'Guia da Previdência Social', 20),
          (v_seed_user_id, 'IRPJ/CSLL - Lucro Presumido', 'Imposto de Renda PJ e Contribuição Social', NULL),
          (v_seed_user_id, 'PIS/COFINS', 'Contribuições PIS e COFINS', 25),
          (v_seed_user_id, 'ISS (município)', 'Imposto Sobre Serviços municipal', 15),
          (v_seed_user_id, 'DEFIS (anual)', 'Declaração de Informações Socioeconômicas e Fiscais', 31),
          (v_seed_user_id, 'DIRF (anual)', 'Declaração do Imposto de Renda Retido na Fonte', 28),
          (v_seed_user_id, 'RAIS (anual)', 'Relação Anual de Informações Sociais', NULL),
          (v_seed_user_id, 'Entrega de holerites', 'Envio dos holerites aos funcionários', 5),
          (v_seed_user_id, 'DASN-SIMEI (anual)', 'Declaração Anual do Simples Nacional do MEI', 31);
      END IF;
    END IF;
  END IF;
END $$;
