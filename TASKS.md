# Medix — Project Brief & Team Task Breakdown

## 1. ملخص المشروع (Project Brief)

**Medix** هو تطبيق ويب طبي (**Next.js 15 App Router + React 19 + TypeScript + Tailwind CSS v4 + Supabase**) مبني على مفهوم **الملف الطبي الموحّد تحت تحكم المريض (Patient-First EHR)**:

- **ملف واحد لكل التخصصات:** يجمع تاريخ المريض من مختلف التخصصات (القلب، الباطنة، العظام، السكري والضغط...) في خط زمني موحّد (`Timeline` + `ActivityHeatmap`) يشمل الزيارات السريرية، الأدوية والروشتات، التحاليل الطبية، ودخول المستشفيات والمحاليل.
- **مشاركة آمنة ومؤقتة للطبيب:** يطلب الطبيب فتح ملف المريض، فيوافق المريض ويصدر له كود مشاركة و**QR Code** مؤقت بمدة محددة، مع تسجيل كل عملية فتح أو وصف دواء في سجل وصول غير قابل للتعديل (`access_logs`).
- **مساعد طبي ذكي وفحص تعارض الأدوية ثلاثي الطبقات:**
  1. فحص الحساسية الدوائية المباشرة والمتصالبة.
  2. فحص التفاعلات الدوائية (`drug_interactions`) من جدول مرجعي موثّق بالمصدر العلمي والخطورة.
  3. فحص الموانع المخبرية (مثل وظائف الكلى والتخثر).
  - بالإضافة إلى تلخيص ذكي لملف المريض في 5 سطور مع طبقة كاش (`record_hash`) وخطة بديلة (`fallback`)، واستخراج خطة الرعاية من الصوت (`voice-extract`)، ومساعد محادثة للمريض (`patient-chat`).
- **البيانات:** بيانات صناعية بالكامل (`Synthetic Data`) داخل `data/*.csv` و`scripts/seed.mts`.

---

## 2. تقسيمة التاسكات على الفريق (7 أدوار)

| # | الدور | النطاق الأساسي والمسؤولية | الملفات والمخرجات | الحالة |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Backend & API** | نقاط النهاية (API Routes)، المصادقة وإدارة الجلسات، مسار الموافقة وQR، وفحص تعارضات الأدوية | `src/app/api/**`, `src/lib/auth.ts`, `src/lib/validation.ts`, `src/lib/upload.ts`, `src/middleware.ts` | مكتمل |
| **2** | **Database & Schema** | تصميم الجداول والعلاقات والقيود (RLS، منع تعديل `access_logs`، ترتيب أزواج التعارض) وسكربت الـ Seed | `supabase/migrations/001_initial_schema.sql`, `supabase/migrations/002_clinical_interactions_consent_audit.sql`, `scripts/seed.mts` | مكتمل |
| **3** | **Doctor Portal UI** | واجهة الطبيب، البحث عن المرضى، تبويبات ملف المريض، مودال طلب الموافقة، نموذج الروشتة وتحذير التعارض | `src/app/doctor/page.tsx`, `src/components/doctor/*`, `src/components/SeverityBadge.tsx`, `src/components/Toast.tsx` | مكتمل |
| **4** | **Patient Portal UI + التجميع والـ Testing (صاحب الريبو)** | واجهة المريض، نظام التصميم (Ink & Signal + Dark/Light)، الـ Heatmap، الـ Sidebar المتجاوب، **بالإضافة إلى تجميع الفروع (Merge & Integration)، والـ E2E Testing، وحل التعارضات وضبط استقرار البناء** | `src/app/patient/page.tsx`, `src/app/page.tsx`, `src/app/layout.tsx`, `src/components/MedixNav.tsx`, `src/components/ActivityHeatmap.tsx`, `src/components/MedixSkeleton.tsx`, `src/components/PhoneInput.tsx`, `src/components/ProgressiveBlur.tsx` | مكتمل |
| **5** | **AI Clinical Copilot & Evaluation** | محرك فحص الأدوية ثلاثي الطبقات، التلخيص 5 سطور + الكاش + البديل، الاستخراج الصوتي، شات المريض، وسكربت التقييم (10 حالات) | `src/lib/ai/*`, `src/app/api/ai/*`, `scripts/eval-mvp.mts` | مكتمل |
| **6** | **Synthetic Data & Drug Interactions** | تجهيز ملفات الـ CSV للمرضى الوهميين، الزيارات، التحاليل، الأدوية، وجدول التعارضات الموثق بالمصادر | `data/*.csv` (`patients.csv`, `doctors.csv`, `drugs.csv`, `drug_interactions.csv`, `visits.csv`, `medications.csv`, `labs.csv`, `hospitalizations.csv`) | مكتمل |
| **7** | **Live Notifications, Patient Safety UX & Emergency/Lab Analytics** | تفعيل مركز الإشعارات الحي، تحديثات تجربة الموافقة والعداد التنازلي، بطاقة الطوارئ القابلة للطباعة، رسوم تطور التحاليل، وتعديل ملف المريض | تفاصيل التسليم بالأسفل (Feature Branch مستقل) | **التاسك الجديد المقترح** |

---

## 3. تفاصيل Task 7 (المطلوب تنفيذه في برانش مستقل)

**اسم البرانش المقترح:** `feat/patient-ux-emergency-trends`

### المهام المطلوبة (5 مخرجات متكاملة)

1. **مركز إشعارات حقيقي وتحديث تلقائي (`Live Notifications Center + Polling`)**
   - استبدال شارة الرقم الثابت `1` والرسالة الثابتة في [`src/components/MedixNav.tsx`](src/components/MedixNav.tsx) بـ props اختيارية للإشعارات (`notifications`, `onMarkAllRead`).
   - ربط الإشعارات في [`src/app/patient/page.tsx`](src/app/patient/page.tsx) بطلبات الموافقة المعلقة (`pendingRequests`)، الجلسات النشطة القريبة من الانتهاء (`activeConsents`)، عمليات فتح الملف (`accessLogs`)، والتحاليل الحرجة (`critical`).
   - إضافة Polling نظيف كل 10–15 ثانية لتحديث الطلبات وسجل الوصول بدون إعادة تحميل الصفحة.

2. **اختيار مدة الموافقة + العداد التنازلي الحي (`Consent Duration & Live Timer`)**
   - إتاحة اختيار مدة المشاركة (`5` / `15` / `60` دقيقة) عند موافقة المريض بدلاً من تثبيتها على 15 دقيقة.
   - إضافة عداد تنازلي حي بالثواني (`MM:SS` عبر `setInterval`) في كارت المشاركة النشطة وفي مودال رمز الـ QR.

3. **بطاقة الطوارئ الطبية وطباعة التقرير (`Emergency Card & Print PDF`)**
   - إنشاء مكوّن [`src/components/EmergencyCardModal.tsx`](src/components/EmergencyCardModal.tsx) *(ملف جديد)* يُفتح من زر **"بطاقة الطوارئ"** في شريط بروفايل المريض.
   - عرض الاسم، العمر، فصيلة الدم، التشخيص الأساسي، الحساسيات الدوائية، الأدوية الحالية، وكود QR سريع.
   - دعم الطباعة / الحفظ كـ PDF بضغطة زر مع تنسيق `@media print` لإخفاء القوائم الجانبية وطباعة البطاقة بشكل نظيف.

4. **مخطط تطور نتائج التحاليل (`Interactive Lab Trends Chart`)**
   - إنشاء مكوّن [`src/components/LabTrendsChart.tsx`](src/components/LabTrendsChart.tsx) *(ملف جديد)* برسم بياني SVG متجاوب متوافق مع الوضع النهاري والليلي (بدون مكتبات ثقيلة).
   - عرضه داخل تبويب **"نتائج التحاليل"** في صفحة المريض لتوضيح تغيّر القيم عبر التواريخ مقارنة بالحد الطبيعي (`normal_range`) مع تمييز القيم المرتفعة والحرجة (`high` / `critical`).

5. **تعديل بيانات المريض الأساسية (`Patient Profile Quick Edit`)**
   - إنشاء Endpoint جديد [`src/app/api/patients/[id]/profile/route.ts`](src/app/api/patients/[id]/profile/route.ts) *(ملف جديد)* يدعم `PATCH` للمريض الموثق لتحديث `phone` و`blood_type` فقط بعد التحقق باستخدام [`src/lib/validation.ts`](src/lib/validation.ts).
   - إضافة زر ومودال تعديل البيانات في بروفايل المريض.

### معايير القبول (Acceptance Criteria)
- عدم المساس بمنطق المصادقة، أمان الموافقات (`consent`)، أو محرك تعارض الأدوية ثلاثي الطبقات.
- الالتزام بنظام التصميم الحالي (`Ink & Signal`، متغيرات `globals.css`، دعم RTL والوضع الليلي والنهاري).
- نجاح `npm run build` بدون أي أخطاء TypeScript أو ESLint قبل فتح الـ Pull Request.

---

### برومبت جاهز لتنفيذ Task 7 بالـ Agent

```text
Task 7 — Live Notifications, Patient Safety UX, Emergency Card & Lab Trends

Work on a new feature branch `feat/patient-ux-emergency-trends` from `main`.
Keep existing Auth, Consent security rules, and 3-layer drug safety logic untouched.
Follow the exact UI design system (Ink & Signal, Tailwind v4 tokens in src/app/globals.css, RTL Arabic, Dark/Light mode support).

Implement the following 5 deliverables:

1. Live Notifications Center (`src/components/MedixNav.tsx` + `src/app/patient/page.tsx`):
   - Replace the hardcoded "1" badge and static notification message in `MedixNav` with optional `notifications` props (id, title, body, time, type, unread, onClick) and `onMarkAllRead`.
   - Feed real notifications from `pendingRequests`, expiring `activeConsents`, recent `accessLogs`, and `critical` labs.
   - Add clean 10-second polling in `src/app/patient/page.tsx` so new consent requests and access log entries appear automatically without manual page reload.

2. Patient Consent Duration Picker & Live Countdown (`src/app/patient/page.tsx`):
   - Allow the patient to choose 5, 15, or 60 minutes when approving a consent request instead of hardcoded 15 min.
   - Add a live `MM:SS` countdown timer (using `setInterval`) in both the active consent banner and the QR modal.

3. Emergency Card & Printable Clinical Summary (`src/components/EmergencyCardModal.tsx` + `@media print`):
   - Add an "بطاقة الطوارئ" button in the patient profile sidebar.
   - Display a clean card with full name, age, blood type, primary diagnosis, allergies (highlighted in danger), current medications, and QR code.
   - Support one-click Print / Save as PDF with clean `@media print` CSS that hides navigation/sidebars and prints only the medical card.

4. Interactive Lab Trends Chart (`src/components/LabTrendsChart.tsx` + `src/app/patient/page.tsx`):
   - Build a responsive SVG line/area chart (no heavy external chart library needed) in the "نتائج التحاليل" tab showing how lab values change over dates against `normal_range`, highlighting `high`/`critical` points with tooltips.

5. Patient Profile Quick Edit (`src/app/api/patients/[id]/profile/route.ts` + modal in `src/app/patient/page.tsx`):
   - Add a `PATCH` endpoint (authenticated, patient-only for their own `id`, validated with `src/lib/validation.ts`) allowing updates to `phone` and `blood_type`.
   - Add an edit button + modal in the patient profile sidebar.

Verify with `npm run build` with zero TypeScript or ESLint errors before opening the PR.
```
