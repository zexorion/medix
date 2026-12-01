"use client";

import { useEffect, useState } from "react";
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
} from "@/components/icons";
import { MedixNav } from "@/components/MedixNav";
import { ActivityHeatmap, type ActivityDay } from "@/components/ActivityHeatmap";
import type { PatientFullRecord, UserProfile } from "@/types/medix";

type TimelineFilter = "all" | "visits" | "meds" | "labs" | "hosps";

export default function PatientPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [record, setRecord] = useState<PatientFullRecord | null>(null);
  const [tab, setTab] = useState<TimelineFilter>("all");
  const [medSubTab, setMedSubTab] = useState<"current" | "past" | "allergy">("current");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [addPanel, setAddPanel] = useState<"none" | "med" | "lab" | "hosp">("none");
  const [qrModal, setQrModal] = useState<{ token: string; qr_data_url: string; expires_at: string } | null>(null);
  const [rxModal, setRxModal] = useState<{ title: string; url: string } | null>(null);

  const [medForm, setMedForm] = useState({ status: "current", name: "", drug_class: "", dosage: "", frequency: "", reaction_severity: "", notes: "" });
  const [medFile, setMedFile] = useState<File | null>(null);
  const [labForm, setLabForm] = useState({ test_name: "", value: "", unit: "mg/dL", normal_range: "", status: "normal", test_date: new Date().toISOString().slice(0, 10), lab_name: "" });
  const [labFile, setLabFile] = useState<File | null>(null);
  const [hospForm, setHospForm] = useState({ hospital_name: "", department: "", admission_date: new Date().toISOString().slice(0, 10), discharge_date: "", crisis_reason: "", summary: "" });
  const [ivRows, setIvRows] = useState([{ fluid_name: "", quantity_ml: "", infusion_rate: "" }]);

  async function loadRecord(pid: string) {
    const r = await fetch(`/api/patients/${pid}/record`);
    if (r.ok) setRecord(await r.json());
  }

  useEffect(() => {
    const raw = localStorage.getItem("medix_user");
    if (!raw) { router.push("/"); return; }
    const u: UserProfile = JSON.parse(raw);
    if (u.role !== "patient") { router.push("/doctor"); return; }
    setUser(u);
    loadRecord(u.id);
  }, [router]);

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
    return <div className="p-8 text-center text-sm font-semibold text-muted">جاري تحميل السجل الطبي...</div>;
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

  return (
    <MedixNav
      portalLabel="بوابة المريض"
      userName={patient.full_name}
      userSubtitle={`${patient.age} سنة • ${patient.blood_type}`}
      onQrClick={handleGenerateQr}
      onLogout={() => { localStorage.removeItem("medix_user"); router.push("/"); }}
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

      <main className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-12">
        {/* ── Left/Start Profile Sidebar (visitors.now style) ── */}
        <aside className="space-y-6 lg:sticky lg:top-20 lg:col-span-4 lg:self-start">
          <div className="space-y-4">
            <div className="h-16 w-16 rounded-full bg-gradient-to-br from-signal-strong via-orange to-sky shadow-sm ring-2 ring-surface" />

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-extrabold text-ink">{patient.full_name}</h1>
                <HeartIcon className="text-signal-strong" />
              </div>
              <p className="mt-0.5 text-xs font-medium text-muted">
                {patient.age} سنة · {patient.gender} · فصيلة {patient.blood_type}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-body">
                {patient.primary_diagnosis}
              </span>
            </div>

            {/* 3-Column Metric Row (First seen / Sessions / Revenue equivalent) */}
            <div className="grid grid-cols-3 gap-3 border-y border-line py-4">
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
            <div className="rounded-2xl border border-line bg-surface p-3.5 shadow-xs">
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

            {/* Quick Add Actions */}
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                onClick={() => setAddPanel(addPanel === "med" ? "none" : "med")}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink hover:border-signal-strong hover:bg-signal-tint"
              >
                <PlusIcon /> دواء / حساسية
              </button>
              <button
                onClick={() => setAddPanel(addPanel === "lab" ? "none" : "lab")}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink hover:border-signal-strong hover:bg-signal-tint"
              >
                <PlusIcon /> تحليل
              </button>
              <button
                onClick={() => setAddPanel(addPanel === "hosp" ? "none" : "hosp")}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink hover:border-signal-strong hover:bg-signal-tint"
              >
                <PlusIcon /> مستشفى / محاليل
              </button>
            </div>
          </div>
        </aside>

        {/* ── Right/End Main Column: Vertical Timeline (visitors.now style) ── */}
        <section className="lg:col-span-8">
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
            <h3 id="qr-modal-title" className="mb-2 text-lg font-bold text-ink">كود المشاركة المؤقت (15 دقيقة)</h3>
            <img src={qrModal.qr_data_url} alt="رمز QR لمشاركة السجل الطبي" className="mx-auto my-3 rounded-xl border border-line" />
            <div className="rounded-lg bg-field p-2 font-mono text-sm font-bold text-ink">{qrModal.token}</div>
            <p className="mt-2 text-xs text-muted">أعط هذا الرمز للطبيب لفتح سجلك الطبي فوراً.</p>
            <button onClick={() => setQrModal(null)} className="mt-4 min-h-[44px] w-full rounded-xl bg-ink py-2 text-sm font-bold text-white">إغلاق</button>
          </div>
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
