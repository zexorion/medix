# Medix — Smart Multi-Specialty Patient Record & Clinical Assistant

**Medix** is a medical web application (**Next.js 15 + React 19 + Tailwind CSS v4 + Supabase**) built around a **Patient-First** medical record across specialties (Cardiology, Internal Medicine, Orthopedics, etc.), with time-limited doctor access via **6-digit code / QR**, deterministic drug-interaction & allergy safety checks, and an AI clinical summarizer with strict guardrails.

---

## 1. Vision & Core Flow
1. **Patient Consent First:** A doctor requests access; the patient approves a time-limited share (`5 / 15 / 60` minutes) and can revoke it at any moment.
2. **Unified Patient Record:** Consolidates current medications, allergies, lab results, diagnoses, hospitalizations, and visits into a single doctor view (`summary` + `meds` + `labs` + `timeline`) with append-only `access_logs`.
3. **Deterministic Medication Safety:** Checks proposed prescriptions against `data/drug_interactions.csv` (21 documented pairs with medical `source_ref`) and patient `allergies` — never inventing unrecorded warnings.
4. **AI Summarizer Guardrails:** Produces a 5-line Arabic clinical summary and a plain-language patient explanation (`<= 120` words ending with `"الكلام ده شرح لملفك، والقرار للدكتور"`), backed by caching and a deterministic fallback (`builtin-hybrid-cardio-ai`).

---

## 2. Project Structure
- `src/app/page.tsx` — Login screen (50/50 Split Screen) + demo login & registration (`/api/auth/register`).
- `src/app/patient/page.tsx` — Patient Portal (Timeline, `ActivityHeatmap`, consent requests, QR/code sharing, access log).
- `src/app/doctor/page.tsx` — Doctor Portal (Patient search, consent request & code/QR redeem, record tabs, prescription & interaction alert).
- `src/app/kaggle/page.tsx` — Data explorer for `data/kaggle_heart_disease_benchmark.csv`.
- `src/app/api/` — Next.js Route Handlers:
  - Auth: `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`, `/api/auth/register`
  - Consent & QR: `/api/consent/request`, `/api/consent/pending`, `/api/consent/[id]/approve`, `/api/consent/[id]/reject`, `/api/consent/[id]/revoke`, `/api/consent/redeem`, `/api/qr/generate`, `/api/qr/verify`
  - Patient & Clinical: `/api/patients`, `/api/patients/[id]/record`, `/api/patients/[id]/medications`, `/api/patients/[id]/labs`, `/api/patients/[id]/hospitalizations`, `/api/patients/[id]/access-log`, `/api/prescriptions`, `/api/visits`, `/api/drugs`
  - AI & Health: `/api/ai/summary`, `/api/ai/check-meds`, `/api/ai/patient-chat`, `/api/ai/voice-extract`, `/api/health`, `/api/kaggle`
- `src/lib/ai/` — `clinical-kb.ts`, `summarizer-agent.ts`, `safety-agent.ts`, `voice-agent.ts`, `llm-client.ts`.
- `supabase/migrations/` — `001_initial_schema.sql`, `002_clinical_interactions_consent_audit.sql`.
- `data/` — Synthetic CSV datasets (`patients.csv` for `P001`–`P015`, `doctors.csv`, `drugs.csv`, `drug_interactions.csv`, `medications.csv`, `labs.csv`, `visits.csv`, `hospitalizations.csv`).
- `scripts/` — `seed.mts` (`npm run seed` / `npm run seed:dry`) and `eval-mvp.mts` (`npm run eval`).
- `docs/` — Project documentation:
  - [`docs/demo-script.md`](docs/demo-script.md) — 6-minute demo script & fallback plan
  - [`docs/slides.md`](docs/slides.md) — 10-slide presentation content
  - [`docs/test-log.md`](docs/test-log.md) — 10-case evaluation log & integration bug tracker

---

## 3. Setup, Seed & Evaluation

### Prerequisites
1. Copy `.env.local.example` to `.env.local` and fill in your Supabase credentials (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`), plus optional `GEMINI_API_KEY` / `OPENAI_API_KEY`.
2. Install dependencies:
   ```bash
   npm install
   ```

### Database Seed & Dev Server
```bash
npm run seed:dry   # Validate CSV data without writing to DB
npm run seed       # Reset and seed synthetic patients, doctors, drugs & interactions
npm run dev        # Start Next.js on http://localhost:3000
```

### Run 10-Case MVP Evaluation
With the server running and `.env.local` configured:
```bash
MEDIX_BASE_URL=http://localhost:3000 npm run eval
```
*(In PowerShell: `$env:MEDIX_BASE_URL="http://localhost:3000"; npm run eval`)*

---

## 4. Demo Accounts (Synthetic Data)
- **Patients (`P001`–`P015`):** `patient1`..`patient15` (Passwords: `pass101`..`pass115`)
  - `P001` (`patient1` / `pass101`) — Warfarin + Penicillin allergy (key high-risk demo scenario with `Ibuprofen`)
  - `P004` (`patient4` / `pass104`) — No interaction scenario (`Metformin` + `Paracetamol`)
  - `P007` (`patient7` / `pass107`) — Drug allergy scenario (`Penicillin` / `Amoxicillin`)
  - `P014`, `P015` (`patient14`, `patient15`) — Thin records (first visit only)
- **Doctors:** `dr.ahmed` or `dr.sara` (Password: `doctor123`)
