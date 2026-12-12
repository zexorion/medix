"use client";

import { useEffect, useState } from "react";
import { CameraIcon } from "@/components/icons";

interface ConsentRequestModalProps {
  patient: {
    id: string;
    full_name: string;
    file_no?: string | null;
    consent_status?: "none" | "pending" | "active";
  } | null;
  onClose: () => void;
  onAlreadyActive: (patientId: string) => void;
  onRequested: (patientId: string) => void;
  onSubmitCode?: (code: string) => Promise<string | null>;
  onOpenScanner?: () => void;
}

export function ConsentRequestModal({
  patient,
  onClose,
  onAlreadyActive,
  onRequested,
  onSubmitCode,
  onOpenScanner,
}: ConsentRequestModalProps) {
  const [purpose, setPurpose] = useState("مراجعة التاريخ الطبي وكتابة روشتة");
  const [ttlMinutes, setTtlMinutes] = useState<5 | 15 | 60>(15);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [waitingExpiresAt, setWaitingExpiresAt] = useState<string | null>(null);
  const [waitSeconds, setWaitSeconds] = useState<number>(0);
  const [inlineCode, setInlineCode] = useState("");
  const [inlineCodeError, setInlineCodeError] = useState("");
  const [verifyingCode, setVerifyingCode] = useState(false);

  // Reset all modal state whenever the target patient changes or modal closes
  useEffect(() => {
    setPurpose("مراجعة التاريخ الطبي وكتابة روشتة");
    setTtlMinutes(15);
    setSubmitting(false);
    setError("");
    setWaitingExpiresAt(null);
    setWaitSeconds(0);
    setInlineCode("");
    setInlineCodeError("");
    setVerifyingCode(false);
  }, [patient?.id]);

  // Countdown timer while waiting for patient approval
  useEffect(() => {
    if (!waitingExpiresAt) return;
    const tick = () => {
      const diff = Math.max(0, Math.floor((new Date(waitingExpiresAt).getTime() - Date.now()) / 1000));
      setWaitSeconds(diff);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [waitingExpiresAt]);

  // Poll patient consent status while waiting so doctor is linked automatically upon approval
  useEffect(() => {
    if (!patient || (!waitingExpiresAt && patient.consent_status !== "pending")) return;
    let cancelled = false;
    const checkStatus = async () => {
      try {
        const resp = await fetch("/api/patients");
        if (!resp.ok || cancelled) return;
        const data = await resp.json();
        const found = (data.patients || []).find((p: { id: string; consent_status?: string }) => p.id === patient.id);
        if (!cancelled && found?.consent_status === "active") {
          onAlreadyActive(patient.id);
        }
      } catch {
        // Ignore transient polling errors
      }
    };
    const id = setInterval(checkStatus, 3000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [patient, waitingExpiresAt, onAlreadyActive]);

  if (!patient) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!patient) return;
    setSubmitting(true);
    setError("");
    try {
      const r = await fetch("/api/consent/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patient_id: patient.id,
          purpose,
          ttl_minutes: ttlMinutes,
        }),
      });
      const d = await r.json().catch(() => ({}));

      if (r.status === 409) {
        onAlreadyActive(patient.id);
        return;
      }
      if (!r.ok) {
        setError(d.message || d.error || "تعذر إرسال طلب الموافقة");
        return;
      }

      setWaitingExpiresAt(d.expires_at);
      onRequested(patient.id);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleInlineCodeSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onSubmitCode) return;
    const trimmed = inlineCode.trim();
    if (!trimmed) {
      setInlineCodeError("يرجى إدخال كود المشاركة (6 أرقام)");
      return;
    }
    setVerifyingCode(true);
    setInlineCodeError("");
    try {
      const errMsg = await onSubmitCode(trimmed);
      if (errMsg) {
        setInlineCodeError(errMsg);
      } else {
        onClose();
      }
    } finally {
      setVerifyingCode(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-xl">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 id="consent-modal-title" className="text-lg font-extrabold text-ink">
              طلب موافقة المريض
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              {patient.full_name} {patient.file_no ? `— ملف ${patient.file_no}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="rounded-lg px-2 py-1 text-sm font-bold text-muted hover:bg-field"
          >
            ✕
          </button>
        </div>

        {waitingExpiresAt ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-orange/30 bg-amber-50 p-4 text-center">
              <p className="text-sm font-bold text-orange">تم إرسال الطلب — في انتظار موافقة المريض</p>
              <p className="mt-1 text-xs text-body">
                بمجرد موافقة المريض من تطبيقه هيفتح الملف تلقائياً، أو أدخل كود 6 أرقام / امسح QR هنا.
              </p>
              <div dir="ltr" className="mt-3 font-mono text-2xl font-extrabold text-ink">
                {String(Math.floor(waitSeconds / 60)).padStart(2, "0")}:
                {String(waitSeconds % 60).padStart(2, "0")}
              </div>
            </div>

            {onSubmitCode && (
              <form onSubmit={handleInlineCodeSubmit} className="space-y-2">
                <div className="flex gap-2">
                  <input
                    value={inlineCode}
                    onChange={(e) => setInlineCode(e.target.value)}
                    placeholder="كود 6 أرقام أو medix://share/..."
                    className="min-h-[42px] flex-1 rounded-xl border border-line-strong bg-bg-soft px-3 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={verifyingCode}
                    className="min-h-[42px] rounded-xl bg-ink px-4 text-xs font-bold text-white hover:bg-body disabled:opacity-50"
                  >
                    {verifyingCode ? "جاري..." : "تفعيل"}
                  </button>
                </div>
                {inlineCodeError && (
                  <p role="alert" className="text-xs font-bold text-danger">
                    {inlineCodeError}
                  </p>
                )}
              </form>
            )}

            <div className="flex gap-2">
              {onOpenScanner && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenScanner();
                  }}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-ink bg-surface px-3 py-2 text-xs font-bold text-ink hover:bg-field"
                >
                  <CameraIcon className="h-4 w-4" /> مسح QR بالكاميرا
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] flex-1 rounded-xl bg-ink py-2.5 text-xs font-bold text-white hover:bg-body"
              >
                متابعة القائمة
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {patient.consent_status === "pending" && (
              <div className="rounded-xl border border-orange/30 bg-amber-50 p-3 text-xs font-bold text-orange">
                يوجد طلب موافقة معلق لهذا المريض بالفعل. يمكنك انتظار موافقته أو إرسال طلب جديد.
              </div>
            )}

            <div>
              <label htmlFor="consent-purpose" className="mb-1 block text-xs font-bold text-ink">
                سبب الطلب
              </label>
              <select
                id="consent-purpose"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-line-strong bg-bg-soft px-3 text-sm"
              >
                <option value="مراجعة التاريخ الطبي وكتابة روشتة">مراجعة التاريخ الطبي وكتابة روشتة</option>
                <option value="مراجعة تاريخ مرضي">مراجعة تاريخ مرضي فقط</option>
                <option value="كتابة روشتة وفحص تعارض الأدوية">كتابة روشتة وفحص تعارض الأدوية</option>
              </select>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-bold text-ink">مدة المشاركة المقترحة</span>
              <div className="grid grid-cols-3 gap-2">
                {([5, 15, 60] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTtlMinutes(m)}
                    className={`min-h-[42px] rounded-xl border text-xs font-bold transition-colors ${
                      ttlMinutes === m
                        ? "border-ink bg-ink text-white"
                        : "border-line bg-bg-soft text-ink hover:bg-field"
                    }`}
                  >
                    {m} دقيقة
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-xl bg-red-50 p-2.5 text-xs font-bold text-danger">
                {error}
              </p>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] flex-1 rounded-xl bg-ink px-4 py-2 text-sm font-bold text-white hover:bg-body disabled:opacity-50"
              >
                {submitting ? "جاري الإرسال..." : "إرسال طلب الموافقة"}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-line px-4 py-2 text-sm font-bold text-body hover:bg-field"
              >
                إلغاء
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
