"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DangerIcon,
  HideIcon,
  LockIcon,
  MoonIcon,
  ShowIcon,
  SunIcon,
  UserIcon,
} from "@/components/icons";

const QUICK_ACCOUNTS = [
  { label: "مريض 1 (محمود)", username: "patient1", pass: "pass101" },
  { label: "مريض 2 (فاطمة)", username: "patient2", pass: "pass102" },
  { label: "مريض 3 (خالد)", username: "patient3", pass: "pass103" },
  { label: "د. أحمد (طبيب)", username: "dr.ahmed", pass: "doctor123" },
];

export default function HomePage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("medix_theme");
    const isDark = saved === "dark";
    setDark(isDark);
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    const theme = next ? "dark" : "light";
    localStorage.setItem("medix_theme", theme);
    document.documentElement.setAttribute("data-theme", theme);
  }

  async function doLogin(u: string, p: string) {
    setError("");
    setLoading(true);
    try {
      const resp = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: u, password: p }),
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "login") {
      await doLogin(username, password);
      return;
    }
    setError("");
    setLoading(true);
    try {
      const resp = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName, username, password }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "فشل إنشاء الحساب");
      localStorage.setItem("medix_user", JSON.stringify(data.user));
      router.push("/patient");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex h-dvh select-none overflow-hidden bg-bg-soft text-ink">
      <div className="relative z-10 grid h-full w-full grid-cols-1 md:grid-cols-12">
        {/* يمين: لوحة Glossy داكنة مستقيمة بدون حواف مدورة (للديسكتوب فقط) */}
        <div className="relative hidden h-full w-full items-center justify-center overflow-hidden bg-[#121814] p-12 md:col-span-6 md:flex">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-[20%] -left-[15%] h-[55%] w-[80%] blur-[100px]"
            style={{
              backgroundImage:
                "radial-gradient(circle, #0000 65%, #059669 83%), radial-gradient(circle, #10b981 14%, #064e3b 82%, #134e4a 90%)",
            }}
          />

          <div className="relative z-10 max-w-2xl text-center">
            <h2 className="text-4xl font-extrabold leading-[1.5] text-[#fdfcfc] drop-shadow-2xl lg:text-6xl">
              مرحباً بك في نظام <br />
              <span className="text-[#a7f3d0]">Medix الطبي</span>
            </h2>
          </div>
        </div>

        {/* شمال: فورم الدخول الحر — شاشة واحدة بدون scroll */}
        <div className="relative flex h-full w-full flex-col items-center justify-center px-6 md:col-span-6 md:px-8">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={dark ? "تفعيل الوضع النهاري" : "تفعيل الوضع الليلي"}
            title={dark ? "الوضع النهاري" : "الوضع الليلي"}
            className="absolute top-5 right-5 z-20 p-1.5 text-muted transition-colors hover:text-ink"
          >
            {dark ? <SunIcon className="h-5 w-5" /> : <MoonIcon className="h-5 w-5" />}
          </button>
          <div className="flex w-full max-w-md flex-col gap-5">
            <div className="text-center">
              <h1 className="hidden text-2xl font-extrabold text-ink md:block md:text-3xl">
                {mode === "login" ? "مرحباً بعودتك" : "إنشاء حساب مريض"}
              </h1>
              <h1 className="text-2xl font-extrabold leading-snug text-ink md:hidden">
                {mode === "login" ? "مرحباً بك في نظام Medix الطبي" : "إنشاء حساب مريض"}
              </h1>
            </div>

            <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
              {error && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="flex items-center gap-3 rounded-xl border border-danger/30 bg-red-50 p-3.5 text-xs font-semibold text-danger"
                >
                  <DangerIcon className="shrink-0 text-danger" />
                  <span>{error}</span>
                </div>
              )}

              {mode === "register" && (
                <div className="space-y-1.5 text-right">
                  <label htmlFor="fullname" className="block text-sm font-bold text-ink">
                    الاسم الكامل
                  </label>
                  <input
                    id="fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="الاسم ثلاثي"
                    className="w-full rounded-xl border border-line bg-field px-4 py-3 text-sm font-medium text-ink outline-none transition-all placeholder:text-faint focus:border-ink focus:bg-surface focus:ring-1 focus:ring-ink/30"
                  />
                </div>
              )}

              <div className="space-y-1.5 text-right">
                <label htmlFor="username" className="block text-sm font-bold text-ink">
                  اسم المستخدم
                </label>
                <div className="group relative">
                  <UserIcon className="absolute top-1/2 left-3 -translate-y-1/2 text-muted transition-colors group-focus-within:text-ink" />
                  <input
                    id="username"
                    name="username"
                    type="text"
                    dir="ltr"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="patient1"
                    autoComplete="username"
                    className="w-full rounded-xl border border-line bg-field py-3 pr-4 pl-10 text-left text-sm font-medium text-ink outline-none transition-all placeholder:text-faint focus:border-ink focus:bg-surface focus:ring-1 focus:ring-ink/30"
                  />
                </div>
              </div>

              <div className="space-y-1.5 text-right">
                <label htmlFor="password" className="block text-sm font-bold text-ink">
                  كلمة المرور
                </label>
                <div className="group relative">
                  <LockIcon className="absolute top-1/2 left-3 -translate-y-1/2 text-muted transition-colors group-focus-within:text-ink" />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    dir="ltr"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="w-full rounded-xl border border-line bg-field py-3 pr-10 pl-10 text-left text-sm font-medium tracking-widest text-ink outline-none transition-all placeholder:text-faint focus:border-ink focus:bg-surface focus:ring-1 focus:ring-ink/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-muted transition-colors hover:text-ink"
                    aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                  >
                    {showPassword ? <HideIcon /> : <ShowIcon />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-ink py-3.5 text-lg font-bold text-white shadow-md transition-all hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? "جاري الدخول..."
                  : mode === "login"
                  ? "تسجيل الدخول"
                  : "إنشاء الحساب والدخول"}
              </button>
            </form>

            {/* دخول سريع للتجربة بضغطة واحدة + تبديل للتسجيل السريع */}
            <div className="space-y-3 border-t border-line pt-4">
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {QUICK_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.username}
                    type="button"
                    disabled={loading}
                    onClick={() => doLogin(acc.username, acc.pass)}
                    className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-bold text-body transition-colors hover:border-signal-strong hover:bg-signal-tint hover:text-signal-ink"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setMode(mode === "login" ? "register" : "login");
                  }}
                  className="text-xs font-bold text-signal-strong hover:underline"
                >
                  {mode === "login"
                    ? "مريض جديد؟ أنشئ حساباً سريعاً في ثوانٍ"
                    : "لديك حساب بالفعل؟ العودة لتسجيل الدخول"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
