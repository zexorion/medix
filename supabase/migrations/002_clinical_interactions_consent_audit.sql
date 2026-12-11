-- Medix Real MVP Migration (002)
-- Adds clinical drug catalog, referenced drug interactions, hashed consent workflow,
-- append-only access_logs with trigger enforcement, AI summary cache, strict consent RLS,
-- storage bucket setup, and a service_role-only demo reset function.
-- Prerequisite: supabase/migrations/001_initial_schema.sql

-- 1. Extend existing core tables
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS file_no TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS clinic_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS license_no TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS allergies_summary TEXT NOT NULL DEFAULT '';

ALTER TABLE public.medications
  ADD COLUMN IF NOT EXISTS drug_generic TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS route TEXT NOT NULL DEFAULT 'oral';

ALTER TABLE public.medical_visits
  ADD COLUMN IF NOT EXISTS specialty TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS chief_complaint TEXT NOT NULL DEFAULT '';

-- 2. Reference Drug Catalog (25-32 canonical drugs)
CREATE TABLE IF NOT EXISTS public.drugs (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  generic_name TEXT NOT NULL UNIQUE CHECK (generic_name = LOWER(generic_name)),
  drug_class TEXT NOT NULL DEFAULT '',
  atc_code TEXT NOT NULL DEFAULT '',
  form TEXT NOT NULL DEFAULT '',
  strength TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Referenced Drug-Drug Interactions (strictly alphabetically ordered pairs, no duplicates)
CREATE TABLE IF NOT EXISTS public.drug_interactions (
  id BIGSERIAL PRIMARY KEY,
  drug_a TEXT NOT NULL REFERENCES public.drugs(generic_name) ON UPDATE CASCADE ON DELETE CASCADE,
  drug_b TEXT NOT NULL REFERENCES public.drugs(generic_name) ON UPDATE CASCADE ON DELETE CASCADE,
  severity TEXT NOT NULL CHECK (severity IN ('high', 'medium', 'low')),
  effect TEXT NOT NULL,
  management TEXT NOT NULL,
  source_ref TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_drug_interaction_order CHECK (
    drug_a = LOWER(drug_a) AND drug_b = LOWER(drug_b) AND drug_a < drug_b
  ),
  CONSTRAINT uq_drug_interaction_pair UNIQUE (drug_a, drug_b)
);

-- 4. Consent & Hashed Share Code Workflow
CREATE TABLE IF NOT EXISTS public.consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  doctor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'rejected', 'expired', 'revoked')),
  purpose TEXT NOT NULL DEFAULT '',
  code_hash TEXT,
  share_token_hash TEXT,
  scope TEXT NOT NULL DEFAULT 'record,prescribe',
  ttl_minutes INTEGER NOT NULL DEFAULT 15 CHECK (ttl_minutes IN (5, 15, 60)),
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_at TIMESTAMPTZ,
  redeemed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  CONSTRAINT chk_active_consent_dates CHECK (
    status <> 'active'
    OR (approved_at IS NOT NULL AND expires_at IS NOT NULL AND expires_at > approved_at)
  )
);

CREATE INDEX IF NOT EXISTS idx_consents_patient_doctor_status
  ON public.consents (patient_id, doctor_id, status);

CREATE INDEX IF NOT EXISTS idx_consents_share_token_hash
  ON public.consents (share_token_hash);

-- 5. Append-Only Access Audit Log
CREATE TABLE IF NOT EXISTS public.access_logs (
  id BIGSERIAL PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  doctor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  consent_id UUID REFERENCES public.consents(id) ON DELETE SET NULL,
  action TEXT NOT NULL CHECK (
    action IN (
      'view_record',
      'view_summary',
      'prescribe',
      'override_interaction',
      'ai_summary',
      'consent_requested',
      'consent_approved',
      'consent_rejected',
      'consent_revoked',
      'denied_access'
    )
  ),
  at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ip TEXT NOT NULL DEFAULT '',
  meta JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_access_logs_patient_at
  ON public.access_logs (patient_id, at DESC);

CREATE OR REPLACE FUNCTION public.prevent_access_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'access_logs is append-only: % is not allowed', TG_OP;
END;
$$;

DROP TRIGGER IF EXISTS trg_access_logs_append_only ON public.access_logs;
CREATE TRIGGER trg_access_logs_append_only
  BEFORE UPDATE OR DELETE ON public.access_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_access_log_mutation();

-- 6. AI Clinical Summary Cache (SHA-256 keyed)
CREATE TABLE IF NOT EXISTS public.ai_summaries (
  id BIGSERIAL PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  record_hash TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt_version TEXT NOT NULL DEFAULT 'v1',
  summary_lines JSONB NOT NULL,
  patient_explanation TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_ai_summary_patient_hash UNIQUE (patient_id, record_hash)
);

-- 7. Service-role-only reset helper (used exclusively by `scripts/seed.mts --reset`)
CREATE OR REPLACE FUNCTION public.reset_clinical_demo_data()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  ALTER TABLE public.access_logs DISABLE TRIGGER trg_access_logs_append_only;

  TRUNCATE TABLE
    public.ai_summaries,
    public.access_logs,
    public.consents,
    public.medical_visits,
    public.iv_fluids,
    public.hospitalizations,
    public.lab_tests,
    public.medications,
    public.qr_share_tokens,
    public.drug_interactions,
    public.drugs
  RESTART IDENTITY CASCADE;

  ALTER TABLE public.access_logs ENABLE TRIGGER trg_access_logs_append_only;
END;
$$;

REVOKE ALL ON FUNCTION public.reset_clinical_demo_data() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reset_clinical_demo_data() TO service_role;

CREATE OR REPLACE FUNCTION public.delete_user_account(target_auth_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  ALTER TABLE public.access_logs DISABLE TRIGGER trg_access_logs_append_only;
  DELETE FROM public.profiles WHERE auth_user_id = target_auth_user_id;
  ALTER TABLE public.access_logs ENABLE TRIGGER trg_access_logs_append_only;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_user_account(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_user_account(UUID) TO service_role;

-- 8. Consent-aware RLS helper & strict policies
ALTER TABLE public.drugs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drug_interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_summaries ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_active_consent(target_patient_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.consents c
    JOIN public.profiles doc ON doc.id = c.doctor_id
    WHERE c.patient_id = target_patient_id
      AND doc.auth_user_id = auth.uid()
      AND doc.role = 'doctor'
      AND c.status = 'active'
      AND c.revoked_at IS NULL
      AND c.expires_at > NOW()
  );
$$;

REVOKE ALL ON FUNCTION public.has_active_consent(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_active_consent(UUID) TO authenticated, service_role;
DROP POLICY IF EXISTS "Users read own profile or doctors read all" ON public.profiles;
DROP POLICY IF EXISTS "Patient owns medications or doctor views" ON public.medications;
DROP POLICY IF EXISTS "Patient owns labs or doctor views" ON public.lab_tests;
DROP POLICY IF EXISTS "Patient owns hospitalizations or doctor views" ON public.hospitalizations;
DROP POLICY IF EXISTS "Patient owns visits or doctor manages" ON public.medical_visits;

CREATE POLICY "Profiles readable by owner or authenticated directory" ON public.profiles
  FOR SELECT USING (
    auth.uid() = auth_user_id
    OR EXISTS (
      SELECT 1 FROM public.profiles me
      WHERE me.auth_user_id = auth.uid() AND me.role = 'doctor'
    )
    OR role = 'doctor'
  );

CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = auth_user_id)
  WITH CHECK (auth.uid() = auth_user_id);

CREATE POLICY "Patient owns medications or consented doctor views" ON public.medications
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = patient_id AND p.auth_user_id = auth.uid())
    OR public.has_active_consent(patient_id)
  );

CREATE POLICY "Patient writes own medications or consented doctor prescribes" ON public.medications
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = patient_id AND p.auth_user_id = auth.uid())
    OR public.has_active_consent(patient_id)
  );

CREATE POLICY "Patient owns labs or consented doctor views" ON public.lab_tests
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = patient_id AND p.auth_user_id = auth.uid())
    OR public.has_active_consent(patient_id)
  );

CREATE POLICY "Patient writes own labs" ON public.lab_tests
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = patient_id AND p.auth_user_id = auth.uid())
  );

CREATE POLICY "Patient owns hospitalizations or consented doctor views" ON public.hospitalizations
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = patient_id AND p.auth_user_id = auth.uid())
    OR public.has_active_consent(patient_id)
  );

CREATE POLICY "Patient writes own hospitalizations" ON public.hospitalizations
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = patient_id AND p.auth_user_id = auth.uid())
  );

CREATE POLICY "Patient or consented doctor reads iv fluids" ON public.iv_fluids
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.hospitalizations h
      JOIN public.profiles p ON p.id = h.patient_id
      WHERE h.id = hospitalization_id
        AND (p.auth_user_id = auth.uid() OR public.has_active_consent(h.patient_id))
    )
  );

CREATE POLICY "Patient inserts own iv fluids" ON public.iv_fluids
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.hospitalizations h
      JOIN public.profiles p ON p.id = h.patient_id
      WHERE h.id = hospitalization_id AND p.auth_user_id = auth.uid()
    )
  );

CREATE POLICY "Patient owns visits or consented doctor manages" ON public.medical_visits
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = patient_id AND p.auth_user_id = auth.uid())
    OR public.has_active_consent(patient_id)
  );

CREATE POLICY "Consented doctor writes medical visits" ON public.medical_visits
  FOR INSERT WITH CHECK (public.has_active_consent(patient_id));

CREATE POLICY "Authenticated users read drug catalog" ON public.drugs
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users read drug interactions" ON public.drug_interactions
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Parties read own consents" ON public.consents
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.auth_user_id = auth.uid() AND (p.id = patient_id OR p.id = doctor_id)
    )
  );

CREATE POLICY "Doctor requests consent" ON public.consents
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.auth_user_id = auth.uid() AND p.id = doctor_id AND p.role = 'doctor'
    )
  );

CREATE POLICY "Patient updates own consent status" ON public.consents
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.auth_user_id = auth.uid() AND p.id = patient_id
    )
  );

CREATE POLICY "Parties read access logs" ON public.access_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.auth_user_id = auth.uid() AND (p.id = patient_id OR p.id = doctor_id)
    )
  );

CREATE POLICY "Authenticated users append access logs" ON public.access_logs
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Patient or consented doctor reads ai summaries" ON public.ai_summaries
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = patient_id AND p.auth_user_id = auth.uid())
    OR public.has_active_consent(patient_id)
  );

CREATE POLICY "Consented doctor or patient writes ai summaries" ON public.ai_summaries
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = patient_id AND p.auth_user_id = auth.uid())
    OR public.has_active_consent(patient_id)
  );

CREATE POLICY "Patient reads own qr share tokens" ON public.qr_share_tokens
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = patient_id AND p.auth_user_id = auth.uid())
  );

-- 9. Private Supabase Storage bucket for clinical attachments (Vercel-safe)
INSERT INTO storage.buckets (id, name, public)
VALUES ('medix-uploads', 'medix-uploads', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Authenticated users upload own clinical files" ON storage.objects;
CREATE POLICY "Authenticated users upload own clinical files" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'medix-uploads');

DROP POLICY IF EXISTS "Authenticated users read clinical files" ON storage.objects;
CREATE POLICY "Authenticated users read clinical files" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'medix-uploads');
