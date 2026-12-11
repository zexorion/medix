"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DangerIcon,
  HideIcon,
  MedixLogo,
  MoonIcon,
  ShowIcon,
  SunIcon,
} from "@/components/icons";
import { PhoneInput, type CountryCode } from "@/components/PhoneInput";
import {
  getPasswordStrength,
  validateFullName,
  validatePassword,
  validatePhone,
  validateUsername,
} from "@/lib/validation";

const BLOOD_TYPES = ["غير معروف", "A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];
const SPECIALTIES = ["أمراض القلب والقسطرة", "الباطنة والسكري", "جراحة العظام والمفاصل"];

interface FieldErrors {
  fullName?: string;
  username?: string;
  phone?: string;
  password?: string;
}

export default function HomePage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [regStep, setRegStep] = useState<1 | 2>(1);
  const [role, setRole] = useState<"patient" | "doctor">("patient");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneCountry, setPhoneCountry] = useState<CountryCode>("EG");
  const [age, setAge] = useState("30");
  const [gender, setGender] = useState("ذكر");
  const [bloodType, setBloodType] = useState("غير معروف");
  const [specialty, setSpecialty] = useState(SPECIALTIES[0]);
  const [clinicName, setClinicName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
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

  function clearFieldError(field: keyof FieldErrors) {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  }

  function validateStep1(): boolean {
    const next: FieldErrors = {};
    const nameRes = validateFullName(fullName);
    if (!nameRes.isValid) next.fullName = nameRes.error;

    const userRes = validateUsername(username);
    if (!userRes.isValid) next.username = userRes.error;

    const phoneRes = validatePhone(phone, phoneCountry);
    if (!phoneRes.isValid) next.phone = phoneRes.error;

    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function doLogin(identifier: string, p: string) {
    setError("");
    setLoading(true);
    try {
      const resp = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: identifier.trim(), password: p }),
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

    if (regStep === 1) {
      if (validateStep1()) {
        setError("");
        setRegStep(2);
      }
      return;
    }

    const passRes = validatePassword(password);
    if (!passRes.isValid) {
      setFieldErrors((prev) => ({ ...prev, password: passRes.error }));
      return;
    }

    const phoneRes = validatePhone(phone);
    setError("");
    setLoading(true);
    try {
      const resp = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          full_name: fullName.trim(),
          username: username.trim().toLowerCase(),
          phone: phoneRes.normalized || phone.trim(),
          age: Number(age || 30),
          gender,
          blood_type: bloodType,
          specialty: role === "doctor" ? specialty : "",
          clinic_name: role === "doctor" ? clinicName.trim() : "",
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

  const strength = getPasswordStrength(password);

  return (
    <main className="relative flex min-h-dvh select-none overflow-hidden bg-surface text-ink md:h-dvh">
      <div className="relative z-10 grid w-full grid-cols-1 md:grid-cols-12">
        {/* يمين: اللوحة الداكنة مقسومة نصين */}
        <div className="relative hidden h-full w-full items-center justify-center overflow-hidden bg-[#121814] p-12 md:col-span-6 md:flex">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-[20%] -left-[15%] h-[55%] w-[80%] blur-[100px]"
            style={{
              backgroundImage:
                "radial-gradient(circle, #0000 65%, #059669 83%), radial-gradient(circle, #10b981 14%, #064e3b 82%, #134e4a 90%)",
            }}
          />

          <div className="relative z-10 max-w-xl text-center">
            <h2 className="text-4xl font-extrabold leading-[1.45] text-[#fdfcfc] drop-shadow-2xl lg:text-5xl">
              تاريخك الطبي في مكان واحد، <br />
              <span className="text-[#a7f3d0]">آمن وتحت تحكمك.</span>
            </h2>
          </div>
        </div>

        {/* شمال: فورم خفيف من خطوتين للتسجيل */}
        <div className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-y-auto px-6 py-8 md:col-span-6 md:min-h-0 md:px-8">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={dark ? "تفعيل الوضع النهاري" : "تفعيل الوضع الليلي"}
            title={dark ? "الوضع النهاري" : "الوضع الليلي"}
            className="absolute top-5 right-5 z-20 p-2 text-muted transition-colors hover:text-ink"
          >
            {dark ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
          </button>

          <div className="w-full max-w-sm space-y-6">
            <div className="flex flex-col items-center text-center">
              <MedixLogo className="mb-3 h-10 w-10 text-signal-strong" />
              <h1 className="text-xl font-extrabold text-ink">
                {mode === "login"
                  ? "تسجيل الدخول إلى ميديكس"
                  : regStep === 1
                  ? "إنشاء حساب جديد"
                  : "استكمال البيانات"}
              </h1>
              {mode === "register" && (
                <div className="mt-2.5 flex items-center gap-1.5">
                  <span
                    className={`h-1.5 w-8 rounded-full transition-colors ${
                      regStep >= 1 ? "bg-signal-strong" : "bg-field-2"
                    }`}
                  />
                  <span
                    className={`h-1.5 w-8 rounded-full transition-colors ${
                      regStep === 2 ? "bg-signal-strong" : "bg-field-2"
                    }`}
                  />
                </div>
              )}
            </div>

            <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
              {error && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="flex items-center gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-danger"
                >
                  <DangerIcon className="shrink-0 text-danger" />
                  <span>{error}</span>
                </div>
              )}

              {mode === "login" && (
                <>
                  <input
                    id="username"
                    name="username"
                    type="text"
                    dir="ltr"
                    required
                    aria-label="اسم المستخدم أو رقم الموبايل"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="الموبايل أو اسم المستخدم"
                    autoComplete="username"
                    className="w-full rounded-xl bg-field px-4 py-3 text-left text-sm text-ink outline-none transition-colors placeholder:text-right placeholder:text-muted focus:ring-2 focus:ring-signal-strong/30"
                  />

                  <div className="relative">
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      dir="ltr"
                      required
                      aria-label="كلمة المرور"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="كلمة المرور"
                      autoComplete="current-password"
                      className="w-full rounded-xl bg-field py-3 pr-4 pl-10 text-left text-sm text-ink outline-none transition-colors placeholder:text-right placeholder:text-muted focus:ring-2 focus:ring-signal-strong/30"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute top-1/2 left-3 -translate-y-1/2 p-1 text-muted transition-colors hover:text-ink"
                      aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                    >
                      {showPassword ? <HideIcon /> : <ShowIcon />}
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="mt-1 min-h-[44px] w-full rounded-xl bg-signal-strong py-3 text-sm font-bold text-white transition-all hover:opacity-90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? "جاري التنفيذ..." : "دخول"}
                  </button>
                </>
              )}

              {mode === "register" && regStep === 1 && (
                <>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-field p-1">
                    <button
                      type="button"
                      onClick={() => setRole("patient")}
                      className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                        role === "patient"
                          ? "bg-surface text-ink shadow-xs"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      مريض
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole("doctor")}
                      className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                        role === "doctor"
                          ? "bg-surface text-ink shadow-xs"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      طبيب
                    </button>
                  </div>

                  <div>
                    <input
                      id="fullname"
                      type="text"
                      aria-label="الاسم الكامل"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        clearFieldError("fullName");
                      }}
                      placeholder={role === "doctor" ? "الاسم (مثال: د. محمد علي)" : "الاسم الكامل (مثال: أحمد محمود)"}
                      className={`w-full rounded-xl bg-field px-4 py-3 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:ring-2 focus:ring-signal-strong/30 ${
                        fieldErrors.fullName ? "ring-2 ring-danger/50" : ""
                      }`}
                    />
                    {fieldErrors.fullName && (
                      <p className="mt-1 text-[11px] font-semibold text-danger">{fieldErrors.fullName}</p>
                    )}
                  </div>

                  <div>
                    <input
                      id="reg-username"
                      type="text"
                      dir="ltr"
                      aria-label="اسم المستخدم"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        clearFieldError("username");
                      }}
                      placeholder="اسم المستخدم (إنجليزي)"
                      autoComplete="username"
                      className={`w-full rounded-xl bg-field px-4 py-3 text-left text-sm text-ink outline-none transition-colors placeholder:text-right placeholder:text-muted focus:ring-2 focus:ring-signal-strong/30 ${
                        fieldErrors.username ? "ring-2 ring-danger/50" : ""
                      }`}
                    />
                    {fieldErrors.username && (
                      <p className="mt-1 text-[11px] font-semibold text-danger">{fieldErrors.username}</p>
                    )}
                  </div>

                  <div>
                    <PhoneInput
                      value={phone}
                      error={Boolean(fieldErrors.phone)}
                      onChange={(digits, c) => {
                        setPhone(digits);
                        setPhoneCountry(c);
                        clearFieldError("phone");
                      }}
                    />
                    {fieldErrors.phone && (
                      <p className="mt-1 text-[11px] font-semibold text-danger">{fieldErrors.phone}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="mt-1 min-h-[44px] w-full rounded-xl bg-signal-strong py-3 text-sm font-bold text-white transition-all hover:opacity-90 active:scale-[0.99]"
                  >
                    التالي
                  </button>
                </>
              )}

              {mode === "register" && regStep === 2 && (
                <>
                  {role === "patient" ? (
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        id="age"
                        type="number"
                        min={1}
                        max={120}
                        aria-label="السن"
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                        placeholder="السن"
                        className="w-full rounded-xl bg-field px-3 py-2.5 text-sm text-ink outline-none focus:ring-2 focus:ring-signal-strong/30"
                      />
                      <select
                        id="gender"
                        aria-label="النوع"
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        className="w-full rounded-xl bg-field px-2.5 py-2.5 text-sm text-ink outline-none focus:ring-2 focus:ring-signal-strong/30"
                      >
                        <option value="ذكر">ذكر</option>
                        <option value="أنثى">أنثى</option>
                      </select>
                      <select
                        id="blood"
                        dir="ltr"
                        aria-label="فصيلة الدم"
                        value={bloodType}
                        onChange={(e) => setBloodType(e.target.value)}
                        className="w-full rounded-xl bg-field px-2.5 py-2.5 text-sm text-ink outline-none focus:ring-2 focus:ring-signal-strong/30"
                      >
                        {BLOOD_TYPES.map((bt) => (
                          <option key={bt} value={bt}>{bt}</option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        id="specialty"
                        aria-label="التخصص"
                        value={specialty}
                        onChange={(e) => setSpecialty(e.target.value)}
                        className="w-full rounded-xl bg-field px-2.5 py-2.5 text-xs text-ink outline-none focus:ring-2 focus:ring-signal-strong/30"
                      >
                        {SPECIALTIES.map((sp) => (
                          <option key={sp} value={sp}>{sp}</option>
                        ))}
                      </select>
                      <input
                        id="clinic"
                        type="text"
                        aria-label="اسم العيادة"
                        value={clinicName}
                        onChange={(e) => setClinicName(e.target.value)}
                        placeholder="اسم العيادة"
                        className="w-full rounded-xl bg-field px-3 py-2.5 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-signal-strong/30"
                      />
                    </div>
                  )}

                  <div>
                    <div className="relative">
                      <input
                        id="reg-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        dir="ltr"
                        aria-label="كلمة المرور"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          clearFieldError("password");
                        }}
                        placeholder="كلمة المرور (6+ أحرف إنجليزية)"
                        autoComplete="new-password"
                        className={`w-full rounded-xl bg-field py-3 pr-4 pl-10 text-left text-sm text-ink outline-none transition-colors placeholder:text-right placeholder:text-muted focus:ring-2 focus:ring-signal-strong/30 ${
                          fieldErrors.password ? "ring-2 ring-danger/50" : ""
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute top-1/2 left-3 -translate-y-1/2 p-1 text-muted transition-colors hover:text-ink"
                        aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                      >
                        {showPassword ? <HideIcon /> : <ShowIcon />}
                      </button>
                    </div>
                    {password.length > 0 && (
                      <div className="mt-2 flex items-center gap-2">
                        <div className="grid flex-1 grid-cols-4 gap-1">
                          {[1, 2, 3, 4].map((lvl) => (
                            <span
                              key={lvl}
                              className={`h-1 rounded-full transition-colors ${
                                strength.score >= lvl ? strength.barClass : "bg-field-2"
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-[11px] font-bold text-muted">{strength.label}</span>
                      </div>
                    )}
                    {fieldErrors.password && (
                      <p className="mt-1 text-[11px] font-semibold text-danger">{fieldErrors.password}</p>
                    )}
                  </div>

                  <div className="mt-1 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setRegStep(1);
                      }}
                      className="min-h-[44px] rounded-xl bg-field px-4 py-3 text-sm font-bold text-ink transition-colors hover:bg-field-2"
                    >
                      رجوع
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="min-h-[44px] flex-1 rounded-xl bg-signal-strong py-3 text-sm font-bold text-white transition-all hover:opacity-90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {loading ? "جاري الإنشاء..." : "إنشاء الحساب"}
                    </button>
                  </div>
                </>
              )}
            </form>

            <p className="text-center text-xs text-muted">
              {mode === "login" ? "ليس لديك حساب؟ " : "لديك حساب بالفعل؟ "}
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setFieldErrors({});
                  setRegStep(1);
                  setMode(mode === "login" ? "register" : "login");
                }}
                className="font-bold text-signal-strong hover:underline"
              >
                {mode === "login" ? "إنشاء حساب" : "تسجيل الدخول"}
              </button>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
