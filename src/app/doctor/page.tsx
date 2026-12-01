"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChartIcon,
  DangerIcon,
  DocumentIcon,
  ScanIcon,
  SearchIcon,
  ShieldDoneIcon,
  SparkIcon,
  TickSquareIcon,
  UsersIcon,
  VoiceIcon,
} from "@/components/icons";
import { MedixNav } from "@/components/MedixNav";
import type {
  CarePlanExtraction,
  DrugSafetyResponse,
  PatientFullRecord,
  PreVisitSummary,
  UserProfile,
} from "@/types/medix";

interface PatientListItem extends UserProfile {
  allergies_count: number;
  labs_count: number;
  hospitalizations_count: number;
  total_iv_fluids_ml: number;
}

export default function DoctorPage() {
  const router = useRouter();
  const [doctor, setDoctor] = useState<UserProfile | null>(null);
  const [patients, setPatients] = useState<PatientListItem[]>([]);
  const [query, setQuery] = useState("");
  const [qrToken, setQrToken] = useState("");
  const [qrError, setQrError] = useState("");

  const [selectedRecord, setSelectedRecord] = useState<PatientFullRecord | null>(null);
  const [summary, setSummary] = useState<PreVisitSummary | null>(null);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [doctorNotes, setDoctorNotes] = useState("");
  const [patientNeeds, setPatientNeeds] = useState("");
  const [proposedMeds, setProposedMeds] = useState("");
  const [medCheck, setMedCheck] = useState<DrugSafetyResponse | null>(null);
  const [approvedMeds, setApprovedMeds] = useState("");
  const [transcript, setTranscript] = useState("");
  const [plan, setPlan] = useState<CarePlanExtraction | null>(null);
  const [recording, setRecording] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    const raw = localStorage.getItem("medix_user");
    if (!raw) { router.push("/"); return; }
    const u: UserProfile = JSON.parse(raw);
    if (u.role !== "doctor") { router.push("/patient"); return; }
    setDoctor(u);
    fetch("/api/patients").then((r) => r.json()).then((d) => setPatients(d.patients || []));
  }, [router]);

  async function startConsultation(pid: string) {
    setSavedMsg("");
    const [recResp, sumResp] = await Promise.all([
      fetch(`/api/patients/${pid}/record`),
      fetch("/api/ai/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patient_id: pid }),
      }),
    ]);
    const rec: PatientFullRecord = await recResp.json();
    const sum: PreVisitSummary = await sumResp.json();
    setSelectedRecord(rec);
    setSummary(sum);
    setStep(1);
    setDoctorNotes("");
    setPatientNeeds("");
    setProposedMeds("");
    setMedCheck(null);
    setApprovedMeds(rec.current_medications.map((m) => m.name).join("، "));
    setTranscript("");
    setPlan(null);
  }

  async function handleQrVerify(e: React.FormEvent) {
    e.preventDefault();
    setQrError("");
    const r = await fetch("/api/qr/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: qrToken }),
    });
    const d = await r.json();
    if (!r.ok) { setQrError(d.error || "رمز غير صالح"); return; }
    startConsultation(d.patient_id);
  }

  async function runSafetyCheck(medsText = proposedMeds) {
    if (!selectedRecord || !medsText.trim()) return;
    const r = await fetch("/api/ai/check-meds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ patient_id: selectedRecord.patient.id, proposed_meds: medsText }),
    });
    setMedCheck(await r.json());
  }

  async function runVoiceExtract(text = transcript) {
    if (!selectedRecord) return;
    const r = await fetch("/api/ai/voice-extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ patient_id: selectedRecord.patient.id, transcript: text }),
    });
    const d: CarePlanExtraction = await r.json();
    setPlan(d);
    setTranscript(d.raw_transcript);
  }

  async function saveVisit() {
    if (!selectedRecord || !doctor) return;
    const r = await fetch("/api/visits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patient_id: selectedRecord.patient.id,
        doctor_id: doctor.id,
        doctor_name: doctor.full_name,
        doctor_notes: doctorNotes,
        patient_needs: patientNeeds,
        approved_medications: approvedMeds,
        raw_transcript: transcript,
        diet_instructions: plan?.diet_instructions || "",
        exercise_instructions: plan?.exercise_instructions || "",
        lifestyle_warnings: plan?.lifestyle_warnings || "",
        follow_up_plan: plan?.follow_up_plan || "",
        ai_patient_summary: plan?.ai_patient_summary || "",
      }),
    });
    if (r.ok) {
      setSavedMsg("تم اعتماد وحفظ الزيارة الطبية في سجل المريض بنجاح.");
      setSelectedRecord(null);
    }
  }

  if (!doctor) return null;

  const filtered = patients.filter(
    (p) => !query.trim() || p.full_name.toLowerCase().includes(query.toLowerCase()) || p.primary_diagnosis.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <MedixNav
      portalLabel={selectedRecord ? `العيادة / كشف: ${selectedRecord.patient.full_name}` : "العيادة / دليل المرضى"}
      userName={doctor.full_name}
      userSubtitle={selectedRecord ? "أثناء الكشف السريري" : "طبيب معالج"}
      onLogout={() => { localStorage.removeItem("medix_user"); router.push("/"); }}
      sections={[
        {
          title: "العيادة",
          items: [
            {
              id: "dir",
              label: "دليل المرضى",
              icon: <UsersIcon size="small" />,
              badge: patients.length,
              active: !selectedRecord,
              onClick: () => setSelectedRecord(null),
            },
          ],
        },
        ...(selectedRecord
          ? [
              {
                title: "خطوات الكشف",
                items: [
                  { id: "s1", label: "1. الملخص الذكي", icon: <SparkIcon className="h-4 w-4" />, active: step === 1, onClick: () => setStep(1) },
                  { id: "s2", label: "2. ملاحظات الكشف", icon: <DocumentIcon size="small" />, active: step === 2, onClick: () => setStep(2) },
                  { id: "s3", label: "3. فحص الأدوية", icon: <ShieldDoneIcon size="small" />, active: step === 3, onClick: () => setStep(3) },
                  { id: "s4", label: "4. الريكورد والحفظ", icon: <VoiceIcon size="small" />, active: step === 4, onClick: () => setStep(4) },
                ],
              },
            ]
          : []),
      ]}
      mobileItems={
        selectedRecord
          ? [
              { id: "m-dir", label: "المرضى", icon: <UsersIcon size="small" />, onClick: () => setSelectedRecord(null) },
              { id: "m-s1", label: "الملخص", icon: <SparkIcon className="h-4 w-4" />, active: step === 1, onClick: () => setStep(1) },
              { id: "m-s2", label: "الملاحظات", icon: <DocumentIcon size="small" />, active: step === 2, onClick: () => setStep(2) },
              { id: "m-s3", label: "الأدوية", icon: <ShieldDoneIcon size="small" />, active: step === 3, onClick: () => setStep(3) },
              { id: "m-s4", label: "الحفظ", icon: <VoiceIcon size="small" />, active: step === 4, onClick: () => setStep(4) },
            ]
          : [
              { id: "m-dir", label: "دليل المرضى", icon: <UsersIcon size="small" />, active: true, onClick: () => setSelectedRecord(null) },
            ]
      }
      searchRecords={patients.map((p) => ({
        id: `sr-pat-${p.id}`,
        title: p.full_name,
        subtitle: p.primary_diagnosis,
        category: `${p.age} سنة`,
        onSelect: () => startConsultation(p.id),
      }))}
    >

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6">
        {savedMsg && (
          <div role="status" aria-live="polite" className="flex items-center gap-2 rounded-2xl border border-ok/30 bg-emerald-50 p-4 text-sm font-bold text-ok">
            <TickSquareIcon className="text-ok" />
            {savedMsg}
          </div>
        )}

        {!selectedRecord ? (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
                <label htmlFor="doc-search" className="mb-2 flex items-center gap-2 font-bold text-ink">
                  <SearchIcon className="text-signal-strong" /> دليل مرضى القلب
                </label>
                <input
                  id="doc-search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ابحث بالاسم أو التشخيص..."
                  className="min-h-[44px] w-full rounded-xl border border-line-strong bg-bg-soft px-3.5 py-2 text-sm"
                />
              </div>

              <form onSubmit={handleQrVerify} className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
                <label htmlFor="qr-token-input" className="mb-2 flex items-center gap-2 font-bold text-ink">
                  <ScanIcon className="text-signal-strong" /> فتح سجل المريض عبر رمز QR المؤقت
                </label>
                <div className="flex gap-2">
                  <input
                    id="qr-token-input"
                    value={qrToken}
                    onChange={(e) => setQrToken(e.target.value)}
                    placeholder="أدخل رمز MEDIX-..."
                    className="min-h-[44px] flex-1 rounded-xl border border-line-strong bg-bg-soft px-3.5 py-2 text-sm"
                  />
                  <button type="submit" className="min-h-[44px] rounded-xl bg-ink px-5 py-2 text-sm font-bold text-white hover:bg-body">
                    فتح
                  </button>
                </div>
                {qrError && <p role="alert" className="mt-2 text-xs font-bold text-danger">{qrError}</p>}
              </form>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {filtered.map((p) => (
                <article key={p.id} className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-5 shadow-xs transition-colors hover:border-signal-strong">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-ink">{p.full_name}</strong>
                      <span className="rounded-full bg-signal-tint px-2.5 py-0.5 text-xs font-bold text-ink">{p.age} سنة | {p.blood_type}</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-body">{p.primary_diagnosis}</p>
                    <div className="my-3 flex flex-wrap gap-1.5 text-xs font-bold">
                      <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-danger">حساسيات: {p.allergies_count}</span>
                      <span className="rounded-full bg-field px-2.5 py-0.5 text-ink">تحاليل: {p.labs_count}</span>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-orange">محاليل: {p.total_iv_fluids_ml} ml</span>
                    </div>
                  </div>
                  <button onClick={() => startConsultation(p.id)} className="min-h-[44px] w-full rounded-xl bg-ink py-2 text-sm font-bold text-white hover:bg-body">
                    بدء الكشف الذكي
                  </button>
                </article>
              ))}
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-5 shadow-xs">
              <div>
                <h2 className="text-lg font-extrabold text-ink">الكشف السريري: {selectedRecord.patient.full_name}</h2>
                <p className="text-xs text-muted">{selectedRecord.patient.primary_diagnosis}</p>
              </div>
              <button onClick={() => setSelectedRecord(null)} className="min-h-[40px] rounded-xl border border-line px-3.5 py-1.5 text-sm font-bold hover:bg-field">
                العودة للدليل
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 md:grid-cols-4" role="tablist" aria-label="خطوات الكشف">
              {([
                [1, "1. تهيئة الإيجنت والملخص"],
                [2, "2. ملاحظات الكشف"],
                [3, "3. فحص الأدوية قبل الروشتة"],
                [4, "4. الريكورد الصوتي والحفظ"],
              ] as const).map(([num, label]) => (
                <button
                  key={num}
                  role="tab"
                  aria-selected={step === num}
                  onClick={() => setStep(num)}
                  className={`min-h-[44px] rounded-xl px-3 py-2.5 text-xs font-bold transition-colors ${
                    step === num ? "bg-ink text-white" : "border border-line bg-surface text-body hover:bg-field"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {step === 1 && summary && (
              <div className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-xs">
                <div className="rounded-xl bg-signal-tint/60 p-3.5 text-sm font-semibold text-ink">{summary.executive_summary}</div>
                {summary.iv_summary.fluid_overload_alert && (
                  <div role="alert" className="flex items-center gap-2 rounded-xl border border-danger/30 bg-red-50 p-3.5 text-sm font-bold text-danger">
                    <DangerIcon className="shrink-0 text-danger" />
                    Fluid Overload Alert: إجمالي المحاليل الوريدية {summary.iv_summary.total_iv_fluids_ml} ml (تجاوز 2000 ml).
                  </div>
                )}
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <h4 className="mb-2 font-bold text-danger">التنبيهات الحمراء (Red Flags)</h4>
                    <div className="space-y-2">
                      {summary.red_flags.map((f, i) => (
                        <div key={i} className="flex items-start gap-2 rounded-xl bg-red-50 p-2.5 text-xs font-semibold text-danger">
                          <DangerIcon className="mt-0.5 shrink-0" />
                          <span>{f}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="mb-2 font-bold text-ink">نقاط التركيز المقترحة</h4>
                    <ul className="list-disc space-y-1.5 pr-5 text-sm text-body">
                      {summary.clinical_focus_points.map((pt, i) => <li key={i}>{pt}</li>)}
                    </ul>
                  </div>
                </div>
                <button onClick={() => setStep(2)} className="min-h-[44px] rounded-xl bg-ink px-5 py-2 text-sm font-bold text-white hover:bg-body">
                  التالي: ملاحظات الكشف
                </button>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-xs">
                <div>
                  <label htmlFor="doc-notes" className="mb-1 block text-xs font-bold text-ink">ملاحظات الطبيب والفحص السريري</label>
                  <textarea id="doc-notes" value={doctorNotes} onChange={(e) => setDoctorNotes(e.target.value)} rows={3} placeholder="الضغط، النبض، نتائج السماعة..." className="w-full rounded-xl border border-line-strong bg-bg-soft p-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="pat-needs" className="mb-1 block text-xs font-bold text-ink">احتياجات المريض وشكواه</label>
                  <textarea id="pat-needs" value={patientNeeds} onChange={(e) => setPatientNeeds(e.target.value)} rows={2} placeholder="الشكوى الحالية أو المسكن المطلوب..." className="w-full rounded-xl border border-line-strong bg-bg-soft p-3 text-sm" />
                </div>
                <button onClick={() => setStep(3)} className="min-h-[44px] rounded-xl bg-ink px-5 py-2 text-sm font-bold text-white hover:bg-body">
                  التالي: فحص الأدوية
                </button>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-xs">
                <h3 className="flex items-center gap-2 font-bold text-ink">
                  <ShieldDoneIcon className="text-signal-strong" /> فحص أمان الأدوية قبل الروشتة (3 طبقات)
                </h3>
                <div>
                  <label htmlFor="proposed-meds" className="mb-1 block text-xs font-bold text-body">الأدوية المقترحة</label>
                  <textarea id="proposed-meds" value={proposedMeds} onChange={(e) => setProposedMeds(e.target.value)} rows={2} placeholder="مثال: Augmentin, Ibuprofen, Paracetamol" className="w-full rounded-xl border border-line-strong bg-bg-soft p-3 text-sm" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => runSafetyCheck()} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-sm font-bold text-white hover:bg-body">
                    <ShieldDoneIcon /> فحص الأمان الآن
                  </button>
                  <button onClick={() => { const t = "Augmentin, Ibuprofen, Paracetamol"; setProposedMeds(t); runSafetyCheck(t); }} className="min-h-[44px] rounded-xl border border-line bg-field px-4 py-2 text-sm font-bold text-ink hover:bg-signal-tint">
                    اختبار سريع للتعارض
                  </button>
                </div>
                {medCheck && (
                  <div className="space-y-2" aria-live="polite">
                    {medCheck.results.map((r, i) => (
                      <div key={i} className={`rounded-xl border p-3.5 text-sm ${
                        r.status === "contraindicated" ? "border-danger/30 bg-red-50 text-danger" : r.status === "caution" ? "border-orange/30 bg-amber-50 text-orange" : "border-ok/30 bg-emerald-50 text-ok"
                      }`}>
                        <div className="font-bold">{r.drug_name} ({r.drug_class}) — {r.status}</div>
                        <ul className="mt-1 list-disc pr-5 text-xs">{r.reasons.map((rs, j) => <li key={j}>{rs}</li>)}</ul>
                        {r.alternatives.length > 0 && <div className="mt-1 text-xs font-bold">البدائل المقترحة: {r.alternatives.join("، ")}</div>}
                      </div>
                    ))}
                  </div>
                )}
                <div>
                  <label htmlFor="approved-meds" className="mb-1 block text-xs font-bold text-ink">الأدوية المعتمدة النهائية</label>
                  <input id="approved-meds" value={approvedMeds} onChange={(e) => setApprovedMeds(e.target.value)} className="min-h-[44px] w-full rounded-xl border border-line-strong bg-bg-soft p-3 text-sm" />
                </div>
                <button onClick={() => setStep(4)} className="min-h-[44px] rounded-xl bg-ink px-5 py-2 text-sm font-bold text-white hover:bg-body">
                  التالي: الريكورد الصوتي
                </button>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-xs">
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setRecording(!recording)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-danger px-4 py-2 text-sm font-bold text-white hover:opacity-90"
                  >
                    <VoiceIcon /> {recording ? "إيقاف التسجيل" : "تسجيل صوتي"}
                  </button>
                  <button
                    onClick={() => {
                      const s = "قلل الملح خالص في الأكل وما تشربش سوائل أكتر من لتر ونص. امشي مشي خفيف 15 دقيقة يومياً. لو حسيت بألم صدر أو تورم رجلين توجه للطوارئ فوراً. المتابعة بعد أسبوعين مع تحليل الكلى.";
                      setTranscript(s);
                      runVoiceExtract(s);
                    }}
                    className="min-h-[44px] rounded-xl border border-line bg-field px-4 py-2 text-sm font-bold text-ink hover:bg-signal-tint"
                  >
                    إدراج مثال صوتي جاهز للاختبار
                  </button>
                </div>
                <div>
                  <label htmlFor="voice-transcript" className="mb-1 block text-xs font-bold text-ink">نص التوصيات الطبية</label>
                  <textarea id="voice-transcript" value={transcript} onChange={(e) => setTranscript(e.target.value)} rows={3} placeholder="نص التوصيات..." className="w-full rounded-xl border border-line-strong bg-bg-soft p-3 text-sm" />
                </div>
                <button onClick={() => runVoiceExtract()} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-ink px-4 py-2 text-sm font-bold text-white hover:bg-body">
                  <SparkIcon className="h-4 w-4" /> استخلاص خطة الرعاية بالذكاء الاصطناعي
                </button>
                {plan && (
                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <label htmlFor="p-diet" className="mb-1 block text-xs font-bold text-ok">النظام الغذائي</label>
                      <textarea id="p-diet" value={plan.diet_instructions} onChange={(e) => setPlan({ ...plan, diet_instructions: e.target.value })} rows={2} className="w-full rounded-xl border border-ok/25 bg-emerald-50/70 p-2.5 text-sm" />
                    </div>
                    <div>
                      <label htmlFor="p-exer" className="mb-1 block text-xs font-bold text-ink">التمارين والنشاط</label>
                      <textarea id="p-exer" value={plan.exercise_instructions} onChange={(e) => setPlan({ ...plan, exercise_instructions: e.target.value })} rows={2} className="w-full rounded-xl border border-line bg-signal-tint/45 p-2.5 text-sm" />
                    </div>
                    <div>
                      <label htmlFor="p-warn" className="mb-1 block text-xs font-bold text-danger">التحذيرات وعلامات الخطر</label>
                      <textarea id="p-warn" value={plan.lifestyle_warnings} onChange={(e) => setPlan({ ...plan, lifestyle_warnings: e.target.value })} rows={2} className="w-full rounded-xl border border-danger/25 bg-red-50/70 p-2.5 text-sm" />
                    </div>
                    <div>
                      <label htmlFor="p-fup" className="mb-1 block text-xs font-bold text-orange">خطة المتابعة</label>
                      <textarea id="p-fup" value={plan.follow_up_plan} onChange={(e) => setPlan({ ...plan, follow_up_plan: e.target.value })} rows={2} className="w-full rounded-xl border border-line bg-field p-2.5 text-sm" />
                    </div>
                  </div>
                )}
                <button onClick={saveVisit} className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-spark py-3 text-sm font-extrabold text-ink transition-colors hover:bg-spark-strong">
                  <TickSquareIcon /> اعتماد وحفظ الزيارة في سجل المريض
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </MedixNav>
  );
}
