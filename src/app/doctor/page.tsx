"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CameraIcon,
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
import { ConsentStatusBadge } from "@/components/SeverityBadge";
import { Toast } from "@/components/Toast";
import { ConsentRequestModal } from "@/components/doctor/ConsentRequestModal";
import { PatientFileTabs } from "@/components/doctor/PatientFileTabs";
import { PrescriptionForm } from "@/components/doctor/PrescriptionForm";
import { QrScannerModal } from "@/components/doctor/QrScannerModal";
import { DoctorPortalSkeleton } from "@/components/MedixSkeleton";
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
  consent_status?: "none" | "pending" | "active";
}

export default function DoctorPage() {
  const router = useRouter();
  const [doctor, setDoctor] = useState<UserProfile | null>(null);
  const [patients, setPatients] = useState<PatientListItem[]>([]);
  const [query, setQuery] = useState("");
  const [qrToken, setQrToken] = useState("");
  const [qrError, setQrError] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);

  const [consentTarget, setConsentTarget] = useState<PatientListItem | null>(null);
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
  const [consentError, setConsentError] = useState("");
  const [lastBlockedPatientId, setLastBlockedPatientId] = useState<string | null>(null);
  const [shareTokensByPatient, setShareTokensByPatient] = useState<Record<string, string>>({});
  const [consentExpiresAt, setConsentExpiresAt] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  const activeShareToken = selectedRecord
    ? shareTokensByPatient[selectedRecord.patient.id] || null
    : null;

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
      if (u.role !== "doctor") {
        router.push("/patient");
        return;
      }
      setDoctor(u);
      localStorage.setItem("medix_user", JSON.stringify(u));
      const patResp = await fetch("/api/patients");
      if (patResp.ok) {
        const d = await patResp.json();
        if (!cancelled) setPatients(d.patients || []);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    if (!consentExpiresAt || !selectedRecord) {
      setRemainingSeconds(null);
      return;
    }
    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((new Date(consentExpiresAt).getTime() - Date.now()) / 1000));
      setRemainingSeconds(diff);
      if (diff <= 0) {
        handleConsentExpired(selectedRecord.patient.id, "انتهت مدة المشاركة، اطلب موافقة جديدة من المريض.");
      }
    };
    updateTimer();
    const id = setInterval(updateTimer, 1000);
    return () => clearInterval(id);
  }, [consentExpiresAt, selectedRecord]);

  const handleUnauthorized = useCallback(() => {
    localStorage.removeItem("medix_user");
    router.push("/");
  }, [router]);

  const refreshPatients = useCallback(async () => {
    const patResp = await fetch("/api/patients");
    if (patResp.status === 401) {
      handleUnauthorized();
      return;
    }
    if (patResp.ok) {
      const d = await patResp.json();
      setPatients(d.patients || []);
    }
  }, [handleUnauthorized]);

  function closeConsultation() {
    setSelectedRecord(null);
    setConsentExpiresAt(null);
  }

  function handleConsentExpired(pid?: string, msg = "انتهت مدة المشاركة أو تم إلغاؤها من المريض.") {
    setSelectedRecord(null);
    if (pid) {
      setShareTokensByPatient((prev) => {
        if (!(pid in prev)) return prev;
        const next = { ...prev };
        delete next[pid];
        return next;
      });
    }
    setConsentExpiresAt(null);
    setLastBlockedPatientId(pid || null);
    setConsentError(msg);
    refreshPatients();
  }

  // Auto-refresh directory while any consent request is pending
  useEffect(() => {
    if (selectedRecord) return;
    const hasPending = patients.some((p) => p.consent_status === "pending");
    if (!hasPending) return;
    const id = setInterval(() => {
      refreshPatients();
    }, 4000);
    return () => clearInterval(id);
  }, [selectedRecord, patients, refreshPatients]);

  async function startConsultation(pid: string, tokenOverride?: string, expiresOverride?: string) {
    setSavedMsg("");
    setConsentError("");
    setLastBlockedPatientId(null);
    const activeToken = tokenOverride ?? shareTokensByPatient[pid] ?? null;
    const headers: Record<string, string> = {};
    if (activeToken) headers["X-Share-Token"] = activeToken;

    const recResp = await fetch(`/api/patients/${pid}/record`, { headers });
    if (recResp.status === 401) {
      handleUnauthorized();
      return;
    }
    if (recResp.status === 403) {
      const errData = await recResp.json().catch(() => ({}));
      handleConsentExpired(pid, errData.message || "محتاج موافقة المريض أولاً أو انتهت مدة المشاركة.");
      return;
    }
    if (recResp.status === 404) {
      setConsentError("ملف المريض غير موجود.");
      setSelectedRecord(null);
      return;
    }
    if (!recResp.ok) {
      setConsentError("تعذر تحميل ملف المريض.");
      return;
    }

    const rec = (await recResp.json()) as PatientFullRecord & {
      consent?: { expires_at?: string };
    };

    const sumResp = await fetch("/api/ai/summary", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ patient_id: pid }),
    });
    const sum: PreVisitSummary = sumResp.ok ? await sumResp.json() : null;

    setSelectedRecord(rec);
    setSummary(sum);
    setConsentExpiresAt(expiresOverride || rec.consent?.expires_at || null);
    setStep(1);
    setDoctorNotes("");
    setPatientNeeds("");
    setProposedMeds("");
    setMedCheck(null);
    setApprovedMeds(rec.current_medications.map((m) => m.name).join("، "));
    setTranscript("");
    setPlan(null);
  }

  async function verifyShareCode(rawCode: string): Promise<string | null> {
    setQrError("");
    setConsentError("");
    const trimmed = rawCode.trim();
    if (!trimmed) {
      const msg = "يرجى إدخال كود المشاركة أو رمز QR";
      setQrError(msg);
      return msg;
    }
    const isSixDigitOrUri = /^\d{6}$/.test(trimmed) || trimmed.toLowerCase().startsWith("medix://share/");
    const endpoint = isSixDigitOrUri ? "/api/consent/redeem" : "/api/qr/verify";
    const r = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(isSixDigitOrUri ? { code: trimmed } : { token: trimmed }),
    });
    if (r.status === 401) {
      handleUnauthorized();
      return "انتهت الجلسة";
    }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = d.message || d.error || "رمز غير صالح أو منتهي الصلاحية";
      setQrError(msg);
      return msg;
    }
    if (d.share_token && d.patient_id) {
      setShareTokensByPatient((prev) => ({ ...prev, [d.patient_id]: d.share_token }));
    }
    setQrToken("");
    await refreshPatients();
    await startConsultation(d.patient_id, d.share_token, d.expires_at);
    return null;
  }

  async function handleQrVerify(e: React.FormEvent) {
    e.preventDefault();
    await verifyShareCode(qrToken);
  }

  async function runSafetyCheck(medsText = proposedMeds) {
    if (!selectedRecord || !medsText.trim()) return;
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (activeShareToken) headers["X-Share-Token"] = activeShareToken;
    const r = await fetch("/api/ai/check-meds", {
      method: "POST",
      headers,
      body: JSON.stringify({ patient_id: selectedRecord.patient.id, proposed_meds: medsText }),
    });
    if (r.status === 401) {
      handleUnauthorized();
      return;
    }
    if (r.status === 403) {
      handleConsentExpired(selectedRecord.patient.id);
      return;
    }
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
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (activeShareToken) headers["X-Share-Token"] = activeShareToken;
    const r = await fetch("/api/visits", {
      method: "POST",
      headers,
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
    if (r.status === 401) {
      handleUnauthorized();
      return;
    }
    if (r.status === 403) {
      handleConsentExpired(selectedRecord.patient.id);
      return;
    }
    if (r.ok) {
      setSavedMsg("تم اعتماد وحفظ الزيارة الطبية في سجل المريض بنجاح (العملية متسجلة في سجل وصول المريض).");
      closeConsultation();
    }
  }

  if (!doctor) return <DoctorPortalSkeleton />;

  const filtered = patients.filter((p) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      p.full_name.toLowerCase().includes(q) ||
      p.primary_diagnosis.toLowerCase().includes(q) ||
      (p.file_no || "").toLowerCase().includes(q)
    );
  });

  const blockedPatient = lastBlockedPatientId
    ? patients.find((p) => p.id === lastBlockedPatientId) || null
    : null;

  return (
    <MedixNav
      portalLabel={
        selectedRecord
          ? `العيادة / كشف: ${selectedRecord.patient.full_name}`
          : `${doctor.clinic_name || "العيادة"} / دليل المرضى`
      }
      userName={doctor.full_name}
      userSubtitle={doctor.specialty ? `${doctor.specialty} — ${doctor.clinic_name || "عيادة"}` : "طبيب معالج"}
      onLogout={async () => {
        await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
        localStorage.removeItem("medix_user");
        router.push("/");
      }}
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
              onClick: closeConsultation,
            },
          ],
        },
        ...(selectedRecord
          ? [
              {
                title: "خطوات الكشف",
                items: [
                  { id: "s1", label: "1. ملف المريض والملخص", icon: <SparkIcon className="h-4 w-4" />, active: step === 1, onClick: () => setStep(1) },
                  { id: "s2", label: "2. ملاحظات الكشف", icon: <DocumentIcon size="small" />, active: step === 2, onClick: () => setStep(2) },
                  { id: "s3", label: "3. الروشتة والتعارض", icon: <ShieldDoneIcon size="small" />, active: step === 3, onClick: () => setStep(3) },
                  { id: "s4", label: "4. الريكورد والحفظ", icon: <VoiceIcon size="small" />, active: step === 4, onClick: () => setStep(4) },
                ],
              },
            ]
          : []),
      ]}
      mobileItems={
        selectedRecord
          ? [
              { id: "m-dir", label: "المرضى", icon: <UsersIcon size="small" />, onClick: closeConsultation },
              { id: "m-s1", label: "الملف", icon: <SparkIcon className="h-4 w-4" />, active: step === 1, onClick: () => setStep(1) },
              { id: "m-s2", label: "الملاحظات", icon: <DocumentIcon size="small" />, active: step === 2, onClick: () => setStep(2) },
              { id: "m-s3", label: "الروشتة", icon: <ShieldDoneIcon size="small" />, active: step === 3, onClick: () => setStep(3) },
              { id: "m-s4", label: "الحفظ", icon: <VoiceIcon size="small" />, active: step === 4, onClick: () => setStep(4) },
            ]
          : [
              { id: "m-dir", label: "دليل المرضى", icon: <UsersIcon size="small" />, active: true, onClick: closeConsultation },
            ]
      }
      searchRecords={patients.map((p) => ({
        id: `sr-pat-${p.id}`,
        title: p.file_no ? `${p.full_name} (${p.file_no})` : p.full_name,
        subtitle: p.primary_diagnosis,
        category: `${p.age} سنة`,
        onSelect: () => startConsultation(p.id),
      }))}
    >
      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6">
        <Toast variant="success" message={savedMsg} onClose={() => setSavedMsg("")} />
        <Toast
          variant="error"
          message={consentError}
          actionLabel={blockedPatient ? "طلب موافقة جديدة" : undefined}
          onAction={
            blockedPatient
              ? () => {
                  setConsentError("");
                  setConsentTarget(blockedPatient);
                }
              : undefined
          }
          onClose={() => setConsentError("")}
        />

        {!selectedRecord ? (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
                <label htmlFor="doc-search" className="mb-2 flex items-center gap-2 font-bold text-ink">
                  <SearchIcon className="text-signal-strong" /> البحث عن مريض (بالاسم أو رقم الملف)
                </label>
                <input
                  id="doc-search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ابحث بالاسم أو رقم الملف (مثال: P001) أو التشخيص..."
                  className="min-h-[44px] w-full rounded-xl border border-line-strong bg-bg-soft px-3.5 py-2 text-sm"
                />
              </div>

              <form onSubmit={handleQrVerify} className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
                <label htmlFor="qr-token-input" className="mb-2 flex items-center gap-2 font-bold text-ink">
                  <ScanIcon className="text-signal-strong" /> إدخال كود المشاركة (6 أرقام) أو مسح QR
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    id="qr-token-input"
                    value={qrToken}
                    onChange={(e) => setQrToken(e.target.value)}
                    placeholder="أدخل كود 6 أرقام أو medix://share/..."
                    className="min-h-[44px] min-w-[180px] flex-1 rounded-xl border border-line-strong bg-bg-soft px-3.5 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setQrError("");
                      setScannerOpen(true);
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-ink bg-surface px-3.5 py-2 text-sm font-bold text-ink hover:bg-field"
                    title="مسح QR بالكاميرا"
                  >
                    <CameraIcon className="h-4 w-4" /> مسح بالكاميرا
                  </button>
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
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <strong className="block text-ink">{p.full_name}</strong>
                        {p.file_no && (
                          <span className="font-mono text-[11px] font-bold text-muted">ملف: {p.file_no}</span>
                        )}
                      </div>
                      <span className="shrink-0 rounded-full bg-signal-tint px-2.5 py-0.5 text-xs font-bold text-ink">
                        {p.age} سنة | {p.blood_type}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-body">{p.primary_diagnosis}</p>
                    <div className="my-3 flex flex-wrap gap-1.5 text-xs font-bold">
                      <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-danger">حساسيات: {p.allergies_count}</span>
                      <span className="rounded-full bg-field px-2.5 py-0.5 text-ink">تحاليل: {p.labs_count}</span>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-orange">محاليل: {p.total_iv_fluids_ml} ml</span>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-col gap-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-muted">حالة الموافقة:</span>
                      <ConsentStatusBadge status={p.consent_status} />
                    </div>
                    {p.consent_status === "active" ? (
                      <button onClick={() => startConsultation(p.id)} className="min-h-[44px] w-full rounded-xl bg-ink py-2 text-sm font-bold text-white hover:bg-body">
                        فتح الملف الطبي
                      </button>
                    ) : p.consent_status === "pending" ? (
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setQrError("");
                            setScannerOpen(true);
                          }}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-ink px-3 py-2 text-xs font-bold text-white hover:bg-body"
                        >
                          <CameraIcon className="h-4 w-4" /> مسح QR
                        </button>
                        <button
                          onClick={() => setConsentTarget(p)}
                          className="min-h-[44px] flex-1 rounded-xl border border-ink bg-surface px-3 py-2 text-xs font-bold text-ink hover:bg-field"
                        >
                          متابعة / كود
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => setConsentTarget(p)} className="min-h-[44px] w-full rounded-xl border border-ink bg-surface py-2 text-sm font-bold text-ink hover:bg-field">
                        طلب موافقة المريض
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </>
        ) : (
          <div className="space-y-4">
            {/* Patient File Header + Live Countdown */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-5 shadow-xs">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-extrabold text-ink">{selectedRecord.patient.full_name}</h2>
                  {selectedRecord.patient.file_no && (
                    <span className="rounded-full bg-field px-2.5 py-0.5 font-mono text-xs font-bold text-ink">
                      {selectedRecord.patient.file_no}
                    </span>
                  )}
                  <span className="rounded-full bg-signal-tint px-2.5 py-0.5 text-xs font-bold text-signal-ink">
                    {selectedRecord.patient.age} سنة | {selectedRecord.patient.blood_type}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">{selectedRecord.patient.primary_diagnosis}</p>
                {selectedRecord.allergies.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-bold text-danger">
                    <span>حساسية مسجلة:</span>
                    {selectedRecord.allergies.map((a) => (
                      <span key={a.id} className="rounded-full bg-red-100 px-2.5 py-0.5">
                        {a.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                {remainingSeconds !== null && (
                  <span
                    dir="ltr"
                    title="الوقت المتبقي للمشاركة"
                    className={`rounded-xl px-3 py-1.5 font-mono text-xs font-extrabold ${
                      remainingSeconds <= 60 ? "bg-red-100 text-danger" : "bg-signal-tint text-signal-ink"
                    }`}
                  >
                    {String(Math.floor(remainingSeconds / 60)).padStart(2, "0")}:
                    {String(remainingSeconds % 60).padStart(2, "0")}
                  </span>
                )}
                <button
                  onClick={closeConsultation}
                  className="min-h-[40px] rounded-xl border border-line px-3.5 py-1.5 text-sm font-bold hover:bg-field"
                >
                  العودة للدليل
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 md:grid-cols-4" role="tablist" aria-label="خطوات الكشف">
              {([
                [1, "1. ملف المريض والملخص"],
                [2, "2. ملاحظات الكشف"],
                [3, "3. إضافة روشتة والتعارض"],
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

            {step === 1 && (
              <div className="space-y-4">
                <PatientFileTabs record={selectedRecord} summary={summary} />
                <div className="flex justify-end">
                  <button onClick={() => setStep(2)} className="min-h-[44px] rounded-xl bg-ink px-5 py-2 text-sm font-bold text-white hover:bg-body">
                    التالي: ملاحظات الكشف
                  </button>
                </div>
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
                  التالي: إضافة روشتة وفحص التعارض
                </button>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <PrescriptionForm
                  patientId={selectedRecord.patient.id}
                  shareToken={activeShareToken}
                  onConsentExpired={() => handleConsentExpired(selectedRecord.patient.id)}
                  onSaved={(msg) => setSavedMsg(msg)}
                />

                <div className="space-y-3 rounded-2xl border border-line bg-surface p-5 shadow-xs">
                  <h3 className="text-sm font-bold text-ink">فحص سريع لعدة أدوية معاً (قبل الاعتماد النهائي للزيارة)</h3>
                  <textarea
                    id="proposed-meds"
                    value={proposedMeds}
                    onChange={(e) => setProposedMeds(e.target.value)}
                    rows={2}
                    placeholder="مثال: Augmentin, Ibuprofen, Paracetamol"
                    className="w-full rounded-xl border border-line-strong bg-bg-soft p-3 text-sm"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => runSafetyCheck()} className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-bold text-white hover:bg-body">
                      <ShieldDoneIcon /> فحص القائمة الآن
                    </button>
                    <button onClick={() => { const t = "Augmentin, Ibuprofen, Paracetamol"; setProposedMeds(t); runSafetyCheck(t); }} className="min-h-[42px] rounded-xl border border-line bg-field px-4 py-2 text-xs font-bold text-ink hover:bg-signal-tint">
                      اختبار سريع للتعارض
                    </button>
                  </div>
                  {medCheck && (
                    <div className="space-y-2" aria-live="polite">
                      {medCheck.results.map((r, i) => (
                        <div key={i} className={`rounded-xl border p-3.5 text-sm ${
                          r.status === "contraindicated" ? "border-danger/30 bg-red-50 text-danger" : r.status === "caution" ? "border-orange/30 bg-amber-50 text-orange" : "border-ok/30 bg-emerald-50 text-ok"
                        }`}>
                          <div className="font-bold">{r.badge} {r.drug_name} ({r.drug_class}) — {r.severity ? r.severity.toUpperCase() : r.status}</div>
                          <ul className="mt-1 list-disc pr-5 text-xs">{r.reasons.map((rs, j) => <li key={j}>{rs}</li>)}</ul>
                          {r.management && <div className="mt-1 text-xs font-semibold">التوصية: {r.management}</div>}
                          {r.sources && r.sources.length > 0 && (
                            <div className="mt-1 text-[11px] font-bold opacity-80">المصدر المرجعي: {r.sources.join(" | ")}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  <div>
                    <label htmlFor="approved-meds" className="mb-1 block text-xs font-bold text-ink">الأدوية المعتمدة النهائية</label>
                    <input id="approved-meds" value={approvedMeds} onChange={(e) => setApprovedMeds(e.target.value)} className="min-h-[42px] w-full rounded-xl border border-line-strong bg-bg-soft p-3 text-sm" />
                  </div>
                  <button onClick={() => setStep(4)} className="min-h-[44px] rounded-xl bg-ink px-5 py-2 text-sm font-bold text-white hover:bg-body">
                    التالي: الريكورد الصوتي والحفظ
                  </button>
                </div>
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

      <ConsentRequestModal
        patient={consentTarget}
        onClose={() => setConsentTarget(null)}
        onAlreadyActive={(pid) => {
          setConsentTarget(null);
          refreshPatients();
          startConsultation(pid);
        }}
        onRequested={() => {
          refreshPatients();
        }}
        onSubmitCode={verifyShareCode}
        onOpenScanner={() => {
          setQrError("");
          setScannerOpen(true);
        }}
      />

      <QrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={(decoded) => {
          setScannerOpen(false);
          setQrToken(decoded);
          verifyShareCode(decoded);
        }}
      />
    </MedixNav>
  );
}
