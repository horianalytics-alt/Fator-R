-- =========================================================================
-- RESTRIÇÃO DE ACESSO AOS MEMBROS AUTORIZADOS DO ESCRITÓRIO (Idempotente)
-- Restringe o acesso aos dados do escritório apenas aos e-mails listados em
-- public.authorized_emails (ex: Heitor e Bob).
-- A lista só pode ser alterada pelo painel do Supabase (sem policies de escrita).
-- =========================================================================

-- -------------------------------------------------------------------------
-- 1. Tabela de e-mails autorizados (public.authorized_emails)
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.authorized_emails (
  email TEXT PRIMARY KEY CHECK (email = lower(btrim(email)) AND email <> ''),
  label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.normalize_authorized_email()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.email := lower(btrim(NEW.email));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_authorized_emails_normalize ON public.authorized_emails;
CREATE TRIGGER tr_authorized_emails_normalize
  BEFORE INSERT OR UPDATE ON public.authorized_emails
  FOR EACH ROW EXECUTE FUNCTION public.normalize_authorized_email();

ALTER TABLE public.authorized_emails ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "authorized_emails_select_self" ON public.authorized_emails;
CREATE POLICY "authorized_emails_select_self" ON public.authorized_emails
  FOR SELECT
  USING (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- -------------------------------------------------------------------------
-- 2. Popula public.authorized_emails de forma idempotente
-- -------------------------------------------------------------------------
INSERT INTO public.authorized_emails (email, label)
VALUES
  ('robert_fiscal@hotmail.com', 'Bob'),
  ('horiheitor@gmail.com', 'Heitor')
ON CONFLICT (email) DO NOTHING;

INSERT INTO public.authorized_emails (email, label)
SELECT lower(btrim(email)), 'Membro existente'
FROM auth.users
WHERE email IS NOT NULL
  AND btrim(email) <> ''
ON CONFLICT (email) DO NOTHING;

-- -------------------------------------------------------------------------
-- 3. Função helper public.is_office_member()
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_office_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.authorized_emails
    WHERE lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

REVOKE ALL ON FUNCTION public.is_office_member() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_office_member() FROM anon;
GRANT EXECUTE ON FUNCTION public.is_office_member() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_office_member() TO service_role;

-- -------------------------------------------------------------------------
-- 4. Atualiza policies RLS das 7 tabelas operacionais
--    SELECT, UPDATE, DELETE -> public.is_office_member()
--    INSERT                 -> public.is_office_member() AND user_id = auth.uid()
-- -------------------------------------------------------------------------

-- clients
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "clients_select" ON public.clients;
CREATE POLICY "clients_select" ON public.clients
  FOR SELECT TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "clients_insert" ON public.clients;
CREATE POLICY "clients_insert" ON public.clients
  FOR INSERT TO authenticated WITH CHECK (public.is_office_member() AND user_id = auth.uid());

DROP POLICY IF EXISTS "clients_update" ON public.clients;
CREATE POLICY "clients_update" ON public.clients
  FOR UPDATE TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "clients_delete" ON public.clients;
CREATE POLICY "clients_delete" ON public.clients
  FOR DELETE TO authenticated USING (public.is_office_member());

-- obligation_types
ALTER TABLE public.obligation_types ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "obligation_types_select" ON public.obligation_types;
CREATE POLICY "obligation_types_select" ON public.obligation_types
  FOR SELECT TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "obligation_types_insert" ON public.obligation_types;
CREATE POLICY "obligation_types_insert" ON public.obligation_types
  FOR INSERT TO authenticated WITH CHECK (public.is_office_member() AND user_id = auth.uid());

DROP POLICY IF EXISTS "obligation_types_update" ON public.obligation_types;
CREATE POLICY "obligation_types_update" ON public.obligation_types
  FOR UPDATE TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "obligation_types_delete" ON public.obligation_types;
CREATE POLICY "obligation_types_delete" ON public.obligation_types
  FOR DELETE TO authenticated USING (public.is_office_member());

-- client_obligations
ALTER TABLE public.client_obligations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "client_obligations_select" ON public.client_obligations;
CREATE POLICY "client_obligations_select" ON public.client_obligations
  FOR SELECT TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "client_obligations_insert" ON public.client_obligations;
CREATE POLICY "client_obligations_insert" ON public.client_obligations
  FOR INSERT TO authenticated WITH CHECK (public.is_office_member() AND user_id = auth.uid());

DROP POLICY IF EXISTS "client_obligations_update" ON public.client_obligations;
CREATE POLICY "client_obligations_update" ON public.client_obligations
  FOR UPDATE TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "client_obligations_delete" ON public.client_obligations;
CREATE POLICY "client_obligations_delete" ON public.client_obligations
  FOR DELETE TO authenticated USING (public.is_office_member());

-- tasks
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tasks_select" ON public.tasks;
CREATE POLICY "tasks_select" ON public.tasks
  FOR SELECT TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "tasks_insert" ON public.tasks;
CREATE POLICY "tasks_insert" ON public.tasks
  FOR INSERT TO authenticated WITH CHECK (public.is_office_member() AND user_id = auth.uid());

DROP POLICY IF EXISTS "tasks_update" ON public.tasks;
CREATE POLICY "tasks_update" ON public.tasks
  FOR UPDATE TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "tasks_delete" ON public.tasks;
CREATE POLICY "tasks_delete" ON public.tasks
  FOR DELETE TO authenticated USING (public.is_office_member());

-- pending_docs
ALTER TABLE public.pending_docs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pending_docs_select" ON public.pending_docs;
CREATE POLICY "pending_docs_select" ON public.pending_docs
  FOR SELECT TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "pending_docs_insert" ON public.pending_docs;
CREATE POLICY "pending_docs_insert" ON public.pending_docs
  FOR INSERT TO authenticated WITH CHECK (public.is_office_member() AND user_id = auth.uid());

DROP POLICY IF EXISTS "pending_docs_update" ON public.pending_docs;
CREATE POLICY "pending_docs_update" ON public.pending_docs
  FOR UPDATE TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "pending_docs_delete" ON public.pending_docs;
CREATE POLICY "pending_docs_delete" ON public.pending_docs
  FOR DELETE TO authenticated USING (public.is_office_member());

-- holds
ALTER TABLE public.holds ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "holds_select" ON public.holds;
CREATE POLICY "holds_select" ON public.holds
  FOR SELECT TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "holds_insert" ON public.holds;
CREATE POLICY "holds_insert" ON public.holds
  FOR INSERT TO authenticated WITH CHECK (public.is_office_member() AND user_id = auth.uid());

DROP POLICY IF EXISTS "holds_update" ON public.holds;
CREATE POLICY "holds_update" ON public.holds
  FOR UPDATE TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "holds_delete" ON public.holds;
CREATE POLICY "holds_delete" ON public.holds
  FOR DELETE TO authenticated USING (public.is_office_member());

-- monthly_payments
ALTER TABLE public.monthly_payments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "monthly_payments_select" ON public.monthly_payments;
CREATE POLICY "monthly_payments_select" ON public.monthly_payments
  FOR SELECT TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "monthly_payments_insert" ON public.monthly_payments;
CREATE POLICY "monthly_payments_insert" ON public.monthly_payments
  FOR INSERT TO authenticated WITH CHECK (public.is_office_member() AND user_id = auth.uid());

DROP POLICY IF EXISTS "monthly_payments_update" ON public.monthly_payments;
CREATE POLICY "monthly_payments_update" ON public.monthly_payments
  FOR UPDATE TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "monthly_payments_delete" ON public.monthly_payments;
CREATE POLICY "monthly_payments_delete" ON public.monthly_payments
  FOR DELETE TO authenticated USING (public.is_office_member());

-- -------------------------------------------------------------------------
-- 5. Garante tabela e policies RLS de public.office_settings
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
  FOR SELECT TO authenticated USING (public.is_office_member());

DROP POLICY IF EXISTS "office_settings_insert" ON public.office_settings;
CREATE POLICY "office_settings_insert" ON public.office_settings
  FOR INSERT TO authenticated WITH CHECK (public.is_office_member());

DROP POLICY IF EXISTS "office_settings_update" ON public.office_settings;
CREATE POLICY "office_settings_update" ON public.office_settings
  FOR UPDATE TO authenticated
  USING (public.is_office_member())
  WITH CHECK (public.is_office_member());

DROP POLICY IF EXISTS "office_settings_delete" ON public.office_settings;
CREATE POLICY "office_settings_delete" ON public.office_settings
  FOR DELETE TO authenticated USING (public.is_office_member());

-- -------------------------------------------------------------------------
-- 6. Conferência imediata no Supabase SQL Editor
-- -------------------------------------------------------------------------
SELECT email, label, created_at FROM public.authorized_emails ORDER BY created_at;
