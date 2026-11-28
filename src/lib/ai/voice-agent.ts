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
