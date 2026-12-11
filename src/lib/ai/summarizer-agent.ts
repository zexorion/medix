import { DDI_RULES, identifyDrug } from "./clinical-kb";
import { callLlmJson } from "./llm-client";
import { sha256 } from "@/lib/db";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { LabTest, LabTrend, PatientFullRecord, PreVisitSummary } from "@/types/medix";

const PROMPT_VERSION = "v1";
const EXPLANATION_SUFFIX = "الكلام ده شرح لملفك، والقرار للدكتور";

const SUMMARY_SYSTEM_PROMPT = `You are a clinical summarizer inside an EMR. You do not diagnose and you do not give medical advice. You only restate facts that appear in the provided JSON.
Rules:
- Use ONLY the facts in the input. Never add a disease, drug, dose, or number that is not in the input.
- summary_lines: exactly 5 short lines, Arabic, each under 18 words, ordered:
  (1) age/sex + main chronic conditions
  (2) current medications count + names
  (3) notable abnormal labs with values
  (4) last visit reason and date
  (5) what a doctor should notice first (only from the data given).
- patient_explanation: Arabic, simple everyday words, max 120 words. No advice to stop or change any medicine. Must end with this exact sentence: ${EXPLANATION_SUFFIX}
- If the data is thin, say so in the relevant line instead of filling the gap.
- Return JSON only: {"summary_lines":[...5...],"patient_explanation":"..."}`;

function analyzeLabTrends(labs: LabTest[]): { trends: LabTrend[]; redFlags: string[] } {
  const byTest = new Map<string, LabTest[]>();
  for (const lab of labs) {
    const arr = byTest.get(lab.test_name) || [];
    arr.push(lab);
    byTest.set(lab.test_name, arr);
  }

  const trends: LabTrend[] = [];
  const redFlags: string[] = [];

  for (const [testName, items] of byTest.entries()) {
    const ordered = [...items].sort((a, b) =>
      a.test_date === b.test_date ? a.id - b.id : a.test_date.localeCompare(b.test_date)
    );
    const oldest = ordered[0];
    const latest = ordered[ordered.length - 1];
    const oldVal = Number(oldest.value);
    const newVal = Number(latest.value);

    let direction: LabTrend["direction"] = "single";
    let summary = `قراءة واحدة (${newVal} ${latest.unit})`;
    if (ordered.length > 1) {
      if (newVal > oldVal) {
        direction = "up";
        summary = `ارتفع من ${oldVal} إلى ${newVal} ${latest.unit}`;
      } else if (newVal < oldVal) {
        direction = "down";
        summary = `انخفض من ${oldVal} إلى ${newVal} ${latest.unit}`;
      } else {
        direction = "stable";
        summary = `مستقر عند ${newVal} ${latest.unit}`;
      }
    }

    if (latest.status === "critical") {
      redFlags.push(`تحليل حرج: ${testName} = ${newVal} ${latest.unit} (الطبيعي: ${latest.normal_range})`);
    } else if (latest.status === "high" || latest.status === "low") {
      redFlags.push(`تحليل غير طبيعي (${latest.status}): ${testName} = ${newVal} ${latest.unit}`);
    }

    trends.push({
      test_name: testName,
      oldest_value: oldVal,
      oldest_date: oldest.test_date,
      latest_value: newVal,
      latest_date: latest.test_date,
      unit: latest.unit,
      normal_range: latest.normal_range,
      status: latest.status,
      direction,
      summary,
    });
  }

  return { trends, redFlags };
}

export function generatePreVisitSummary(record: PatientFullRecord): PreVisitSummary {
  const { patient, current_medications, past_medications, allergies, lab_tests, hospitalizations, total_iv_fluids_ml } =
    record;

  const redFlags: string[] = [];
  for (const al of allergies) {
    redFlags.push(
      `حساسية دوائية مسجلة: ${al.name} (${al.drug_class}) — الشدة: ${al.reaction_severity || "غير محددة"}`
    );
  }

  const { trends, redFlags: labFlags } = analyzeLabTrends(lab_tests);
  redFlags.push(...labFlags);

  const fluidOverloadAlert = total_iv_fluids_ml > 2000;
  if (fluidOverloadAlert) {
    redFlags.push(
      `تنبيه احتباس سوائل (Fluid Overload Alert): إجمالي المحاليل الوريدية ${total_iv_fluids_ml} ml (تجاوز 2000 ml).`
    );
  }

  const resolved = current_medications.map((m) => identifyDrug(m.name, m.drug_class));
  const existingInteractions: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < resolved.length; i++) {
    for (let j = i + 1; j < resolved.length; j++) {
      const [nameA, classA] = resolved[i];
      const [nameB, classB] = resolved[j];
      for (const rule of DDI_RULES) {
        if ((classA === rule.a && classB === rule.b) || (classA === rule.b && classB === rule.a)) {
          const key = `${[nameA, nameB].sort().join("|")}|${rule.reason}`;
          if (!seen.has(key)) {
            seen.add(key);
            const msg = `${nameA} + ${nameB}: ${rule.reason}`;
            existingInteractions.push(msg);
            redFlags.push(`تداخل دوائي قائم: ${msg}`);
          }
        }
      }
    }
  }

  const focusPoints: string[] = [];
  if (allergies.length) focusPoints.push("تجنب وصف أي دواء ينتمي أو يتقاطع مع الحساسيات المسجلة.");
  if (fluidOverloadAlert) focusPoints.push("مراجعة علامات الاحتقان الرئوي وتورم الساقين وضبط جرعة مدرات البول.");
  if (trends.some((t) => t.status === "critical"))
    focusPoints.push("مناقشة القيم الحرجة في التحاليل الأخيرة وتعديل الخطة الدوائية فوراً.");
  if (!focusPoints.length) focusPoints.push("مراجعة الالتزام بالعلاج الحالي وتقييم الأعراض السريرية.");

  return {
    engine: process.env.GEMINI_API_KEY
      ? "builtin-hybrid-cardio-ai+gemini"
      : process.env.OPENAI_API_KEY
      ? "builtin-hybrid-cardio-ai+openai"
      : "builtin-hybrid-cardio-ai",
    executive_summary: `المريض ${patient.full_name} (${patient.age} سنة، ${patient.blood_type}) — التشخيص الأساسي: ${patient.primary_diagnosis}. يتناول حالياً ${current_medications.length} أدوية، ولديه ${allergies.length} حساسية دوائية، و${hospitalizations.length} دخولات مستشفى بإجمالي محاليل ${total_iv_fluids_ml} ml.`,
    red_flags: redFlags,
    clinical_focus_points: focusPoints,
    lab_trends: trends,
    iv_summary: {
      hospitalizations_count: hospitalizations.length,
      total_iv_fluids_ml,
      fluid_overload_alert: fluidOverloadAlert,
    },
    medications_overview: {
      current_count: current_medications.length,
      past_count: past_medications.length,
      allergies_count: allergies.length,
      prescription_images: record.medications
        .filter((m) => m.prescription_image_url)
        .map((m) => ({ name: m.name, path: m.prescription_image_url })),
    },
    existing_interactions: existingInteractions,
  };
}

function buildFallbackFiveLines(record: PatientFullRecord, base: PreVisitSummary): {
  summary_lines: string[];
  patient_explanation: string;
} {
  const { patient, current_medications, allergies, lab_tests, visits } = record;
  const abnormalLabs = lab_tests.filter((l) => l.status !== "normal").slice(0, 3);
  const lastVisit = visits[0];

  const line1 = `${patient.age} سنة (${patient.gender}) — ${patient.chronic_conditions || patient.primary_diagnosis || "لا توجد أمراض مزمنة مسجلة"}.`;
  const line2 = current_medications.length
    ? `الأدوية الحالية (${current_medications.length}): ${current_medications.slice(0, 4).map((m) => m.name).join("، ")}.`
    : "لا توجد أدوية حالية مسجلة في الملف.";
  const line3 = abnormalLabs.length
    ? `تحاليل غير طبيعية: ${abnormalLabs.map((l) => `${l.test_name} ${l.value} ${l.unit}`).join("، ")}.`
    : "لا توجد تحاليل غير طبيعية أو بيانات التحاليل محدودة.";
  const line4 = lastVisit
    ? `آخر زيارة (${lastVisit.visit_date}): ${lastVisit.chief_complaint || lastVisit.doctor_notes || "متابعة دورية"}.`
    : "بيانات محدودة: لا توجد زيارات سابقة مسجلة.";
  const line5 = allergies.length
    ? `تنبيه أولي: حساسية مسجلة ضد ${allergies.map((a) => a.name).join("، ")}.`
    : base.red_flags[0] || "مراجعة الأدوية الحالية قبل كتابة أي علاج جديد.";

  const patient_explanation =
    `ملخص جاهز من بيانات الملف: لديك ${current_medications.length} أدوية حالية و${allergies.length} حساسيات مسجلة` +
    (abnormalLabs.length ? `، مع ملاحظة نتائج ${abnormalLabs.map((l) => l.test_name).join(" و")}` : "") +
    `. ${EXPLANATION_SUFFIX}`;

  return {
    summary_lines: [line1, line2, line3, line4, line5],
    patient_explanation,
  };
}

export async function generateAiSummaryWithCache(
  record: PatientFullRecord,
  opts: { force?: boolean } = {}
): Promise<PreVisitSummary> {
  const base = generatePreVisitSummary(record);

  const compactInput = {
    patient: {
      age: record.patient.age,
      sex: record.patient.gender,
      blood_type: record.patient.blood_type,
      primary_diagnosis: record.patient.primary_diagnosis,
    },
    conditions: record.patient.chronic_conditions || record.patient.primary_diagnosis,
    allergies: record.allergies.map((a) => ({ name: a.name, severity: a.reaction_severity })),
    current_medications: record.current_medications.slice(0, 10).map((m) => ({
      name: m.name,
      dose: m.dosage,
      frequency: m.frequency,
    })),
    last_labs: record.lab_tests.slice(0, 8).map((l) => ({
      test: l.test_name,
      value: l.value,
      unit: l.unit,
      flag: l.status,
      date: l.test_date,
    })),
    last_visits: record.visits.slice(0, 3).map((v) => ({
      date: v.visit_date,
      specialty: v.doctor_specialty,
      complaint: v.chief_complaint || v.patient_needs || v.doctor_notes,
    })),
  };

  const recordHash = sha256(`${JSON.stringify(compactInput)}:${PROMPT_VERSION}`);
  const admin = createSupabaseAdminClient();

  if (!opts.force) {
    const { data: cached } = await admin
      .from("ai_summaries")
      .select("model, summary_lines, patient_explanation")
      .eq("patient_id", record.patient.id)
      .eq("record_hash", recordHash)
      .maybeSingle();

    if (cached && Array.isArray(cached.summary_lines) && cached.summary_lines.length === 5) {
      return {
        ...base,
        engine: `llm-cached (${cached.model})`,
        model: cached.model,
        cached: true,
        summary_lines: cached.summary_lines as string[],
        patient_explanation: cached.patient_explanation,
      };
    }
  }

  const llmRes = await callLlmJson<{
    summary_lines?: unknown;
    patient_explanation?: unknown;
  }>(SUMMARY_SYSTEM_PROMPT, compactInput, { temperature: 0.1, maxTokens: 1200 });

  if (
    llmRes &&
    Array.isArray(llmRes.data?.summary_lines) &&
    llmRes.data.summary_lines.length >= 3 &&
    typeof llmRes.data?.patient_explanation === "string" &&
    llmRes.data.patient_explanation.trim().length > 0
  ) {
    const rawLines = llmRes.data.summary_lines.map((s) => String(s).trim()).filter(Boolean);
    while (rawLines.length < 5) rawLines.push("لا توجد بيانات إضافية مسجلة.");
    const summaryLines = rawLines.slice(0, 5);
    let explanation = llmRes.data.patient_explanation.trim();
    if (!explanation.includes(EXPLANATION_SUFFIX)) {
      explanation = `${explanation} ${EXPLANATION_SUFFIX}`;
    }

    await admin.from("ai_summaries").upsert(
      {
        patient_id: record.patient.id,
        record_hash: recordHash,
        model: llmRes.model,
        prompt_version: PROMPT_VERSION,
        summary_lines: summaryLines,
        patient_explanation: explanation,
      },
      { onConflict: "patient_id,record_hash" }
    );

    return {
      ...base,
      engine: `llm (${llmRes.model})`,
      model: llmRes.model,
      cached: false,
      summary_lines: summaryLines,
      patient_explanation: explanation,
    };
  }

  const fallback = buildFallbackFiveLines(record, base);
  return {
    ...base,
    engine: "fallback-template",
    model: "fallback-template",
    cached: false,
    summary_lines: fallback.summary_lines,
    patient_explanation: fallback.patient_explanation,
  };
}
