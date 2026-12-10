# Medix — السجل المرضي الذكي متعدد التخصصات ومساعد الطبيب

**Medix** هو تطبيق ويب طبي (**Next.js 15 + React 19 + Tailwind CSS v4 + Supabase**) يجعل **المريض محور السجل الطبي (Patient-First)** عبر كل التخصصات الطبية (القلب، الباطنة، السكري، الكلى، العظام، الأسنان، إلخ)، مع وصول فوري وآمن للطبيب أثناء الكشف.

---

## 1. الفكرة والهدف
1. **سجل طبي موحد للمريض:** يجمع الأدوية، الحساسيات، صور الروشتات، نتائج وتقارير التحاليل، ودخولات المستشفى والمحاليل الوريدية في خط زمني واحد (`Timeline` + `ActivityHeatmap`).
2. **أمان دوائي عبر كل التخصصات:** فحص كل دواء مقترح عبر 3 طبقات (الحساسية المباشرة والمتقاطعة، التداخلات مع أدوية التخصصات الأخرى، وتعارض التحاليل مثل وظائف الكلى والسيولة).
3. **مشاركة سريعة وآمنة في العيادة:** عبر كود **QR مؤقت** يفتح للطبيب ملخصاً ذكياً لسنوات المريض في ثوانٍ، مع خطة رعاية واضحة للمريض بعد الخروج.

---

## 2. الهيكل الحالي للمشروع (`src/`)
- `src/app/page.tsx` — شاشة الدخول (50/50 Split Screen) + دخول سريع للتجربة وتسجيل مريض جديد (`/api/auth/register`).
- `src/app/patient/page.tsx` — بوابة المريض (Sidebar + Vertical Timeline + `ActivityHeatmap` بالأخضر الطبي + رفع صور/PDF للروشتات والتحاليل + توليد QR).
- `src/app/doctor/page.tsx` — بوابة الطبيب (دليل المرضى + التحقق من QR + مسار الكشف ذو الـ 4 خطوات).
- `src/app/kaggle/page.tsx` — استعراض بيانات `data/kaggle_heart_disease_benchmark.csv`.
- `src/components/` — `MedixNav.tsx` (Floating Top + Bottom Dock + Dark Mode)، `ActivityHeatmap.tsx`، `icons.tsx` (`react-iconly`).
- `src/lib/ai/` — `clinical-kb.ts`، `summarizer-agent.ts`، `safety-agent.ts`، `voice-agent.ts`.
- `src/lib/store.ts` & `src/lib/upload.ts` — مخزن البيانات التجريبي ورفع الملفات إلى `public/uploads/`.
- `supabase/migrations/001_initial_schema.sql` — مخطط PostgreSQL + RLS الجاهز للربط مع Supabase.

---

## 3. الهوية البصرية
- **النظام:** **Ink & Signal** (الوضع النهاري الدافئ + الوضع الليلي `Dark Mode`) مع اللون الأساسي **الأخضر الطبي** (`#059669` / `#10b981`).
- **الأيقونات:** `react-iconly` (`curved` set).

---

## 4. التشغيل السريع وحسابات الاختبار
```bash
npm install
npm run dev      # http://localhost:3000
```
- **المرضى:** `patient1`..`patient7` (كلمة المرور: `pass101`..`pass107`)
- **الأطباء:** `dr.ahmed` أو `dr.sara` (كلمة المرور: `doctor123`)

---

## 5. التطويرات القادمة المتفق عليها (Next Milestones)
- [ ] **Dual Onboarding:** إنشاء حساب للمريض من العيادة برقم الموبايل + `Claim Code` ومنع التكرار.
- [ ] **Dynamic Rotating QR:** تجديد كود الـ QR كل 60–90 ثانية + `6-digit PIN` مع فصل مدة جلسة الكشف (20–30 دقيقة) وإشعار المريض.
- [ ] **خطة رعاية مرنة لكل التخصصات:** 3 أقسام أساسية ثابتة (العلاج، الطوارئ، المتابعة) + Badges اختيارية حسب التخصص.
- [ ] **دخول الطبيب المباشر بالـ QR** بدون تسجيل إجباري + الربط الفعلي بـ Supabase Auth & Storage.
