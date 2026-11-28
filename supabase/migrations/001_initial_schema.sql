-- Medix (CardioAI + MediTrack AI Unified) — Supabase PostgreSQL Schema
-- Run this migration in your Supabase SQL Editor or via `supabase db push`

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Profiles (Patients & Doctors)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('patient', 'doctor')),
  full_name TEXT NOT NULL,
  age INTEGER DEFAULT 0,
  gender TEXT DEFAULT '',
  blood_type TEXT DEFAULT '',
  primary_diagnosis TEXT DEFAULT '',
  chronic_conditions TEXT DEFAULT '',
  specialty TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Medications & Allergies
CREATE TABLE IF NOT EXISTS public.medications (
  id BIGSERIAL PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  drug_class TEXT DEFAULT '',
  dosage TEXT DEFAULT '',
  frequency TEXT DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('current', 'past', 'allergy')),
  start_date TEXT DEFAULT '',
  end_date TEXT DEFAULT '',
  reaction_severity TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  prescription_image_url TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Lab Tests
CREATE TABLE IF NOT EXISTS public.lab_tests (
  id BIGSERIAL PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  test_name TEXT NOT NULL,
  value DOUBLE PRECISION NOT NULL,
  unit TEXT DEFAULT '',
  normal_range TEXT DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('normal', 'high', 'low', 'critical')),
  test_date TEXT NOT NULL,
  lab_name TEXT DEFAULT '',
  report_file_url TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Hospitalizations
CREATE TABLE IF NOT EXISTS public.hospitalizations (
  id BIGSERIAL PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  admission_date TEXT NOT NULL,
  discharge_date TEXT DEFAULT '',
  hospital_name TEXT NOT NULL,
  department TEXT DEFAULT '',
  crisis_reason TEXT NOT NULL,
  summary TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. IV Fluids (Linked to Hospitalizations)
CREATE TABLE IF NOT EXISTS public.iv_fluids (
  id BIGSERIAL PRIMARY KEY,
  hospitalization_id BIGINT NOT NULL REFERENCES public.hospitalizations(id) ON DELETE CASCADE,
  fluid_name TEXT NOT NULL,
  quantity_ml INTEGER NOT NULL DEFAULT 0,
  infusion_rate TEXT DEFAULT '',
  administered_date TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Medical Visits (4-Step Doctor Copilot Records)
CREATE TABLE IF NOT EXISTS public.medical_visits (
  id BIGSERIAL PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  doctor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  visit_date TEXT NOT NULL,
  ai_pre_visit_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  doctor_notes TEXT DEFAULT '',
  patient_needs TEXT DEFAULT '',
  proposed_meds_check JSONB NOT NULL DEFAULT '[]'::jsonb,
  approved_medications JSONB NOT NULL DEFAULT '[]'::jsonb,
  audio_file_url TEXT DEFAULT '',
  raw_transcript TEXT DEFAULT '',
  diet_instructions TEXT DEFAULT '',
  exercise_instructions TEXT DEFAULT '',
  lifestyle_warnings TEXT DEFAULT '',
  follow_up_plan TEXT DEFAULT '',
  ai_patient_summary TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Temporary 15-Minute QR Share Tokens
CREATE TABLE IF NOT EXISTS public.qr_share_tokens (
  id BIGSERIAL PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hospitalizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.iv_fluids ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qr_share_tokens ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Patients see only their own rows; Doctors can read/write clinical records
CREATE POLICY "Users read own profile or doctors read all" ON public.profiles
  FOR SELECT USING (
    auth.uid() = auth_user_id OR
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.auth_user_id = auth.uid() AND p.role = 'doctor')
  );

CREATE POLICY "Patient owns medications or doctor views" ON public.medications
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = patient_id AND p.auth_user_id = auth.uid()) OR
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.auth_user_id = auth.uid() AND p.role = 'doctor')
  );

CREATE POLICY "Patient owns labs or doctor views" ON public.lab_tests
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = patient_id AND p.auth_user_id = auth.uid()) OR
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.auth_user_id = auth.uid() AND p.role = 'doctor')
  );

CREATE POLICY "Patient owns hospitalizations or doctor views" ON public.hospitalizations
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = patient_id AND p.auth_user_id = auth.uid()) OR
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.auth_user_id = auth.uid() AND p.role = 'doctor')
  );

CREATE POLICY "Patient owns visits or doctor manages" ON public.medical_visits
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = patient_id AND p.auth_user_id = auth.uid()) OR
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.auth_user_id = auth.uid() AND p.role = 'doctor')
  );
