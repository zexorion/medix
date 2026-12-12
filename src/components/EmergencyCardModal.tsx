"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Medication, UserProfile } from "@/types/medix";
import { CloseIcon } from "@/components/icons";

interface EmergencyCardModalProps {
  open: boolean;
  onClose: () => void;
  patient: UserProfile;
  allergies: Medication[];
  currentMedications: Medication[];
  qrDataUrl?: string;
}

export function EmergencyCardModal({
  open,
  onClose,
  patient,
  allergies,
  currentMedications,
  qrDataUrl,
}: EmergencyCardModalProps) {
  const [generatedQr, setGeneratedQr] = useState<string>("");

  useEffect(() => {
    if (!open) return;
    if (qrDataUrl) {
      setGeneratedQr(qrDataUrl);
      return;
    }
    let cancelled = false;
    const payload = JSON.stringify({
      medix_emergency: true,
      file_no: patient.file_no || patient.id,
      name: patient.full_name,
      blood_type: patient.blood_type,
      allergies: allergies.map((a) => a.name),
    });
    QRCode.toDataURL(payload, { width: 160, margin: 1 })
      .then((url) => {
        if (!cancelled) setGeneratedQr(url);
      })
      .catch(() => {
        if (!cancelled) setGeneratedQr("");
      });
    return () => {
      cancelled = true;
    };
  }, [open, qrDataUrl, patient.file_no, patient.id, patient.full_name, patient.blood_type, allergies]);

  if (!open) return null;

  return (
    <div
      className="emergency-print-overlay fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/60 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="emergency-card-title"
      onClick={onClose}
    >
      <div
        id="emergency-card-print-area"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl border border-line bg-surface p-6 text-right shadow-2xl"
      >
        {/* Header (Print controls hidden on paper) */}
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-line pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-extrabold text-danger">
              بطاقة الطوارئ الطبية — Medix
            </span>
            <h2 id="emergency-card-title" className="mt-2 text-xl font-extrabold text-ink">
              {patient.full_name}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
              {patient.file_no && (
                <span dir="ltr" className="font-mono font-bold text-ink">
                  {patient.file_no}
                </span>
              )}
              <span>· {patient.age} سنة</span>
              <span>· {patient.gender}</span>
              {patient.phone && (
                <span dir="ltr" className="font-[family-name:var(--font-figtree)]">
                  · {patient.phone}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="rounded-xl border border-danger/30 bg-red-50 px-3.5 py-2 text-center">
              <div className="text-[10px] font-bold text-muted">فصيلة الدم</div>
              <div dir="ltr" className="font-[family-name:var(--font-figtree)] text-lg font-extrabold text-danger">
                {patient.blood_type || "—"}
              </div>
            </div>
          </div>
        </div>

        {/* Diagnosis & QR */}
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <div className="space-y-3">
            <div className="rounded-xl border border-line bg-bg-soft p-3">
              <div className="text-[11px] font-bold text-muted">التشخيص الأساسي والحالات المزمنة</div>
              <p className="mt-1 text-xs font-bold text-ink">
                {patient.primary_diagnosis || "غير محدد"}
              </p>
              {patient.chronic_conditions && (
                <p className="mt-1 text-xs text-body">{patient.chronic_conditions}</p>
              )}
            </div>

            {/* Allergies Highlighted in Danger */}
            <div className="rounded-xl border border-danger/40 bg-red-50 p-3">
              <div className="text-[11px] font-extrabold text-danger">الحساسيات الدوائية (تنبيه طوارئ)</div>
              {allergies.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {allergies.map((a) => (
                    <span
                      key={a.id}
                      className="inline-flex items-center rounded-lg border border-danger/30 bg-surface px-2.5 py-1 text-xs font-extrabold text-danger"
                    >
                      {a.name}
                      {a.reaction_severity ? ` (${a.reaction_severity})` : ""}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-xs font-semibold text-body">
                  {patient.allergies_summary || "لا توجد حساسيات دوائية مسجلة"}
                </p>
              )}
            </div>
          </div>

          {generatedQr && (
            <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-bg-soft p-3 text-center">
              <img
                src={generatedQr}
                alt="رمز QR لبطاقة الطوارئ"
                className="h-28 w-28 rounded-lg border border-line bg-white p-1"
              />
              <span className="mt-1.5 text-[10px] font-bold text-muted">QR الطوارئ</span>
            </div>
          )}
        </div>

        {/* Current Medications */}
        <div className="mt-4 rounded-xl border border-line bg-bg-soft p-3.5">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-extrabold text-ink">الأدوية الحالية ({currentMedications.length})</span>
            <span className="text-[11px] text-muted">ملخص سريري للطوارئ</span>
          </div>
          {currentMedications.length === 0 ? (
            <p className="text-xs text-muted">لا توجد أدوية حالية مسجلة.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {currentMedications.map((m) => (
                <div
                  key={m.id}
                  className="rounded-lg border border-line/70 bg-surface px-3 py-2 text-xs"
                >
                  <div className="font-bold text-ink">{m.name}</div>
                  <div className="mt-0.5 text-[11px] text-muted">
                    {m.dosage} {m.frequency ? `· ${m.frequency}` : ""}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Actions (hidden when printing) */}
        <div className="no-print mt-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-line pt-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-line bg-field px-4 py-2 text-xs font-bold text-ink hover:bg-field-2"
          >
            <CloseIcon /> إغلاق
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-bold text-white hover:opacity-90"
          >
            طباعة / حفظ PDF
          </button>
        </div>
      </div>
    </div>
  );
}
