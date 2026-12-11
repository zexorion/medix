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

const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];
const SPECIALTIES = ["أمراض القلب والقسطرة", "الباطنة والسكري", "جراحة العظام والمفاصل"];

export default function HomePage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [role, setRole] = useState<"patient" | "doctor">("patient");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("32");
  const [gender, setGender] = useState("ذكر");
  const [bloodType, setBloodType] = useState("O+");
  const [specialty, setSpecialty] = useState(SPECIALTIES[0]);
  const [clinicName, setClinicName] = useState("");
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
        body: JSON.stringify({
          role,
          full_name: fullName,
          username,
          phone,
          age: Number(age || 30),
          gender,
          blood_type: bloodType,
          specialty: role === "doctor" ? specialty : "",
          clinic_name: role === "doctor" ? clinicName : "",
          password,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "فشل إنشاء الحساب");
      localStorage.setItem("medix_user", JSON.stringify(data.user));
      router.push(data.user.role === "doctor" ? "/doctor" : "/patient");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-dvh select-none overflow-hidden bg-bg-soft text-ink md:h-dvh">
      <div className="relative z-10 grid w-full grid-cols-1 md:grid-cols-12">
        {/* يمين: لوحة Glossy داكنة (للديسكتوب) */}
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

        {/* شمال: فورم الدخول والتسجيل */}
        <div className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-y-auto px-6 py-8 md:col-span-6 md:min-h-0 md:px-8">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={dark ? "تفعيل الوضع النهاري" : "تفعيل الوضع الليلي"}
            title={dark ? "الوضع النهاري" : "الوضع الليلي"}
            className="absolute top-5 right-5 z-20 p-1.5 text-muted transition-colors hover:text-ink"
          >
            {dark ? <SunIcon className="h-5 w-5" /> : <MoonIcon className="h-5 w-5" />}
          </button>

          <div className="flex w-full max-w-md flex-col gap-4">
            <div className="text-center">
              <h1 className="text-2xl font-extrabold text-ink md:text-3xl">
                {mode === "login"
                  ? "مرحباً بعودتك"
                  : role === "doctor"
                  ? "إنشاء حساب طبيب"
                  : "إنشاء حساب مريض"}
              </h1>
              <p className="mt-1 text-xs font-medium text-muted">
                {mode === "login"
                  ? "سجّل الدخول للوصول إلى السجل الطبي الموحد"
                  : "يُحفظ الحساب مباشرة في قاعدة البيانات بصلاحياتك"}
              </p>
            </div>

            <form className="flex flex-col gap-3.5" onSubmit={handleSubmit}>
              {error && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="flex items-center gap-3 rounded-xl border border-danger/30 bg-red-50 p-3 text-xs font-semibold text-danger"
                >
                  <DangerIcon className="shrink-0 text-danger" />
                  <span>{error}</span>
                </div>
              )}

              {mode === "register" && (
                <>
                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-field p-1">
                    <button
                      type="button"
                      onClick={() => setRole("patient")}
                      className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                        role === "patient"
                          ? "bg-ink text-white shadow-xs"
                          : "text-body hover:text-ink"
                      }`}
                    >
                      حساب مريض
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole("doctor")}
                      className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                        role === "doctor"
                          ? "bg-ink text-white shadow-xs"
                          : "text-body hover:text-ink"
                      }`}
                    >
                      حساب طبيب
                    </button>
                  </div>

                  <div className="space-y-1 text-right">
                    <label htmlFor="fullname" className="block text-xs font-bold text-ink">
                      الاسم الكامل
                    </label>
                    <input
                      id="fullname"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={role === "doctor" ? "د. محمد علي" : "أحمد محمود حسن"}
                      className="w-full rounded-xl border border-line bg-field px-3.5 py-2.5 text-sm font-medium text-ink outline-none transition-all placeholder:text-faint focus:border-ink focus:bg-surface"
                    />
                  </div>
                </>
              )}

              <div className={mode === "register" ? "grid grid-cols-2 gap-2.5" : "space-y-1.5 text-right"}>
                <div className="space-y-1 text-right">
                  <label htmlFor="username" className="block text-xs font-bold text-ink">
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
                      placeholder={mode === "login" ? "username" : "ahmed.hassan"}
                      autoComplete="username"
                      className="w-full rounded-xl border border-line bg-field py-2.5 pr-3 pl-9 text-left text-sm font-medium text-ink outline-none transition-all placeholder:text-faint focus:border-ink focus:bg-surface"
                    />
                  </div>
                </div>

                {mode === "register" && (
                  <div className="space-y-1 text-right">
                    <label htmlFor="phone" className="block text-xs font-bold text-ink">
                      رقم الموبايل
                    </label>
                    <input
                      id="phone"
                      type="tel"
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01001234567"
                      className="w-full rounded-xl border border-line bg-field px-3 py-2.5 text-left text-sm font-medium text-ink outline-none transition-all placeholder:text-faint focus:border-ink focus:bg-surface"
                    />
                  </div>
                )}
              </div>

              {mode === "register" && role === "patient" && (
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1 text-right">
                    <label htmlFor="age" className="block text-xs font-bold text-ink">السن</label>
                    <input
                      id="age"
                      type="number"
                      min={1}
                      max={120}
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      className="w-full rounded-xl border border-line bg-field px-3 py-2 text-sm font-medium text-ink outline-none focus:border-ink focus:bg-surface"
                    />
                  </div>
                  <div className="space-y-1 text-right">
                    <label htmlFor="gender" className="block text-xs font-bold text-ink">النوع</label>
                    <select
                      id="gender"
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      className="w-full rounded-xl border border-line bg-field px-2.5 py-2 text-sm font-medium text-ink outline-none focus:border-ink focus:bg-surface"
                    >
                      <option value="ذكر">ذكر</option>
                      <option value="أنثى">أنثى</option>
                    </select>
                  </div>
                  <div className="space-y-1 text-right">
                    <label htmlFor="blood" className="block text-xs font-bold text-ink">الفصيلة</label>
                    <select
                      id="blood"
                      dir="ltr"
                      value={bloodType}
                      onChange={(e) => setBloodType(e.target.value)}
                      className="w-full rounded-xl border border-line bg-field px-2.5 py-2 text-sm font-medium text-ink outline-none focus:border-ink focus:bg-surface"
                    >
                      {BLOOD_TYPES.map((bt) => (
                        <option key={bt} value={bt}>{bt}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {mode === "register" && role === "doctor" && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1 text-right">
                    <label htmlFor="specialty" className="block text-xs font-bold text-ink">التخصص</label>
                    <select
                      id="specialty"
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value)}
                      className="w-full rounded-xl border border-line bg-field px-2.5 py-2 text-xs font-medium text-ink outline-none focus:border-ink focus:bg-surface"
                    >
                      {SPECIALTIES.map((sp) => (
                        <option key={sp} value={sp}>{sp}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1 text-right">
                    <label htmlFor="clinic" className="block text-xs font-bold text-ink">اسم العيادة</label>
                    <input
                      id="clinic"
                      type="text"
                      value={clinicName}
                      onChange={(e) => setClinicName(e.target.value)}
                      placeholder="عيادة النيل"
                      className="w-full rounded-xl border border-line bg-field px-3 py-2 text-sm font-medium text-ink outline-none placeholder:text-faint focus:border-ink focus:bg-surface"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1 text-right">
                <label htmlFor="password" className="block text-xs font-bold text-ink">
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
                    minLength={mode === "register" ? 6 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    className="w-full rounded-xl border border-line bg-field py-2.5 pr-10 pl-10 text-left text-sm font-medium tracking-widest text-ink outline-none transition-all placeholder:text-faint focus:border-ink focus:bg-surface"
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
                className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-ink py-3 text-base font-bold text-white shadow-md transition-all hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? "جاري التنفيذ..."
                  : mode === "login"
                  ? "تسجيل الدخول"
                  : "إنشاء الحساب والدخول"}
              </button>
            </form>

            {/* التبديل بين الدخول وإنشاء حساب */}
            <div className="border-t border-line pt-3.5 text-center">
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setMode(mode === "login" ? "register" : "login");
                }}
                className="text-xs font-bold text-signal-strong hover:underline"
              >
                {mode === "login"
                  ? "مستخدم جديد؟ أنشئ حساباً (مريض أو طبيب) في ثوانٍ"
                  : "لديك حساب بالفعل؟ العودة لتسجيل الدخول"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
