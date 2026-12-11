# Medix — Smart Multi-Specialty Patient Record & Clinical Assistant

**Medix** is a medical web application (**Next.js 15 + React 19 + Tailwind CSS v4 + Supabase**) built around a **Patient-First** medical record across all specialties (Cardiology, Internal Medicine, Endocrinology, Nephrology, Orthopedics, Dentistry, etc.), with instant and secure doctor access during consultations.

---

## 1. Vision & Goals
1. **Unified Patient Medical Record:** Consolidates medications, allergies, prescription images, lab results and reports, hospital admissions, and IV infusions into a single timeline (`Timeline` + `ActivityHeatmap`).
2. **Cross-Specialty Medication Safety:** Checks every proposed medication across 3 layers (direct and cross-reactivity allergies, drug-drug interactions with other specialties' medications, and lab contraindications such as renal function and coagulation).
3. **Fast & Secure Clinic Sharing:** Uses a temporary **QR code** that gives the doctor an AI-generated summary of years of patient history in seconds, along with a clear post-visit care plan for the patient.

---

## 2. Current Project Structure (`src/`)
- `src/app/page.tsx` — Login screen (50/50 Split Screen) + quick demo login and new patient registration (`/api/auth/register`).
- `src/app/patient/page.tsx` — Patient Portal (Sidebar + Vertical Timeline + Medical Green `ActivityHeatmap` + image/PDF upload for prescriptions and labs + QR generation).
- `src/app/doctor/page.tsx` — Doctor Portal (Patient Directory + QR verification + 4-step consultation workflow).
- `src/app/kaggle/page.tsx` — Data explorer for `data/kaggle_heart_disease_benchmark.csv`.
- `src/components/` — `MedixNav.tsx` (Floating Top + Bottom Dock + Dark Mode), `ActivityHeatmap.tsx`, `icons.tsx` (`react-iconly`).
- `src/lib/ai/` — `clinical-kb.ts`, `summarizer-agent.ts`, `safety-agent.ts`, `voice-agent.ts`.
- `src/lib/store.ts` & `src/lib/upload.ts` — Demo data store and file uploads to `public/uploads/`.
- `supabase/migrations/001_initial_schema.sql` — PostgreSQL + RLS schema ready for Supabase integration.

---

## 3. Visual Identity
- **Design System:** **Ink & Signal** (warm light mode + `Dark Mode`) with **Medical Green** (`#059669` / `#10b981`) as the primary accent.
- **Icons:** `react-iconly` (`curved` set).

---

## 4. Quick Start & Demo Accounts
```bash
npm install
npm run dev      # http://localhost:3000
```
- **Patients:** `patient1`..`patient7` (Password: `pass101`..`pass107`)
- **Doctors:** `dr.ahmed` or `dr.sara` (Password: `doctor123`)

---

## 5. Planned Next Milestones
- [ ] **Dual Onboarding:** Create patient accounts from the clinic using a mobile number + `Claim Code` with duplicate prevention.
- [ ] **Dynamic Rotating QR:** Rotate QR codes every 60–90 seconds + `6-digit PIN`, decoupling consultation session duration (20–30 minutes) and notifying the patient.
- [ ] **Flexible Care Plan for All Specialties:** 3 fixed core sections (Treatment, Emergency, Follow-up) + optional specialty-specific badges.
- [ ] **Direct Doctor QR Access** without mandatory login + full integration with Supabase Auth & Storage.
