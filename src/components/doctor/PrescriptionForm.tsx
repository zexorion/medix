"use client";

import { useEffect, useState } from "react";
import { DangerIcon, ShieldDoneIcon, TickSquareIcon } from "@/components/icons";
import { SeverityBadge } from "@/components/SeverityBadge";
import type { DrugSafetyItem } from "@/types/medix";

interface DrugOption {
  id: number;
  name: string;
  generic_name: string;
  drug_class: string;
  form: string;
  strength: string;
}

interface PrescriptionFormProps {
  patientId: string;
  shareToken: string | null;
  onConsentExpired: () => void;
  onSaved: (message: string) => void;
}

export function PrescriptionForm({
  patientId,
  shareToken,
  onConsentExpired,
  onSaved,
}: PrescriptionFormProps) {
  const [drugs, setDrugs] = useState<DrugOption[]>([]);
  const [drugQuery, setDrugQuery] = useState("");
  const [selectedDrug, setSelectedDrug] = useState("");
  const [dose, setDose] = useState("400 mg");
  const [frequency, setFrequency] = useState("كل 8 ساعات عند اللزوم");
  const [durationDays, setDurationDays] = useState<number>(7);
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [modalAlerts, setModalAlerts] = useState<DrugSafetyItem[] | null>(null);
  const [overrideReason, setOverrideReason] = useState("");
  const [lastSavedAlerts, setLastSavedAlerts] = useState<DrugSafetyItem[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/drugs")
      .then((r) => (r.ok ? r.json() : { drugs: [] }))
      .then((d) => {
        if (!cancelled) setDrugs(d.drugs || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredDrugs = drugs.filter((d) => {
    if (!drugQuery.trim()) return true;
    const q = drugQuery.toLowerCase();
    return d.name.toLowerCase().includes(q) || d.generic_name.toLowerCase().includes(q);
  });

  async function submitPrescription(confirmOverride: boolean) {
    setFormError("");
    const targetDrug = (selectedDrug || drugQuery).trim();
    if (!targetDrug) {
      setFormError("يرجى اختيار أو كتابة اسم الدواء");
      return;
    }
    if (confirmOverride && !overrideReason.trim()) {
      setFormError("يرجى كتابة سبب الاستمرار رغم التحذير العالي");
      return;
    }

    setSubmitting(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (shareToken) headers["X-Share-Token"] = shareToken;

      const r = await fetch("/api/prescriptions", {
        method: "POST",
        headers,
        body: JSON.stringify({
          patient_id: patientId,
          drug_name: targetDrug,
          dose,
          frequency,
          duration_days: durationDays,
          notes,
          confirm_override: confirmOverride,
          override_reason: confirmOverride ? overrideReason.trim() : undefined,
        }),
      });

      if (r.status === 403) {
        setModalAlerts(null);
        onConsentExpired();
        return;
      }

      const d = await r.json().catch(() => ({}));
      if (r.status === 422 || !r.ok) {
        setFormError(d.error || d.message || "راجع البيانات المدخلة");
        return;
      }

      if (d.requires_confirmation) {
        setModalAlerts(d.alerts || []);
        return;
      }

      setModalAlerts(null);
      setOverrideReason("");
      setLastSavedAlerts(d.alerts || []);
      onSaved("تم تسجيل الروشتة بنجاح — العملية متسجلة في سجل وصول المريض.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-xs">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-bold text-ink">
          <ShieldDoneIcon className="text-signal-strong" /> إضافة روشتة وفحص التعارض المرجعي
        </h3>
        <span className="text-xs text-muted">من جدول التفاعلات المرجعي وسجل الحساسية</span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label htmlFor="rx-drug-search" className="mb-1 block text-xs font-bold text-ink">
            بحث في قائمة الأدوية (تجاري / علمي)
          </label>
          <input
            id="rx-drug-search"
            value={drugQuery}
            onChange={(e) => {
              setDrugQuery(e.target.value);
              setSelectedDrug("");
            }}
            placeholder="مثال: ibuprofen أو بروفيين أو أوتيليفون"
            className="min-h-[44px] w-full rounded-xl border border-line-strong bg-bg-soft px-3 text-sm"
          />
        </div>

        <div>
          <label htmlFor="rx-drug-select" className="mb-1 block text-xs font-bold text-ink">
            أو اختر من القائمة ({filteredDrugs.length} دواء)
          </label>
          <select
            id="rx-drug-select"
            value={selectedDrug}
            onChange={(e) => {
              setSelectedDrug(e.target.value);
              if (e.target.value) setDrugQuery(e.target.value);
            }}
            className="min-h-[44px] w-full rounded-xl border border-line-strong bg-bg-soft px-3 text-sm"
          >
            <option value="">-- اختر دواء --</option>
            {filteredDrugs.map((d) => (
              <option key={d.id} value={d.generic_name || d.name}>
                {d.name} ({d.generic_name}) — {d.strength}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <div>
          <label htmlFor="rx-dose" className="mb-1 block text-xs font-bold text-ink">الجرعة</label>
          <input
            id="rx-dose"
            value={dose}
            onChange={(e) => setDose(e.target.value)}
            className="min-h-[42px] w-full rounded-xl border border-line-strong bg-bg-soft px-3 text-sm"
          />
        </div>
        <div>
          <label htmlFor="rx-freq" className="mb-1 block text-xs font-bold text-ink">التكرار</label>
          <input
            id="rx-freq"
            value={frequency}
            onChange={(e) => setFrequency(e.target.value)}
            className="min-h-[42px] w-full rounded-xl border border-line-strong bg-bg-soft px-3 text-sm"
          />
        </div>
        <div>
          <label htmlFor="rx-days" className="mb-1 block text-xs font-bold text-ink">المدة (بالأيام)</label>
          <input
            id="rx-days"
            type="number"
            min={1}
            value={durationDays}
            onChange={(e) => setDurationDays(Number(e.target.value))}
            className="min-h-[42px] w-full rounded-xl border border-line-strong bg-bg-soft px-3 text-sm"
          />
        </div>
      </div>

      <div>
        <label htmlFor="rx-notes" className="mb-1 block text-xs font-bold text-ink">ملاحظات الروشتة</label>
        <input
          id="rx-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="ملاحظات إضافية للصيدلي أو المريض..."
          className="min-h-[42px] w-full rounded-xl border border-line-strong bg-bg-soft px-3 text-sm"
        />
      </div>

      {formError && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs font-bold text-danger">
          {formError}
        </p>
      )}

      <button
        type="button"
        disabled={submitting}
        onClick={() => submitPrescription(false)}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-bold text-white hover:bg-body disabled:opacity-50"
      >
        <ShieldDoneIcon /> {submitting ? "جاري الفحص والحفظ..." : "فحص التعارض وحفظ الروشتة"}
      </button>

      {lastSavedAlerts && (
        <div className="space-y-2 rounded-xl border border-ok/30 bg-emerald-50 p-4 text-xs">
          <div className="flex items-center gap-2 font-extrabold text-ok">
            <TickSquareIcon className="text-ok" />
            <span>تم حفظ الروشتة — العملية متسجلة في سجل وصول المريض</span>
          </div>
          {lastSavedAlerts.map((a, idx) => (
            <div key={idx} className="rounded-lg bg-surface p-2.5 text-body">
              <div className="flex items-center gap-2 font-bold text-ink">
                <span>{a.drug_name}</span>
                <SeverityBadge level={a.severity || a.status} />
              </div>
              <ul className="mt-1 list-disc pr-4">
                {a.reasons.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* Screen 7: Conflict / Allergy Alert Modal */}
      {modalAlerts && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rx-alert-title"
        >
          <div className="w-full max-w-lg rounded-2xl border-2 border-danger/40 bg-surface p-6 shadow-2xl">
            <div className="flex items-center gap-2 text-danger">
              <DangerIcon className="h-6 w-6 shrink-0" />
              <h4 id="rx-alert-title" className="text-lg font-extrabold">
                تحذير تعارض دوائي / حساسية عالية
              </h4>
            </div>

            <div className="mt-4 max-h-64 space-y-3 overflow-y-auto">
              {modalAlerts.map((a, idx) => (
                <div key={idx} className="rounded-xl border border-danger/30 bg-red-50 p-3.5 text-xs text-danger">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-sm">{a.drug_name} ({a.generic_name || a.drug_class})</strong>
                    <SeverityBadge level={a.severity || a.status} />
                  </div>
                  <ul className="mt-2 list-disc space-y-1 pr-4 font-semibold">
                    {a.reasons.map((r, i) => <li key={i}>{r}</li>)}
                  </ul>
                  {a.management && (
                    <p className="mt-2 font-bold text-ink">التوصية: {a.management}</p>
                  )}
                  {a.sources && a.sources.length > 0 && (
                    <p className="mt-1.5 rounded-lg bg-surface/80 px-2.5 py-1 text-[11px] font-bold text-body">
                      المصدر المرجعي: {a.sources.join(" | ")}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-4">
              <label htmlFor="rx-override-reason" className="mb-1 block text-xs font-bold text-ink">
                سبب الاستمرار (إلزامي فقط إذا اخترت &quot;كمّل مع تسجيل السبب&quot;)
              </label>
              <input
                id="rx-override-reason"
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="مثال: ضرورة سريرية مع متابعة INR خلال 48 ساعة"
                className="min-h-[42px] w-full rounded-xl border border-line-strong bg-bg-soft px-3 text-sm"
              />
            </div>

            {formError && (
              <p role="alert" className="mt-2 text-xs font-bold text-danger">
                {formError}
              </p>
            )}

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setModalAlerts(null);
                  setFormError("");
                }}
                className="min-h-[44px] flex-1 rounded-xl bg-ink px-4 py-2 text-sm font-bold text-white hover:bg-body"
              >
                ارجع وغيّر الدوا
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitPrescription(true)}
                className="min-h-[44px] flex-1 rounded-xl border border-danger bg-red-50 px-4 py-2 text-sm font-bold text-danger hover:bg-red-100 disabled:opacity-50"
              >
                كمّل مع تسجيل السبب
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
