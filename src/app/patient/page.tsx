"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ActivityIcon,
  CalendarIcon,
  ChartIcon,
  CloseIcon,
  DangerIcon,
  DiscoveryIcon,
  DocumentIcon,
  HeartIcon,
  PlusIcon,
  ScanIcon,
  ShowIcon,
  SparkIcon,
} from "@/components/icons";
import { MedixNav, type NavNotification } from "@/components/MedixNav";
import { PatientPortalSkeleton } from "@/components/MedixSkeleton";
import { ActivityHeatmap, type ActivityDay } from "@/components/ActivityHeatmap";
import { EmergencyCardModal } from "@/components/EmergencyCardModal";
import { LabTrendsChart } from "@/components/LabTrendsChart";
import type { PatientFullRecord, UserProfile } from "@/types/medix";

const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

function formatCountdown(expiresAt: string, nowMs: number): string {
  const diff = Math.max(0, Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000));
  const mins = Math.floor(diff / 60);
  const secs = diff % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

type TimelineFilter = "all" | "visits" | "meds" | "labs" | "hosps";

const AVATAR_GRADIENTS = [
  "linear-gradient(135deg, #3ecf8e 0%, #10b981 55%, #065f46 100%)",
  "linear-gradient(315deg, #6ee7b7 0%, #24b47e 50%, #064e3b 100%)",
  "linear-gradient(45deg, #059669 0%, #3ecf8e 55%, #a7f3d0 100%)",
  "linear-gradient(225deg, #14b8a6 0%, #24b47e 55%, #047857 100%)",
  "linear-gradient(160deg, #a7f3d0 0%, #10b981 50%, #064e3b 100%)",
  "linear-gradient(340deg, #047857 0%, #3ecf8e 55%, #2dd4bf 100%)",
];

function getPatientAvatarGradient(record: PatientFullRecord): string {
  const seed = record.patient.id
    .split("")
    .reduce((acc, ch, idx) => acc + ch.charCodeAt(0) * (idx + 1), 0);
  return AVATAR_GRADIENTS[seed % AVATAR_GRADIENTS.length];
}

export default function PatientPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [record, setRecord] = useState<PatientFullRecord | null>(null);
  const [tab, setTab] = useState<TimelineFilter>("all");
  const [medSubTab, setMedSubTab] = useState<"current" | "past" | "allergy">("current");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [addPanel, setAddPanel] = useState<"none" | "med" | "lab" | "hosp">("none");
  const [qrModal, setQrModal] = useState<{ token: string; qr_data_url: string; expires_at: string; ttl_minutes?: number } | null>(null);
  const [rxModal, setRxModal] = useState<{ title: string; url: string } | null>(null);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [editPhone, setEditPhone] = useState("");
  const [editBloodType, setEditBloodType] = useState("O+");
  const [editError, setEditError] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [selectedTtlByConsent, setSelectedTtlByConsent] = useState<Record<string, 5 | 15 | 60>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [readNotifIds, setReadNotifIds] = useState<string[]>([]);
  const [pendingRequests, setPendingRequests] = useState<
    { consent_id: string; doctor_name: string; specialty: string; clinic: string; purpose: string; ttl_minutes: number }[]
  >([]);
  const [activeConsents, setActiveConsents] = useState<
    { consent_id: string; doctor_name: string; specialty: string; clinic: string; expires_at: string }[]
  >([]);
  const [accessLogs, setAccessLogs] = useState<
    { id: number; doctor_name: string; specialty: string; action: string; at: string }[]
  >([]);
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([]);

  async function handleChatAsk(question: string) {
    const q = question.trim();
    if (!q || !record) return;
    setChatInput("");
    setChatMessages((prev) => [...prev, { role: "user", text: q }]);

    try {
      const resp = await fetch("/api/ai/patient-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const data = await resp.json();
      const answer = resp.ok && data.answer ? data.answer : "تعذر تحليل السؤال حالياً.";
      setChatMessages((prev) => [...prev, { role: "assistant", text: answer }]);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        { role: "assistant", text: "حدث خطأ في الاتصال بالمساعد الطبي." },
      ]);
    }
  }

  const [medForm, setMedForm] = useState({ status: "current", name: "", drug_class: "", dosage: "", frequency: "", reaction_severity: "", notes: "" });
  const [medFile, setMedFile] = useState<File | null>(null);
  const [labForm, setLabForm] = useState({ test_name: "", value: "", unit: "mg/dL", normal_range: "", status: "normal", test_date: new Date().toISOString().slice(0, 10), lab_name: "" });
  const [labFile, setLabFile] = useState<File | null>(null);
  const [hospForm, setHospForm] = useState({ hospital_name: "", department: "", admission_date: new Date().toISOString().slice(0, 10), discharge_date: "", crisis_reason: "", summary: "" });
  const [ivRows, setIvRows] = useState([{ fluid_name: "", quantity_ml: "", infusion_rate: "" }]);

  const loadConsentAndLogs = useCallback(async (pid: string) => {
    const [consRes, logsRes] = await Promise.all([
      fetch("/api/consent/pending"),
      fetch(`/api/patients/${pid}/access-log`),
    ]);
    if (consRes.ok) {
      const d = await consRes.json();
      setPendingRequests(d.requests || []);
      setActiveConsents(d.active_consents || []);
    }
    if (logsRes.ok) {
      const d = await logsRes.json();
      setAccessLogs(d.entries || []);
    }
  }, []);

  async function loadRecord(pid: string) {
    const r = await fetch(`/api/patients/${pid}/record`);
    if (r.ok) setRecord(await r.json());
    loadConsentAndLogs(pid);
  }

  async function handleApproveConsent(consentId: string, ttlMinutes: 5 | 15 | 60 = 15) {
    if (!user) return;
    const r = await fetch(`/api/consent/${consentId}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ttl_minutes: ttlMinutes }),
    });
    if (r.ok) {
      const d = await r.json();
      setQrModal({ token: d.code, qr_data_url: d.qr_data_url, expires_at: d.expires_at, ttl_minutes: ttlMinutes });
      loadConsentAndLogs(user.id);
    }
  }

  async function handleRejectConsent(consentId: string) {
    if (!user) return;
    await fetch(`/api/consent/${consentId}/reject`, { method: "POST" });
    loadConsentAndLogs(user.id);
  }

  async function handleRevokeConsent(consentId: string) {
    if (!user) return;
    await fetch(`/api/consent/${consentId}/revoke`, { method: "POST" });
    loadConsentAndLogs(user.id);
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const resp = await fetch("/api/auth/me");
      if (!resp.ok) {
        localStorage.removeItem("medix_user");
        router.push("/");
        return;
      }
      const { user: u }: { user: UserProfile } = await resp.json();
      if (cancelled) return;
      if (u.role !== "patient") {
        router.push("/doctor");
        return;
      }
      setUser(u);
      localStorage.setItem("medix_user", JSON.stringify(u));
      loadRecord(u.id);
    })();
    return () => { cancelled = true; };
  }, [router]);

  useEffect(() => {
    if (!user) return;
    const timer = setInterval(() => {
      loadConsentAndLogs(user.id);
    }, 10000);
    return () => clearInterval(timer);
  }, [user, loadConsentAndLogs]);

  useEffect(() => {
    if (activeConsents.length === 0 && !qrModal) return;
    setNowMs(Date.now());
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [activeConsents.length, qrModal]);

  const notifications = useMemo<NavNotification[]>(() => {
    const readSet = new Set(readNotifIds);
    const items: NavNotification[] = [];

    for (const req of pendingRequests) {
      const id = `req-${req.consent_id}`;
      items.push({
        id,
        title: `طلب موافقة من ${req.doctor_name}`,
        body: `${req.specialty}${req.clinic ? ` · ${req.clinic}` : ""} — ${req.purpose}`,
        type: "warning",
        unread: !readSet.has(id),
        onClick: () => window.scrollTo({ top: 0, behavior: "smooth" }),
      });
    }

    for (const c of activeConsents) {
      const remainingMs = new Date(c.expires_at).getTime() - nowMs;
      if (remainingMs > 0 && remainingMs <= 5 * 60 * 1000) {
        const id = `exp-${c.consent_id}`;
        items.push({
          id,
          title: `مشاركة توشك على الانتهاء (${c.doctor_name})`,
          body: `متبقي ${formatCountdown(c.expires_at, nowMs)} على انتهاء صلاحية مشاركة الملف`,
          type: "warning",
          unread: !readSet.has(id),
        });
      }
    }

    for (const log of accessLogs.slice(0, 5)) {
      const id = `log-${log.id}`;
      items.push({
        id,
        title: `${log.doctor_name} (${log.action})`,
        body: log.specialty ? `التخصص: ${log.specialty}` : "عملية مسجلة في سجل الوصول",
        time: new Date(log.at).toLocaleTimeString("ar-EG"),
        type: "info",
        unread: !readSet.has(id),
        onClick: () => setTab("all"),
      });
    }

    if (record) {
      for (const lab of record.lab_tests.filter((l) => l.status === "critical")) {
        const id = `lab-${lab.id}`;
        items.push({
          id,
          title: `نتيجة تحليل حرجة: ${lab.test_name}`,
          body: `القيمة ${lab.value} ${lab.unit} (${lab.test_date})`,
          type: "danger",
          unread: !readSet.has(id),
          onClick: () => setTab("labs"),
        });
      }
    }

    return items;
  }, [pendingRequests, activeConsents, accessLogs, record, readNotifIds, nowMs]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setEditError("");
    setEditSaving(true);
    try {
      const r = await fetch(`/api/patients/${user.id}/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: editPhone,
          blood_type: editBloodType,
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setEditError(d.error || "تعذر تحديث البيانات");
        return;
      }
      if (d.profile) {
        setRecord((prev) =>
          prev
            ? {
                ...prev,
                patient: {
                  ...prev.patient,
                  phone: d.profile.phone,
                  blood_type: d.profile.blood_type,
                },
              }
            : prev
        );
        setUser((prev) =>
          prev
            ? {
                ...prev,
                phone: d.profile.phone,
                blood_type: d.profile.blood_type,
              }
            : prev
        );
      }
      setEditProfileOpen(false);
    } finally {
      setEditSaving(false);
    }
  }

  async function handleGenerateQr() {
    if (!user) return;
    const r = await fetch("/api/qr/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ patient_id: user.id }),
    });
    if (r.ok) setQrModal(await r.json());
  }

  async function handleAddMed(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const fd = new FormData();
    Object.entries(medForm).forEach(([k, v]) => fd.append(k, v));
    if (medFile) fd.append("prescription_image", medFile);
    const r = await fetch(`/api/patients/${user.id}/medications`, {
      method: "POST",
      body: fd,
    });
    if (r.ok) {
      setMedForm({ status: "current", name: "", drug_class: "", dosage: "", frequency: "", reaction_severity: "", notes: "" });
      setMedFile(null);
      setAddPanel("none");
      loadRecord(user.id);
    }
  }

  async function handleAddLab(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const fd = new FormData();
    Object.entries(labForm).forEach(([k, v]) => fd.append(k, v));
    if (labFile) fd.append("report_file", labFile);
    const r = await fetch(`/api/patients/${user.id}/labs`, {
      method: "POST",
      body: fd,
    });
    if (r.ok) {
      setLabForm({ test_name: "", value: "", unit: "mg/dL", normal_range: "", status: "normal", test_date: new Date().toISOString().slice(0, 10), lab_name: "" });
      setLabFile(null);
      setAddPanel("none");
      loadRecord(user.id);
    }
  }

  async function handleAddHosp(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const r = await fetch(`/api/patients/${user.id}/hospitalizations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...hospForm,
        iv_fluids: ivRows.map((x) => ({ ...x, quantity_ml: Number(x.quantity_ml || 0) })),
      }),
    });
    if (r.ok) {
      setHospForm({ hospital_name: "", department: "", admission_date: new Date().toISOString().slice(0, 10), discharge_date: "", crisis_reason: "", summary: "" });
      setIvRows([{ fluid_name: "", quantity_ml: "", infusion_rate: "" }]);
      setAddPanel("none");
      loadRecord(user.id);
    }
  }

  if (!record || !user) {
    return <PatientPortalSkeleton />;
  }

  const { patient, kpis } = record;
  const totalEvents =
    kpis.visits_count + kpis.labs_count + kpis.hospitalizations_count + kpis.current_meds_count;

  // Build 18-week ActivityHeatmap days from real patient events
  const eventCounts = new Map<string, number>();
  const bump = (d?: string) => {
    if (!d || d.length < 10) return;
    const key = d.slice(0, 10);
    eventCounts.set(key, (eventCounts.get(key) || 0) + 1);
  };
  record.visits.forEach((v) => bump(v.visit_date));
  record.lab_tests.forEach((l) => bump(l.test_date));
  record.hospitalizations.forEach((h) => bump(h.admission_date));
  record.medications.forEach((m) => bump(m.start_date));

  const endMs = Date.UTC(2026, 10, 29); // 2026-11-29
  const heatmapDays: ActivityDay[] = [];
  for (let i = 125; i >= 0; i--) {
    const iso = new Date(endMs - i * 86_400_000).toISOString().slice(0, 10);
    heatmapDays.push({ date: iso, count: eventCounts.get(iso) || 0 });
  }

  const medLists = {
    current: record.current_medications,
    past: record.past_medications,
    allergy: record.allergies,
  };

  const TAB_LABELS = {
    all: "الخط الزمني الكامل",
    visits: "الزيارات السريرية",
    meds: "الأدوية والروشتات",
    labs: "نتائج التحاليل",
    hosps: "المستشفى والمحاليل",
  } as const;

  return (
    <MedixNav
      portalLabel={`السجل الطبي / ${TAB_LABELS[tab]}`}
      userName={patient.full_name}
      onQrClick={handleGenerateQr}
      notifications={notifications}
      onMarkAllRead={() => setReadNotifIds(notifications.map((n) => n.id))}
      onLogout={async () => {
        await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
        localStorage.removeItem("medix_user");
        router.push("/");
      }}
      sections={[
        {
          title: "السجل الطبي",
          items: [
            { id: "all", label: "الخط الزمني الكامل", icon: <CalendarIcon size="small" />, badge: totalEvents, active: tab === "all", onClick: () => setTab("all") },
            { id: "visits", label: "الزيارات السريرية", icon: <DocumentIcon size="small" />, badge: record.visits.length, active: tab === "visits", onClick: () => setTab("visits") },
            { id: "meds", label: "الأدوية والروشتات", icon: <HeartIcon size="small" />, badge: record.medications.length, active: tab === "meds", onClick: () => setTab("meds") },
            { id: "labs", label: "نتائج التحاليل", icon: <ActivityIcon size="small" />, badge: record.lab_tests.length, active: tab === "labs", onClick: () => setTab("labs") },
            { id: "hosps", label: "المستشفى والمحاليل", icon: <DiscoveryIcon size="small" />, badge: record.hospitalizations.length, active: tab === "hosps", onClick: () => setTab("hosps") },
          ],
        },
        {
          title: "إضافة سريعة",
          items: [
            { id: "add-med", label: "دواء / حساسية", icon: <PlusIcon />, active: addPanel === "med", onClick: () => setAddPanel(addPanel === "med" ? "none" : "med") },
            { id: "add-lab", label: "نتيجة تحليل", icon: <PlusIcon />, active: addPanel === "lab", onClick: () => setAddPanel(addPanel === "lab" ? "none" : "lab") },
            { id: "add-hosp", label: "دخول مستشفى", icon: <PlusIcon />, active: addPanel === "hosp", onClick: () => setAddPanel(addPanel === "hosp" ? "none" : "hosp") },
          ],
        },
      ]}
      mobileItems={[
        { id: "m-all", label: "السجل", icon: <CalendarIcon size="small" />, active: tab === "all", onClick: () => setTab("all") },
        { id: "m-meds", label: "الأدوية", icon: <HeartIcon size="small" />, active: tab === "meds", onClick: () => setTab("meds") },
        { id: "m-labs", label: "التحاليل", icon: <ActivityIcon size="small" />, active: tab === "labs", onClick: () => setTab("labs") },
        { id: "m-add", label: "إضافة", icon: <PlusIcon />, active: addPanel !== "none", onClick: () => setAddPanel(addPanel === "none" ? "med" : "none") },
        { id: "m-qr", label: "QR مؤقت", icon: <ScanIcon size="small" />, onClick: handleGenerateQr },
      ]}
      searchRecords={[
        ...record.medications.map((m) => ({
          id: `sr-med-${m.id}`,
          title: m.name,
          subtitle: `${m.dosage} • ${m.drug_class}`,
          category: m.status === "allergy" ? "حساسية" : "دواء",
          onSelect: () => setTab("meds"),
        })),
        ...record.lab_tests.map((l) => ({
          id: `sr-lab-${l.id}`,
          title: l.test_name,
          subtitle: `${l.value} ${l.unit} (${l.status})`,
          category: "تحليل",
          onSelect: () => setTab("labs"),
        })),
        ...record.visits.map((v) => ({
          id: `sr-visit-${v.id}`,
          title: v.doctor_name,
          subtitle: v.visit_date,
          category: "زيارة",
          onSelect: () => setTab("visits"),
        })),
        ...record.hospitalizations.map((h) => ({
          id: `sr-hosp-${h.id}`,
          title: h.hospital_name,
          subtitle: h.crisis_reason,
          category: "مستشفى",
          onSelect: () => setTab("hosps"),
        })),
      ]}
    >

      <main className="mx-auto grid max-w-7xl gap-6 overflow-x-clip px-4 pt-2 pb-8 lg:grid-cols-12 lg:pt-0">
        {/* ── Left/Start Profile Sidebar (single main scrollbar, clean sticky below header) ── */}
        <aside className="min-w-0 lg:sticky lg:top-11 lg:col-span-5 lg:max-h-[calc(100vh-9.5rem)] lg:self-start lg:overflow-x-hidden lg:overflow-y-auto">
          <div className="flex min-h-0 flex-col space-y-2.5">
            <div className="shrink-0 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    style={{ backgroundImage: getPatientAvatarGradient(record) }}
                    title={
                      record.total_iv_fluids_ml > 2000 || record.lab_tests.some((l) => l.status === "critical")
                        ? "حالة تتطلب انتباهاً (قيم حرجة أو سوائل مرتفعة)"
                        : patient.full_name
                    }
                    className="h-10 w-10 shrink-0 rounded-full shadow-sm ring-2 ring-surface"
                  />
                  <div>
                    <h1 className="text-base font-extrabold leading-tight text-ink">{patient.full_name}</h1>
                    <p dir="ltr" className="mt-0.5 w-fit font-[family-name:var(--font-figtree)] text-xs font-normal text-muted">
                      {patient.phone || "0101 234 5678"}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditPhone(patient.phone || "");
                      setEditBloodType(patient.blood_type || "O+");
                      setEditError("");
                      setEditProfileOpen(true);
                    }}
                    className="rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-ink transition-colors hover:bg-field"
                  >
                    تعديل
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmergencyOpen(true)}
                    className="rounded-lg border border-danger/40 bg-red-50 px-2.5 py-1 text-[11px] font-extrabold text-danger transition-opacity hover:opacity-90"
                  >
                    بطاقة الطوارئ
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center rounded-lg bg-field px-2.5 py-1 text-[11px] font-semibold text-body">
                  {patient.age} سنة
                </span>
                <span className="inline-flex items-center rounded-lg bg-field px-2.5 py-1 text-[11px] font-semibold text-body">
                  {patient.gender}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-field px-2.5 py-1 text-[11px] font-semibold text-body">
                  <span>فصيلة</span>
                  <span dir="ltr" className="font-[family-name:var(--font-figtree)] font-bold text-ink">
                    {patient.blood_type}
                  </span>
                </span>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-line/70 bg-surface px-3 py-1 text-xs font-semibold text-body">
                {patient.primary_diagnosis}
              </span>
            </div>

            {/* 3-Column Metric Row */}
            <div className="grid shrink-0 grid-cols-3 gap-3 border-y border-line py-2">
              <div>
                <div className="text-xs font-medium text-muted">الأدوية الحالية</div>
                <div className="mt-1 font-[family-name:var(--font-figtree)] text-sm font-bold text-ink">
                  {kpis.current_meds_count} أدوية
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-muted">الحساسيات</div>
                <div className={`mt-1 font-[family-name:var(--font-figtree)] text-sm font-bold ${kpis.allergies_count > 0 ? "text-danger" : "text-ink"}`}>
                  {kpis.allergies_count}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-muted">المحاليل</div>
                <div className={`mt-1 font-[family-name:var(--font-figtree)] text-sm font-bold ${kpis.total_iv_fluids_ml > 2000 ? "text-orange" : "text-ok"}`}>
                  {kpis.total_iv_fluids_ml} ml
                </div>
              </div>
            </div>

            {/* Medical Activity Heatmap */}
            <div className="shrink-0 rounded-2xl border border-line bg-surface p-3 shadow-xs">
              <ActivityHeatmap
                days={heatmapDays}
                label="النشاط الطبي للمريض"
                period="آخر 4 أشهر"
                unit={{ one: "إجراء طبي", other: "إجراءات طبية" }}
                selectedDate={selectedDate}
                onSelectDate={(d) => setSelectedDate((prev) => (prev === d ? null : d))}
              />
              {selectedDate && (
                <div className="mt-2 flex items-center justify-between text-xs text-muted">
                  <span>اليوم المحدد: <strong className="font-[family-name:var(--font-figtree)] text-ok">{selectedDate}</strong></span>
                  <button type="button" onClick={() => setSelectedDate(null)} className="font-bold text-ink underline">إلغاء</button>
                </div>
              )}
            </div>

            {/* Patient-Scoped Clinical Copilot (Modern Compact AI Chat) */}
            <div className="flex h-[320px] min-h-0 shrink-0 flex-col overflow-hidden rounded-2xl border border-line/60 bg-surface lg:h-[clamp(220px,calc(100vh-33rem),320px)]">
              {/* Minimal Header */}
              <div className="flex items-center justify-between border-b border-line/40 px-4 py-2">
                <div className="flex items-center gap-2">
                  <SparkIcon className="h-4 w-4 text-signal" />
                  <span className="text-xs font-extrabold text-ink">المساعد الطبي الذكي</span>
                </div>
                {chatMessages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setChatMessages([])}
                    className="text-[11px] font-semibold text-muted transition-colors hover:text-ink"
                  >
                    محادثة جديدة
                  </button>
                )}
              </div>

              {/* Scrollable Messages Area */}
              <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-xs">
                {chatMessages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 py-4 text-center">
                    <div className="grid h-9 w-9 place-items-center rounded-xl bg-signal-tint text-signal">
                      <SparkIcon className="h-4 w-4" />
                    </div>
                    <p className="max-w-[220px] text-[12px] leading-relaxed text-muted">
                      اسألني أي سؤال عن أدوية المريض، حساسياته، أو تحاليله من السجل.
                    </p>
                  </div>
                ) : (
                  chatMessages.map((msg, idx) =>
                    msg.role === "user" ? (
                      <div key={idx} className="flex justify-start">
                        <div className="max-w-[85%] rounded-2xl bg-field px-3.5 py-2 text-xs font-semibold leading-relaxed text-ink">
                          {msg.text}
                        </div>
                      </div>
                    ) : (
                      <div key={idx} className="flex items-start gap-2.5">
                        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-signal-tint text-signal">
                          <SparkIcon className="h-3.5 w-3.5" />
                        </span>
                        <p className="flex-1 pt-0.5 text-xs leading-relaxed text-body">
                          {msg.text}
                        </p>
                      </div>
                    )
                  )
                )}
              </div>

              {/* Modern Pill Composer Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleChatAsk(chatInput);
                }}
                className="p-2.5 pt-1"
              >
                <div className="flex items-center gap-2 rounded-2xl border border-line/70 bg-bg-soft px-3 py-1.5 transition-colors focus-within:border-line-strong">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="اسأل عن سجل المريض..."
                    style={{ outline: "none" }}
                    className="min-h-[32px] flex-1 border-0 bg-transparent text-xs text-ink placeholder:text-muted"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim()}
                    aria-label="إرسال"
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full transition-all ${
                      chatInput.trim()
                        ? "bg-signal text-[#171717] hover:opacity-90"
                        : "bg-field text-muted opacity-60"
                    }`}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden="true">
                      <path d="M12 19V5" />
                      <path d="m5 12 7-7 7 7" />
                    </svg>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </aside>

        {/* ── Right/End Main Column: Vertical Timeline ── */}
        <section className="min-w-0 lg:col-span-7 lg:min-h-[calc(100vh-8.5rem)]">
          {(pendingRequests.length > 0 || activeConsents.length > 0) && (
            <div className="mb-5 space-y-3">
              {pendingRequests.map((req) => {
                const chosenTtl = selectedTtlByConsent[req.consent_id] || 15;
                return (
                  <div key={req.consent_id} className="rounded-2xl border border-orange/40 bg-amber-50/70 p-4 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-extrabold text-ink">طلب موافقة من {req.doctor_name}</div>
                        <div className="text-xs text-muted">{req.specialty} {req.clinic ? `· ${req.clinic}` : ""} — {req.purpose}</div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex rounded-xl border border-line bg-surface p-0.5" role="group" aria-label="اختيار مدة المشاركة">
                          {([5, 15, 60] as const).map((mins) => (
                            <button
                              key={mins}
                              type="button"
                              onClick={() =>
                                setSelectedTtlByConsent((prev) => ({
                                  ...prev,
                                  [req.consent_id]: mins,
                                }))
                              }
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                chosenTtl === mins
                                  ? "bg-signal text-[#171717]"
                                  : "text-muted hover:text-ink"
                              }`}
                            >
                              {mins} د
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleApproveConsent(req.consent_id, chosenTtl)}
                          className="min-h-[38px] rounded-xl bg-ink px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90"
                        >
                          موافقة ({chosenTtl} د)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRejectConsent(req.consent_id)}
                          className="min-h-[38px] rounded-xl border border-danger/40 bg-surface px-3 py-1.5 text-xs font-bold text-danger hover:bg-red-50"
                        >
                          رفض
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
              {activeConsents.map((c) => (
                <div key={c.consent_id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-ok/30 bg-emerald-50/60 p-4 shadow-xs">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-ink">مشاركة سارية مع {c.doctor_name}</span>
                      <span dir="ltr" className="rounded-lg bg-surface px-2 py-0.5 font-mono text-xs font-extrabold text-ok border border-ok/30">
                        {formatCountdown(c.expires_at, nowMs)}
                      </span>
                    </div>
                    <div className="text-xs text-muted">{c.specialty} · تنتهي في {new Date(c.expires_at).toLocaleTimeString("ar-EG")}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRevokeConsent(c.consent_id)}
                    className="min-h-[38px] rounded-xl bg-danger px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90"
                  >
                    إلغاء المشاركة فوراً
                  </button>
                </div>
              ))}
            </div>
          )}
          {/* Quick Add Collapsible Forms */}
          {addPanel === "med" && (
            <form onSubmit={handleAddMed} className="mb-6 space-y-3 rounded-2xl border border-line bg-surface p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-ink">إضافة دواء أو حساسية جديدة</h3>
                <button type="button" onClick={() => setAddPanel("none")} className="text-xs font-bold text-muted">إلغاء</button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <select value={medForm.status} onChange={(e) => setMedForm({ ...medForm, status: e.target.value })} className="min-h-[42px] rounded-xl border border-line-strong bg-bg-soft px-3 text-sm">
                  <option value="current">دواء حالي</option>
                  <option value="past">دواء سابق</option>
                  <option value="allergy">حساسية دوائية</option>
                </select>
                <input value={medForm.name} onChange={(e) => setMedForm({ ...medForm, name: e.target.value })} required placeholder="اسم الدواء" className="min-h-[42px] rounded-xl border border-line-strong bg-bg-soft px-3 text-sm" />
                <input value={medForm.dosage} onChange={(e) => setMedForm({ ...medForm, dosage: e.target.value })} placeholder="الجرعة" className="min-h-[42px] rounded-xl border border-line-strong bg-bg-soft px-3 text-sm" />
                <input value={medForm.frequency} onChange={(e) => setMedForm({ ...medForm, frequency: e.target.value })} placeholder="التكرار" className="min-h-[42px] rounded-xl border border-line-strong bg-bg-soft px-3 text-sm" />
              </div>
              <div>
                <label htmlFor="med-rx-upload" className="mb-1 block text-xs font-bold text-body">رفع صورة الروشتة (PNG / JPG / SVG / PDF)</label>
                <input
                  id="med-rx-upload"
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setMedFile(e.target.files?.[0] || null)}
                  className="min-h-[42px] w-full rounded-xl border border-dashed border-line-strong bg-bg-soft px-3 py-2 text-xs text-body"
                />
                {medFile && <p className="mt-1 text-xs font-semibold text-ok">تم اختيار: {medFile.name}</p>}
              </div>
              <button type="submit" className="min-h-[42px] rounded-xl bg-ink px-5 text-sm font-bold text-white">حفظ</button>
            </form>
          )}

          {addPanel === "lab" && (
            <form onSubmit={handleAddLab} className="mb-6 space-y-3 rounded-2xl border border-line bg-surface p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-ink">إضافة نتيجة وصورة تحليل جديد</h3>
                <button type="button" onClick={() => setAddPanel("none")} className="text-xs font-bold text-muted">إلغاء</button>
              </div>
              <div className="grid gap-3 sm:grid-cols-4">
                <input value={labForm.test_name} onChange={(e) => setLabForm({ ...labForm, test_name: e.target.value })} required placeholder="اسم التحليل" className="min-h-[42px] rounded-xl border border-line-strong bg-bg-soft px-3 text-sm" />
                <input type="number" step="0.01" value={labForm.value} onChange={(e) => setLabForm({ ...labForm, value: e.target.value })} required placeholder="النتيجة" className="min-h-[42px] rounded-xl border border-line-strong bg-bg-soft px-3 text-sm" />
                <select value={labForm.status} onChange={(e) => setLabForm({ ...labForm, status: e.target.value })} className="min-h-[42px] rounded-xl border border-line-strong bg-bg-soft px-3 text-sm">
                  <option value="normal">normal</option>
                  <option value="high">high</option>
                  <option value="low">low</option>
                  <option value="critical">critical</option>
                </select>
                <input type="date" value={labForm.test_date} onChange={(e) => setLabForm({ ...labForm, test_date: e.target.value })} className="min-h-[42px] rounded-xl border border-line-strong bg-bg-soft px-3 text-sm" />
              </div>
              <div>
                <label htmlFor="lab-file-upload" className="mb-1 block text-xs font-bold text-body">رفع صورة أو تقرير التحليل (PNG / JPG / SVG / PDF)</label>
                <input
                  id="lab-file-upload"
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setLabFile(e.target.files?.[0] || null)}
                  className="min-h-[42px] w-full rounded-xl border border-dashed border-line-strong bg-bg-soft px-3 py-2 text-xs text-body"
                />
                {labFile && <p className="mt-1 text-xs font-semibold text-ok">تم اختيار: {labFile.name}</p>}
              </div>
              <button type="submit" className="min-h-[42px] rounded-xl bg-ink px-5 text-sm font-bold text-white">حفظ التحليل</button>
            </form>
          )}

          {addPanel === "hosp" && (
            <form onSubmit={handleAddHosp} className="mb-6 space-y-3 rounded-2xl border border-line bg-surface p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-ink">تسجيل دخول مستشفى ومحاليل</h3>
                <button type="button" onClick={() => setAddPanel("none")} className="text-xs font-bold text-muted">إلغاء</button>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <input value={hospForm.hospital_name} onChange={(e) => setHospForm({ ...hospForm, hospital_name: e.target.value })} required placeholder="اسم المستشفى" className="min-h-[42px] rounded-xl border border-line-strong bg-bg-soft px-3 text-sm" />
                <input value={hospForm.crisis_reason} onChange={(e) => setHospForm({ ...hospForm, crisis_reason: e.target.value })} required placeholder="سبب الأزمة" className="min-h-[42px] rounded-xl border border-line-strong bg-bg-soft px-3 text-sm" />
                <input type="date" value={hospForm.admission_date} onChange={(e) => setHospForm({ ...hospForm, admission_date: e.target.value })} required className="min-h-[42px] rounded-xl border border-line-strong bg-bg-soft px-3 text-sm" />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-ink">المحاليل الوريدية</span>
                <button type="button" onClick={() => setIvRows([...ivRows, { fluid_name: "", quantity_ml: "", infusion_rate: "" }])} className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-bold">
                  <PlusIcon /> إضافة محلول
                </button>
              </div>
              {ivRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-3 gap-2">
                  <input value={row.fluid_name} onChange={(e) => { const n = [...ivRows]; n[idx].fluid_name = e.target.value; setIvRows(n); }} placeholder="المحلول" className="min-h-[40px] rounded-lg border border-line-strong bg-bg-soft px-2 text-xs" />
                  <input type="number" value={row.quantity_ml} onChange={(e) => { const n = [...ivRows]; n[idx].quantity_ml = e.target.value; setIvRows(n); }} placeholder="ml" className="min-h-[40px] rounded-lg border border-line-strong bg-bg-soft px-2 text-xs" />
                  <input value={row.infusion_rate} onChange={(e) => { const n = [...ivRows]; n[idx].infusion_rate = e.target.value; setIvRows(n); }} placeholder="المعدل" className="min-h-[40px] rounded-lg border border-line-strong bg-bg-soft px-2 text-xs" />
                </div>
              ))}
              <button type="submit" className="min-h-[42px] rounded-xl bg-ink px-5 text-sm font-bold text-white">حفظ</button>
            </form>
          )}

          {/* Timeline Top Badge */}
          <div className="relative flex flex-col items-center">
            <div className="z-10 mb-5 rounded-full border border-line/60 bg-field/80 px-4 py-1 text-xs font-bold text-muted">
              السجل الطبي الزمني
            </div>

            {/* Vertical Timeline Track */}
            <div className="relative w-full space-y-5 before:absolute before:top-0 before:bottom-10 before:left-1/2 before:-z-0 before:w-px before:-translate-x-1/2 before:bg-line">
              {/* 1. Visits Cards */}
              {(tab === "all" || tab === "visits") &&
                record.visits.map((v) => (
                  <article key={`v-${v.id}`} className="relative z-10 rounded-2xl border border-line bg-surface p-4 shadow-xs">
                    <div className="mb-3 flex items-center justify-between text-xs text-muted">
                      <span>زيارة سريرية مع <strong className="text-ink">{v.doctor_name}</strong></span>
                      <span className="font-[family-name:var(--font-figtree)]">{v.visit_date}</span>
                    </div>

                    <div className="divide-y divide-line rounded-xl border border-line bg-bg-soft/60">
                      <div className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-sm">
                        <span className="flex items-center gap-2 font-semibold text-ink">
                          <HeartIcon className="text-ok" /> النظام الغذائي
                        </span>
                        <span className="max-w-md text-left text-xs text-body">{v.diet_instructions}</span>
                      </div>
                      <div className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-sm">
                        <span className="flex items-center gap-2 font-semibold text-ink">
                          <ActivityIcon className="text-signal-strong" /> التمارين
                        </span>
                        <span className="max-w-md text-left text-xs text-body">{v.exercise_instructions}</span>
                      </div>
                      <div className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-sm">
                        <span className="flex items-center gap-2 font-semibold text-danger">
                          <DangerIcon className="text-danger" /> الطوارئ
                        </span>
                        <span className="max-w-md text-left text-xs text-body">{v.lifestyle_warnings}</span>
                      </div>
                      <div className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-sm">
                        <span className="flex items-center gap-2 font-semibold text-orange">
                          <CalendarIcon className="text-orange" /> المتابعة
                        </span>
                        <span className="max-w-md text-left text-xs text-body">{v.follow_up_plan}</span>
                      </div>
                    </div>

                    {v.approved_medications.length > 0 && (
                      <div className="mt-3 flex items-center justify-between text-xs text-muted">
                        <span>الأدوية المعتمدة: <strong className="text-ok">{v.approved_medications.join("، ")}</strong></span>
                      </div>
                    )}
                  </article>
                ))}

              {/* 2. Floating Allergy / Fluid Alert Pills (like -A$36 refunded pill) */}
              {(tab === "all" || tab === "meds") &&
                record.allergies.map((al) => (
                  <div key={`al-${al.id}`} className="relative z-10 flex justify-center">
                    <div className="inline-flex items-center gap-2 rounded-full border border-danger/30 bg-surface px-4 py-1.5 text-xs font-bold shadow-xs">
                      <DangerIcon className="text-danger" />
                      <span className="text-danger">حساسية دوائية: {al.name}</span>
                      <span className="text-muted">({al.reaction_severity || al.drug_class})</span>
                    </div>
                  </div>
                ))}

              {/* 3. Hospitalizations & IV Fluids Cards */}
              {(tab === "all" || tab === "hosps") &&
                record.hospitalizations.map((h) => (
                  <article key={`h-${h.id}`} className="relative z-10 rounded-2xl border border-line bg-surface p-4 shadow-xs">
                    <div className="mb-3 flex items-center justify-between text-xs text-muted">
                      <span>دخول مستشفى <strong className="text-ink">{h.hospital_name}</strong></span>
                      <span className={`font-[family-name:var(--font-figtree)] font-bold ${h.total_iv_ml > 2000 ? "text-danger" : "text-orange"}`}>
                        {h.total_iv_ml} ml
                      </span>
                    </div>
                    <div className="rounded-xl border border-line bg-bg-soft/70 p-3 text-xs">
                      <div className="font-bold text-ink">{h.crisis_reason}</div>
                      <ul className="mt-2 space-y-1 text-body">
                        {h.iv_fluids.map((f) => (
                          <li key={f.id} className="flex justify-between">
                            <span>{f.fluid_name}</span>
                            <span className="font-[family-name:var(--font-figtree)] font-semibold">{f.quantity_ml} ml · {f.infusion_rate}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="mt-2.5 flex justify-between text-xs text-muted">
                      <span>{h.department}</span>
                      <span className="font-[family-name:var(--font-figtree)]">{h.admission_date}</span>
                    </div>
                  </article>
                ))}

              {/* 4. Medications & Prescriptions Card */}
              {(tab === "all" || tab === "meds") && (
                <article className="relative z-10 rounded-2xl border border-line bg-surface p-4 shadow-xs">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ink">الأدوية والروشتات</span>
                    <div className="flex gap-1.5">
                      {([
                        ["current", `حالية (${record.current_medications.length})`],
                        ["past", `سابقة (${record.past_medications.length})`],
                        ["allergy", `حساسية (${record.allergies.length})`],
                      ] as const).map(([k, lbl]) => (
                        <button
                          key={k}
                          onClick={() => setMedSubTab(k)}
                          className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                            medSubTab === k ? "bg-signal-tint text-ink" : "bg-field text-muted"
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="divide-y divide-line rounded-xl border border-line bg-bg-soft/60">
                    {medLists[medSubTab].map((m) => (
                      <div key={m.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                        <div>
                          <span className="font-bold text-ink">{m.name}</span>
                          <span className="mr-2 text-muted">{m.dosage} {m.frequency}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-field px-2 py-0.5 font-semibold text-body">{m.drug_class || m.status}</span>
                          {m.prescription_image_url && (
                            <button
                              onClick={() => setRxModal({ title: `روشتة: ${m.name}`, url: m.prescription_image_url })}
                              className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 font-bold text-ink hover:bg-signal-tint"
                            >
                              <ShowIcon /> الروشتة
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              )}

              {/* 5. Labs Timeline Card */}
              {(tab === "all" || tab === "labs") && (
                <article className="relative z-10 rounded-2xl border border-line bg-surface p-4 shadow-xs">
                  <div className="mb-3 flex items-center justify-between text-xs">
                    <span className="font-bold text-ink">نتائج التحاليل الطبية</span>
                    <span className="text-muted">{record.lab_tests.length} تحليل</span>
                  </div>
                  <LabTrendsChart labs={record.lab_tests} />
                  <div className="divide-y divide-line rounded-xl border border-line bg-bg-soft/60">
                    {record.lab_tests.map((l) => (
                      <div key={l.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                        <div>
                          <span className="font-bold text-ink">{l.test_name}</span>
                          <span className="mr-2 text-muted">{l.test_date}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-[family-name:var(--font-figtree)] font-bold text-ink">{l.value} {l.unit}</span>
                          <span className={`rounded-full px-2 py-0.5 font-bold ${
                            l.status === "critical" ? "bg-red-100 text-danger" : l.status === "normal" ? "bg-emerald-100 text-ok" : "bg-amber-100 text-orange"
                          }`}>{l.status}</span>
                          {l.report_file_url && (
                            <button
                              onClick={() => setRxModal({ title: `تقرير تحليل: ${l.test_name}`, url: l.report_file_url })}
                              className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 font-bold text-ink hover:bg-signal-tint"
                            >
                              <ShowIcon /> التقرير
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              )}
              {/* 6. Access Audit Log Card */}
              <article className="relative z-10 rounded-2xl border border-line bg-surface p-4 shadow-xs">
                <div className="mb-3 flex items-center justify-between text-xs">
                  <span className="font-bold text-ink">سجل الوصول والأمان (Access Log)</span>
                  <span className="text-muted">{accessLogs.length} عملية</span>
                </div>
                {accessLogs.length === 0 ? (
                  <p className="text-xs text-muted">لم يقم أي طبيب بفتح ملفك حتى الآن.</p>
                ) : (
                  <div className="divide-y divide-line rounded-xl border border-line bg-bg-soft/60">
                    {accessLogs.slice(0, 10).map((log) => (
                      <div key={log.id} className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs">
                        <div>
                          <span className="font-bold text-ink">{log.doctor_name}</span>
                          {log.specialty && <span className="mr-2 text-muted">({log.specialty})</span>}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-field px-2 py-0.5 font-mono text-[11px] font-bold text-ink">{log.action}</span>
                          <span dir="ltr" className="text-[11px] text-muted">{new Date(log.at).toLocaleString("ar-EG")}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            </div>

            {/* Bottom Journey Marker (like "This is where their journey begins") */}
            <div className="relative z-10 mt-6 flex flex-col items-center gap-2 text-center">
              <div className="grid h-10 w-10 place-items-center rounded-full border border-line bg-field text-muted">
                <HeartIcon />
              </div>
              <p className="text-xs font-semibold text-muted">
                هنا بدأت رحلة المتابعة القلبية في نظام Medix
              </p>
            </div>
          </div>
        </section>
      </main>

      {qrModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-labelledby="qr-modal-title">
          <div className="w-full max-w-sm rounded-2xl border border-line/60 bg-surface p-6 text-center shadow-2xl">
            <h3 id="qr-modal-title" className="mb-1 text-lg font-bold text-ink">
              كود المشاركة المؤقت ({qrModal.ttl_minutes || 15} دقيقة)
            </h3>
            <div dir="ltr" className="mx-auto mb-2 w-fit rounded-lg border border-ok/30 bg-emerald-50/70 px-3 py-1 font-mono text-sm font-extrabold text-ok">
              {formatCountdown(qrModal.expires_at, nowMs)}
            </div>
            <img src={qrModal.qr_data_url} alt="رمز QR لمشاركة السجل الطبي" className="mx-auto my-3 rounded-xl border border-line" />
            <div className="rounded-lg bg-field p-2 font-mono text-sm font-bold text-ink">{qrModal.token}</div>
            <p className="mt-2 text-xs text-muted">أعط هذا الرمز للطبيب لفتح سجلك الطبي فوراً.</p>
            <button onClick={() => setQrModal(null)} className="mt-4 min-h-[44px] w-full rounded-xl bg-ink py-2 text-sm font-bold text-white">إغلاق</button>
          </div>
        </div>
      )}

      <EmergencyCardModal
        open={emergencyOpen}
        onClose={() => setEmergencyOpen(false)}
        patient={patient}
        allergies={record.allergies}
        currentMedications={record.current_medications}
        qrDataUrl={qrModal?.qr_data_url}
      />

      {editProfileOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-profile-title"
          onClick={() => !editSaving && setEditProfileOpen(false)}
        >
          <form
            onSubmit={handleSaveProfile}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 id="edit-profile-title" className="text-base font-extrabold text-ink">
                تعديل بيانات الطوارئ والتواصل
              </h3>
              <button
                type="button"
                onClick={() => setEditProfileOpen(false)}
                className="rounded-lg p-1 text-muted hover:bg-field hover:text-ink"
                aria-label="إغلاق"
              >
                <CloseIcon />
              </button>
            </div>

            <div>
              <label htmlFor="edit-phone" className="mb-1 block text-xs font-bold text-body">
                رقم الموبايل
              </label>
              <input
                id="edit-phone"
                type="tel"
                dir="ltr"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                required
                placeholder="01012345678"
                className="min-h-[42px] w-full rounded-xl border border-line-strong bg-bg-soft px-3 text-sm text-ink"
              />
            </div>

            <div>
              <label htmlFor="edit-blood-type" className="mb-1 block text-xs font-bold text-body">
                فصيلة الدم
              </label>
              <select
                id="edit-blood-type"
                value={editBloodType}
                onChange={(e) => setEditBloodType(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-line-strong bg-bg-soft px-3 text-sm text-ink"
              >
                {BLOOD_TYPES.map((bt) => (
                  <option key={bt} value={bt}>
                    {bt}
                  </option>
                ))}
              </select>
            </div>

            {editError && (
              <p className="rounded-xl border border-danger/30 bg-red-50 px-3 py-2 text-xs font-bold text-danger">
                {editError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditProfileOpen(false)}
                disabled={editSaving}
                className="min-h-[40px] rounded-xl border border-line bg-field px-4 text-xs font-bold text-ink"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="min-h-[40px] rounded-xl bg-ink px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
              >
                {editSaving ? "جاري الحفظ..." : "حفظ التعديلات"}
              </button>
            </div>
          </form>
        </div>
      )}

      {rxModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-labelledby="rx-modal-title">
          <div className="w-full max-w-lg rounded-2xl border border-line bg-surface p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 id="rx-modal-title" className="font-bold text-ink">{rxModal.title}</h3>
              <button onClick={() => setRxModal(null)} aria-label="إغلاق المعاينة" className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-line px-3 py-1 text-xs font-bold">
                <CloseIcon /> إغلاق
              </button>
            </div>
            {rxModal.url.toLowerCase().endsWith(".pdf") ? (
              <iframe src={rxModal.url} title={rxModal.title} className="h-[480px] w-full rounded-xl border border-line" />
            ) : (
              <img src={rxModal.url} alt={rxModal.title} className="w-full rounded-xl border border-line" />
            )}
          </div>
        </div>
      )}
    </MedixNav>
  );
}
