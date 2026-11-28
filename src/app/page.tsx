"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChartIcon,
  HeartIcon,
  HomeIcon,
  LockIcon,
  ScanIcon,
  ShieldDoneIcon,
  UserIcon,
  VoiceIcon,
} from "@/components/icons";
import { MedixNav } from "@/components/MedixNav";

const TEST_ACCOUNTS = [
  { label: "د. أحمد المنصور (طبيب)", username: "dr.ahmed", pass: "doctor123", role: "طبيب" },
  { label: "د. سارة الشريف (طبيبة)", username: "dr.sara", pass: "doctor123", role: "طبيب" },
  { label: "مريض 1: محمود عبد الرحمن", username: "patient1", pass: "pass101", role: "مريض" },
  { label: "مريض 2: فاطمة السيد حسن", username: "patient2", pass: "pass102", role: "مريض" },
  { label: "مريض 3: خالد مصطفى علي", username: "patient3", pass: "pass103", role: "مريض" },
  { label: "مريض 4: نادية إبراهيم كامل", username: "patient4", pass: "pass104", role: "مريض" },
  { label: "مريض 5: طارق حسن الشناوي", username: "patient5", pass: "pass105", role: "مريض" },
  { label: "مريض 6: منى عادل رزق", username: "patient6", pass: "pass106", role: "مريض" },
  { label: "مريض 7: سمير فؤاد نصار", username: "patient7", pass: "pass107", role: "مريض" },
];

export default function HomePage() {
  const router = useRouter();
  const [username, setUsername] = useState("patient1");
  const [password, setPassword] = useState("pass101");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const resp = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "فشل تسجيل الدخول");
      localStorage.setItem("medix_user", JSON.stringify(data.user));
      router.push(data.user.role === "doctor" ? "/doctor" : "/patient");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg-soft pb-24">
      <MedixNav
        portalLabel="Medix Cardiology"
        dockBadge="9"
        dockItems={[
          { id: "home", label: "الرئيسية", icon: <HomeIcon size="small" />, href: "/", active: true },
          { id: "kaggle", label: "بيانات Kaggle", icon: <ChartIcon size="small" />, href: "/kaggle" },
        ]}
      />

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-12">
        <section className="space-y-5 rounded-2xl border border-line bg-surface p-6 shadow-xs lg:col-span-7">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-signal-tint text-ink">
              <HeartIcon size="medium" />
            </div>
            <h1 className="text-2xl font-extrabold text-ink">رعاية قلبية دقيقة تبدأ بسجل منظم</h1>
          </div>
          <p className="max-w-[65ch] text-sm leading-relaxed text-body">
            يجمع <strong>Medix</strong> بين مشاركة السجل عبر <strong>QR Code مؤقت (15 دقيقة)</strong>،
            ومحرك الذكاء الاصطناعي للتلخيص السريري، كشف احتباس السوائل الوريدية، فحص الأمان الدوائي ثلاثي الطبقات، وتفريغ تعليمات الطبيب الصوتية.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-line bg-signal-tint/60 p-3.5 text-xs font-semibold text-ink">
              <ScanIcon className="mb-1.5 text-signal-strong" />
              <div>مشاركة QR مؤقتة لمدة 15 دقيقة لحماية الخصوصية</div>
            </div>
            <div className="rounded-xl border border-line bg-field p-3.5 text-xs font-semibold text-ink">
              <ShieldDoneIcon className="mb-1.5 text-ok" />
              <div>فحص 3 طبقات للأدوية (حساسية، تداخلات، تحاليل)</div>
            </div>
            <div className="rounded-xl border border-line bg-field p-3.5 text-xs font-semibold text-ink">
              <VoiceIcon className="mb-1.5 text-orange" />
              <div>تحويل تعليمات الطبيب الصوتية لخطة رعاية واضحة</div>
            </div>
          </div>

          <div>
            <h2 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-ink">
              <UserIcon className="text-signal-strong" />
              حسابات الاختبار الجاهزة (تعبئة بضغطة واحدة)
            </h2>
            <div className="max-h-72 space-y-2 overflow-y-auto pl-1">
              {TEST_ACCOUNTS.map((acc) => (
                <div
                  key={acc.username}
                  className="flex items-center justify-between rounded-xl border border-line bg-field/60 px-3.5 py-2.5 text-sm transition-colors duration-150 hover:border-signal-strong hover:bg-signal-tint/40"
                >
                  <div>
                    <div className="font-bold text-ink">{acc.label}</div>
                    <div className="font-[family-name:var(--font-figtree)] text-xs text-muted">
                      {acc.username} / {acc.pass}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUsername(acc.username);
                      setPassword(acc.pass);
                    }}
                    className="min-h-[38px] rounded-lg border border-line bg-surface px-3.5 py-1.5 text-xs font-bold text-ink transition-colors hover:border-signal-strong hover:bg-signal-tint"
                  >
                    تعبئة
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-6 shadow-xs lg:col-span-5">
          <div className="mb-5 flex items-center gap-2">
            <LockIcon className="text-signal-strong" />
            <h2 className="text-xl font-bold text-ink">تسجيل الدخول</h2>
          </div>

          {error && (
            <div
              role="alert"
              aria-live="polite"
              className="mb-4 rounded-xl border border-danger/30 bg-red-50 px-4 py-3 text-sm font-semibold text-danger"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="login-username" className="mb-1.5 block text-sm font-bold text-ink">
                اسم المستخدم
              </label>
              <input
                id="login-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
                className="min-h-[44px] w-full rounded-xl border border-line-strong bg-bg-soft px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-signal-strong focus:outline-none"
                placeholder="مثال: patient1 أو dr.ahmed"
              />
            </div>
            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-sm font-bold text-ink">
                كلمة المرور
              </label>
              <input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="min-h-[44px] w-full rounded-xl border border-line-strong bg-bg-soft px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-signal-strong focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="min-h-[46px] w-full rounded-xl bg-ink py-3 text-sm font-bold text-white transition-colors duration-200 hover:bg-body disabled:opacity-60"
            >
              {loading ? "جاري التحقق..." : "دخول إلى البوابة"}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
