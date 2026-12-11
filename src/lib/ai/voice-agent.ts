import { callLlmJson } from "./llm-client";
import type { CarePlanExtraction } from "@/types/medix";

export function extractCarePlan(transcript: string, patientName = ""): CarePlanExtraction {
  const finalTranscript =
    (transcript || "").trim() ||
    "يرجى تقليل الملح في الأكل والمشي الخفيف 20 دقيقة يومياً، والتوجه للطوارئ عند ألم الصدر، والمتابعة بعد أسبوعين مع تحليل وظائف الكلى.";

  const dietKw = ["ملح", "أكل", "طعام", "اكل", "سوائل", "مياه", "ماء", "دهون", "مقليات", "سكر", "سبانخ", "بوتاسيوم", "موز", "داش", "diet", "salt", "fluid"];
  const exerKw = ["مشي", "رياضة", "تمرين", "تمارين", "مجهود", "حركة", "وزن", "أوزان", "سلم", "exercise", "walk"];
  const warnKw = ["طوارئ", "خطر", "تحذير", "نزيف", "تورم", "ضيق", "نهجان", "دوخة", "إغماء", "صدر", "فوراً", "فورا", "ممنوع", "emergency", "warning"];
  const fupKw = ["متابعة", "مراجعة", "تحليل", "تحاليل", "اسبوع", "أسبوع", "شهر", "رسم قلب", "إيكو", "هولتر", "follow", "inr", "creatinine"];

  const sentences = finalTranscript
    .replace(/[،؛\n!]/g, ".")
    .split(".")
    .map((s) => s.trim())
    .filter(Boolean);

  const diet: string[] = [];
  const exer: string[] = [];
  const warn: string[] = [];
  const fup: string[] = [];

  for (const sent of sentences) {
    const low = sent.toLowerCase();
    let matched = false;
    if (dietKw.some((k) => low.includes(k))) { diet.push(sent); matched = true; }
    if (exerKw.some((k) => low.includes(k))) { exer.push(sent); matched = true; }
    if (warnKw.some((k) => low.includes(k))) { warn.push(sent); matched = true; }
    if (fupKw.some((k) => low.includes(k))) { fup.push(sent); matched = true; }
    if (!matched) fup.push(sent);
  }

  const dietStr = diet.join("؛ ") || "تقليل الملح والدهون المشبعة والالتزام بشرب السوائل بالكمية المحددة.";
  const exerStr = exer.join("؛ ") || "مشي خفيف منتظم 15-20 دقيقة يومياً وتجنب المجهود العنيف.";
  const warnStr = warn.join("؛ ") || "التوجه للطوارئ فوراً عند ألم الصدر، ضيق التنفس، أو تورم الساقين المفاجئ.";
  const fupStr = fup.join("؛ ") || "مراجعة العيادة بعد أسبوعين مع التحاليل المطلوبة.";

  const prefix = patientName ? `ملخص الزيارة للمريض ${patientName}: ` : "ملخص الزيارة: ";

  return {
    engine: "builtin-hybrid-cardio-ai",
    raw_transcript: finalTranscript,
    diet_instructions: dietStr,
    exercise_instructions: exerStr,
    lifestyle_warnings: warnStr,
    follow_up_plan: fupStr,
    ai_patient_summary: `${prefix}1) الأكل والسوائل: ${dietStr}. 2) الحركة: ${exerStr}. 3) علامات الطوارئ: ${warnStr}. 4) المتابعة: ${fupStr}.`,
  };
}

export async function extractCarePlanWithLlm(
  transcript: string,
  patientName = ""
): Promise<CarePlanExtraction> {
  const fallback = extractCarePlan(transcript, patientName);
  const llm = await callLlmJson<{
    diet_instructions?: string;
    exercise_instructions?: string;
    lifestyle_warnings?: string;
    follow_up_plan?: string;
    ai_patient_summary?: string;
  }>(
    `You organize a doctor's Arabic post-visit dictation into a clear structured care plan. Return JSON only with keys: diet_instructions, exercise_instructions, lifestyle_warnings, follow_up_plan, ai_patient_summary. Do not invent new medications or diagnoses.`,
    { patient_name: patientName, transcript: fallback.raw_transcript },
    { temperature: 0.1, maxTokens: 500 }
  );

  if (!llm?.data) return fallback;
  return {
    engine: `llm (${llm.model})`,
    raw_transcript: fallback.raw_transcript,
    diet_instructions: String(llm.data.diet_instructions || fallback.diet_instructions),
    exercise_instructions: String(llm.data.exercise_instructions || fallback.exercise_instructions),
    lifestyle_warnings: String(llm.data.lifestyle_warnings || fallback.lifestyle_warnings),
    follow_up_plan: String(llm.data.follow_up_plan || fallback.follow_up_plan),
    ai_patient_summary: String(llm.data.ai_patient_summary || fallback.ai_patient_summary),
  };
}
