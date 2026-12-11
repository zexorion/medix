"use client";

import { useState } from "react";
import { DangerIcon } from "@/components/icons";
import type { PatientFullRecord, PreVisitSummary } from "@/types/medix";

type RecordTab = "summary" | "meds" | "labs" | "timeline";

export function PatientFileTabs({
  record,
  summary,
}: {
  record: PatientFullRecord;
  summary: PreVisitSummary | null;
}) {
  const [tab, setTab] = useState<RecordTab>("summary");

  const tabs: { id: RecordTab; label: string; count?: number }[] = [
    { id: "summary", label: "الملخص (5 سطور)" },
    { id: "meds", label: "الأدوية الحالية", count: record.current_medications.length },
    { id: "labs", label: "آخر التحاليل", count: record.lab_tests.length },
    { id: "timeline", label: "التايم لاين والزيارات", count: record.visits.length + record.hospitalizations.length },
  ];

  return (
    <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap gap-2 border-b border-line pb-3" role="tablist" aria-label="تبويبات ملف المريض">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
              tab === t.id
                ? "bg-signal-tint text-signal-ink ring-1 ring-signal-strong/40"
                : "bg-bg-soft text-body hover:bg-field"
            }`}
          >
            <span>{t.label}</span>
            {typeof t.count === "number" && (
              <span className="rounded-full bg-surface px-1.5 py-0.5 text-[10px] font-extrabold text-ink">
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === "summary" && (
        <div className="space-y-4">
          {!summary ? (
            <p className="text-sm text-muted">جاري تحميل الملخص أو غير متاح حالياً.</p>
          ) : (
            <>
              <div className="rounded-xl bg-signal-tint/60 p-3.5 text-sm font-semibold text-ink">
                {summary.executive_summary}
              </div>

              {summary.summary_lines && summary.summary_lines.length > 0 && (
                <div className="rounded-xl border border-line bg-bg-soft p-4">
                  <div className="mb-2 flex items-center justify-between text-xs font-bold text-ink">
                    <span>ملخص الـ 5 سطور السريري</span>
                    <span className="rounded-full bg-surface px-2 py-0.5 font-mono text-[11px] text-muted">
                      {summary.cached
                        ? "cached"
                        : summary.engine === "fallback"
                        ? "ملخص جاهز من بيانات الملف"
                        : summary.model || summary.engine}
                    </span>
                  </div>
                  <ol className="list-decimal space-y-1.5 pr-5 text-xs font-medium leading-relaxed text-body">
                    {summary.summary_lines.map((line, idx) => (
                      <li key={idx}>{line}</li>
                    ))}
                  </ol>
                </div>
              )}

              {summary.iv_summary?.fluid_overload_alert && (
                <div role="alert" className="flex items-center gap-2 rounded-xl border border-danger/30 bg-red-50 p-3.5 text-sm font-bold text-danger">
                  <DangerIcon className="shrink-0 text-danger" />
                  Fluid Overload Alert: إجمالي المحاليل الوريدية {summary.iv_summary.total_iv_fluids_ml} ml (تجاوز 2000 ml).
                </div>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <h4 className="mb-2 text-xs font-extrabold text-danger">التنبيهات الحمراء (Red Flags)</h4>
                  {summary.red_flags.length === 0 ? (
                    <p className="text-xs text-muted">لا توجد تنبيهات حرجة مسجلة.</p>
                  ) : (
                    <div className="space-y-2">
                      {summary.red_flags.map((f, i) => (
                        <div key={i} className="flex items-start gap-2 rounded-xl bg-red-50 p-2.5 text-xs font-semibold text-danger">
                          <DangerIcon className="mt-0.5 shrink-0" />
                          <span>{f}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <h4 className="mb-2 text-xs font-extrabold text-ink">نقاط التركيز المقترحة</h4>
                  <ul className="list-disc space-y-1.5 pr-5 text-xs text-body">
                    {summary.clinical_focus_points.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === "meds" && (
        <div className="overflow-x-auto">
          {record.current_medications.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted">لا توجد أدوية حالية مسجلة.</p>
          ) : (
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th className="py-2 pr-2 font-bold">الدواء</th>
                  <th className="py-2 font-bold">الفئة</th>
                  <th className="py-2 font-bold">الجرعة</th>
                  <th className="py-2 font-bold">التكرار</th>
                  <th className="py-2 font-bold">تاريخ البدء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {record.current_medications.map((m) => (
                  <tr key={m.id} className="hover:bg-bg-soft">
                    <td className="py-2.5 pr-2 font-bold text-ink">{m.name}</td>
                    <td className="py-2.5 text-muted">{m.drug_class || "—"}</td>
                    <td className="py-2.5 text-body">{m.dosage || "—"}</td>
                    <td className="py-2.5 text-body">{m.frequency || "—"}</td>
                    <td className="py-2.5 font-mono text-muted">{m.start_date || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === "labs" && (
        <div className="overflow-x-auto">
          {record.lab_tests.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted">لا توجد تحاليل مسجلة.</p>
          ) : (
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th className="py-2 pr-2 font-bold">التحليل</th>
                  <th className="py-2 font-bold">النتيجة</th>
                  <th className="py-2 font-bold">المعدل الطبيعي</th>
                  <th className="py-2 font-bold">الحالة</th>
                  <th className="py-2 font-bold">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {record.lab_tests.slice(0, 8).map((l) => (
                  <tr key={l.id} className="hover:bg-bg-soft">
                    <td className="py-2.5 pr-2 font-bold text-ink">{l.test_name}</td>
                    <td className="py-2.5 font-mono font-bold text-ink">
                      {l.value} {l.unit}
                    </td>
                    <td className="py-2.5 font-mono text-muted">{l.normal_range || "—"}</td>
                    <td className="py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          l.status === "critical" || l.status === "high"
                            ? "bg-red-100 text-danger"
                            : l.status === "low"
                            ? "bg-amber-100 text-orange"
                            : "bg-emerald-100 text-ok"
                        }`}
                      >
                        {l.status}
                      </span>
                    </td>
                    <td className="py-2.5 font-mono text-muted">{l.test_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === "timeline" && (
        <div className="space-y-3">
          {record.visits.length === 0 && record.hospitalizations.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted">لا توجد زيارات سابقة مسجلة.</p>
          ) : (
            <>
              {record.visits.map((v) => (
                <div key={`v-${v.id}`} className="rounded-xl border border-line bg-bg-soft p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-ink">
                      {v.doctor_name} ({v.doctor_specialty})
                    </strong>
                    <span className="font-mono text-muted">{v.visit_date}</span>
                  </div>
                  {v.chief_complaint && <p className="mt-1 font-semibold text-body">الشكوى: {v.chief_complaint}</p>}
                  {v.doctor_notes && <p className="mt-1 text-body">{v.doctor_notes}</p>}
                  {v.approved_medications && v.approved_medications.length > 0 && (
                    <p className="mt-1.5 text-[11px] font-bold text-signal-ink">
                      الأدوية: {v.approved_medications.join("، ")}
                    </p>
                  )}
                </div>
              ))}
              {record.hospitalizations.map((h) => (
                <div key={`h-${h.id}`} className="rounded-xl border border-orange/30 bg-amber-50/60 p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-ink">
                      حجز مستشفى: {h.hospital_name} ({h.department})
                    </strong>
                    <span className="font-mono text-muted">
                      {h.admission_date} → {h.discharge_date}
                    </span>
                  </div>
                  <p className="mt-1 text-body">{h.crisis_reason || h.summary}</p>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
