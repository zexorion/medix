export const DRUG_CATALOG: Record<string, [string, string]> = {
  penicillin: ["Penicillin", "Penicillin"],
  بنسلين: ["Penicillin", "Penicillin"],
  amoxicillin: ["Amoxicillin", "Penicillin"],
  amoxil: ["Amoxicillin", "Penicillin"],
  augmentin: ["Augmentin (Amoxicillin/Clavulanate)", "Penicillin"],
  أوجمنتين: ["Augmentin (Amoxicillin/Clavulanate)", "Penicillin"],
  ampicillin: ["Ampicillin", "Penicillin"],
  azithromycin: ["Azithromycin", "Macrolide"],
  clindamycin: ["Clindamycin", "Lincosamide"],
  lisinopril: ["Lisinopril", "ACE Inhibitor"],
  ramipril: ["Ramipril", "ACE Inhibitor"],
  enalapril: ["Enalapril", "ACE Inhibitor"],
  captopril: ["Captopril", "ACE Inhibitor"],
  valsartan: ["Valsartan", "ARB"],
  losartan: ["Losartan", "ARB"],
  sulfa: ["Sulfa", "Sulfonamide"],
  sulfamethoxazole: ["Sulfamethoxazole", "Sulfonamide"],
  bactrim: ["Sulfamethoxazole/Trimethoprim", "Sulfonamide"],
  furosemide: ["Furosemide (Lasix)", "Loop Diuretic"],
  lasix: ["Furosemide (Lasix)", "Loop Diuretic"],
  لازيكس: ["Furosemide (Lasix)", "Loop Diuretic"],
  hydrochlorothiazide: ["Hydrochlorothiazide", "Thiazide Diuretic"],
  spironolactone: ["Spironolactone (Aldactone)", "Potassium-Sparing Diuretic"],
  aldactone: ["Spironolactone (Aldactone)", "Potassium-Sparing Diuretic"],
  warfarin: ["Warfarin (Marevan)", "Anticoagulant"],
  marevan: ["Warfarin (Marevan)", "Anticoagulant"],
  aspirin: ["Aspirin", "Antiplatelet"],
  aspocid: ["Aspirin", "Antiplatelet"],
  clopidogrel: ["Clopidogrel (Plavix)", "Antiplatelet"],
  plavix: ["Clopidogrel (Plavix)", "Antiplatelet"],
  ticagrelor: ["Ticagrelor (Brilinta)", "Antiplatelet"],
  brilinta: ["Ticagrelor (Brilinta)", "Antiplatelet"],
  ibuprofen: ["Ibuprofen", "NSAID"],
  brufen: ["Ibuprofen", "NSAID"],
  diclofenac: ["Diclofenac (Cataflam/Voltaren)", "NSAID"],
  cataflam: ["Diclofenac (Cataflam)", "NSAID"],
  كتافلام: ["Diclofenac (Cataflam)", "NSAID"],
  voltaren: ["Diclofenac (Voltaren)", "NSAID"],
  naproxen: ["Naproxen", "NSAID"],
  ketorolac: ["Ketorolac", "NSAID"],
  paracetamol: ["Paracetamol (Panadol)", "Analgesic"],
  panadol: ["Paracetamol (Panadol)", "Analgesic"],
  بنادول: ["Paracetamol (Panadol)", "Analgesic"],
  bisoprolol: ["Bisoprolol (Concor)", "Beta-Blocker"],
  concor: ["Bisoprolol (Concor)", "Beta-Blocker"],
  metoprolol: ["Metoprolol", "Beta-Blocker"],
  carvedilol: ["Carvedilol", "Beta-Blocker"],
  atenolol: ["Atenolol", "Beta-Blocker"],
  verapamil: ["Verapamil", "Non-DHP CCB"],
  diltiazem: ["Diltiazem", "Non-DHP CCB"],
  amlodipine: ["Amlodipine", "CCB"],
  atorvastatin: ["Atorvastatin (Lipitor)", "Statin"],
  rosuvastatin: ["Rosuvastatin (Crestor)", "Statin"],
  simvastatin: ["Simvastatin", "Statin"],
  ezetimibe: ["Ezetimibe", "Cholesterol Absorption Inhibitor"],
  digoxin: ["Digoxin", "Cardiac Glycoside"],
};

export function identifyDrug(rawName: string, fallbackClass = ""): [string, string] {
  const cleaned = (rawName || "").trim();
  const low = cleaned.toLowerCase();
  for (const [key, [canonical, dclass]] of Object.entries(DRUG_CATALOG)) {
    if (low.includes(key)) {
      return [cleaned || canonical, dclass];
    }
  }
  return [cleaned, fallbackClass || "Other"];
}

export const ALLERGY_CROSS_REACTIVITY: Record<
  string,
  { target_class: string; status: "caution" | "contraindicated"; reason: string; alternatives: string[] }[]
> = {
  Penicillin: [
    {
      target_class: "Penicillin",
      status: "contraindicated",
      reason: "تفاعل تحسسي متقاطع مؤكد مع عائلة البنسلين (Penicillin Cross-Reactivity) — خطر صدمة تحسسية.",
      alternatives: ["Azithromycin", "Clindamycin"],
    },
  ],
  "ACE Inhibitor": [
    {
      target_class: "ACE Inhibitor",
      status: "contraindicated",
      reason: "حساسية/وذمة وعائية سابقة لمثبطات ACE (Cross-Reactivity).",
      alternatives: ["Valsartan (ARB)", "Losartan (ARB)"],
    },
  ],
  Sulfonamide: [
    {
      target_class: "Loop Diuretic",
      status: "caution",
      reason: "حساسية سلفا مسجلة؛ دواء Lasix/Furosemide يحتوي على مجموعة سلفوناميد ويستدعي الحذر.",
      alternatives: ["Ethacrynic Acid", "مراقبة لصيقة"],
    },
    {
      target_class: "Thiazide Diuretic",
      status: "caution",
      reason: "مدرات الثيازيد من مشتقات السلفوناميد وقد تثير تحسساً متقاطعاً.",
      alternatives: ["Amlodipine", "Spironolactone (بحسب البوتاسيوم)"],
    },
    {
      target_class: "Sulfonamide",
      status: "contraindicated",
      reason: "حساسية مباشرة موثقة لمجموعة السلفا.",
      alternatives: ["مضاد حيوي من عائلة غير السلفا"],
    },
  ],
  NSAID: [
    {
      target_class: "NSAID",
      status: "contraindicated",
      reason: "حساسية موثقة لمضادات الالتهاب غير الستيرويدية (NSAIDs).",
      alternatives: ["Paracetamol (Panadol)"],
    },
  ],
};

export const DDI_RULES: {
  a: string;
  b: string;
  status: "caution" | "contraindicated";
  reason: string;
  alternatives: string[];
}[] = [
  {
    a: "Anticoagulant",
    b: "Antiplatelet",
    status: "contraindicated",
    reason: "خطر نزيف حاد عند جمع مضادات التجلط (Warfarin) مع مضادات الصفائح (Aspirin/Clopidogrel).",
    alternatives: ["Paracetamol (Panadol) للتسكين", "مراجعة جرعة INR"],
  },
  {
    a: "Anticoagulant",
    b: "NSAID",
    status: "contraindicated",
    reason: "خطر نزيف معوي ومخي قاتل عند جمع Warfarin مع مسكنات NSAIDs.",
    alternatives: ["Paracetamol (Panadol)"],
  },
  {
    a: "Antiplatelet",
    b: "NSAID",
    status: "contraindicated",
    reason: "جمع مضادات الصفائح (Aspirin/Plavix/Brilinta) مع NSAIDs يضاعف خطر النزيف المعوي الحاد.",
    alternatives: ["Paracetamol (Panadol)"],
  },
  {
    a: "Beta-Blocker",
    b: "Non-DHP CCB",
    status: "contraindicated",
    reason: "خطر تباطؤ شديد بالقلب وإحصار أذيني بطيني عند جمع Beta-Blocker مع Verapamil أو Diltiazem.",
    alternatives: ["Amlodipine (DHP CCB)"],
  },
  {
    a: "ACE Inhibitor",
    b: "Potassium-Sparing Diuretic",
    status: "caution",
    reason: "احتمالية ارتفاع البوتاسيوم بالدم (Hyperkalemia).",
    alternatives: ["متابعة تحليل K+ خلال 5-7 أيام"],
  },
  {
    a: "ARB",
    b: "Potassium-Sparing Diuretic",
    status: "caution",
    reason: "احتمالية ارتفاع البوتاسيوم بالدم عند جمع ARB مع Spironolactone.",
    alternatives: ["متابعة تحليل K+ خلال 5-7 أيام"],
  },
  {
    a: "Cardiac Glycoside",
    b: "Loop Diuretic",
    status: "caution",
    reason: "نقص البوتاسيوم الناتج عن Lasix قد يزيد من سمّية Digoxin.",
    alternatives: ["مراقبة مستوى البوتاسيوم والديجوكسين"],
  },
];

export const LAB_RULES: {
  test: string;
  threshold: number;
  target_class: string;
  status: "caution" | "contraindicated";
  reason: string;
  alternatives: string[];
}[] = [
  {
    test: "creatinine",
    threshold: 1.6,
    target_class: "NSAID",
    status: "contraindicated",
    reason: "ارتفاع الكرياتينين (Creatinine >= 1.6 mg/dL) يمنع صرف مسكنات NSAIDs.",
    alternatives: ["Paracetamol (Panadol)"],
  },
  {
    test: "cpk",
    threshold: 400,
    target_class: "Statin",
    status: "contraindicated",
    reason: "ارتفاع إنزيم العضلات (CPK >= 400 U/L) يمنع صرف Statins.",
    alternatives: ["Ezetimibe"],
  },
  {
    test: "k+",
    threshold: 5.0,
    target_class: "Potassium-Sparing Diuretic",
    status: "caution",
    reason: "ارتفاع البوتاسيوم (K+ >= 5.0 mEq/L) يحذر من Spironolactone.",
    alternatives: ["إيقاف مؤقت وإعادة التحليل"],
  },
  {
    test: "inr",
    threshold: 3.5,
    target_class: "NSAID",
    status: "contraindicated",
    reason: "ارتفاع السيولة (INR >= 3.5) يمنع تماماً صرف NSAIDs.",
    alternatives: ["Paracetamol (Panadol) بجرعة محدودة"],
  },
];
