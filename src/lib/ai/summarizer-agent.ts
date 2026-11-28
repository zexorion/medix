import { DDI_RULES, identifyDrug } from "./clinical-kb";
import type { LabTest, LabTrend, PatientFullRecord, PreVisitSummary } from "@/types/medix";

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
