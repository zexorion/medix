import crypto from "crypto";
import type {
  Hospitalization,
  LabTest,
  MedicalVisit,
  Medication,
  PatientFullRecord,
  UserProfile,
} from "@/types/medix";

interface StoreUser extends UserProfile {
  password: string;
}

interface QrTokenEntry {
  token: string;
  patient_id: string;
  expires_at: number;
}

interface MedixStore {
  users: StoreUser[];
  medications: Medication[];
  lab_tests: LabTest[];
  hospitalizations: Hospitalization[];
  visits: MedicalVisit[];
  qr_tokens: QrTokenEntry[];
  nextId: number;
}

function createInitialStore(): MedixStore {
  const users: StoreUser[] = [
    {
      id: "doc-1",
      username: "dr.ahmed",
      password: "doctor123",
      role: "doctor",
      full_name: "د. أحمد المنصور",
      age: 45,
      gender: "ذكر",
      blood_type: "O+",
      primary_diagnosis: "",
      chronic_conditions: "",
      specialty: "استشاري أمراض القلب والقسطرة",
    },
    {
      id: "doc-2",
      username: "dr.sara",
      password: "doctor123",
      role: "doctor",
      full_name: "د. سارة الشريف",
      age: 39,
      gender: "أنثى",
      blood_type: "A+",
      primary_diagnosis: "",
      chronic_conditions: "",
      specialty: "أخصائي رعاية القلب الحرجة",
    },
    {
      id: "pat-1",
      username: "patient1",
      password: "pass101",
      role: "patient",
      full_name: "محمود عبد الرحمن",
      age: 62,
      gender: "ذكر",
      blood_type: "A+",
      primary_diagnosis: "احتشاء عضلة القلب السابق + دعامات تاجية + قصور كلوي بسيط",
      chronic_conditions: "ارتفاع ضغط الدم، السكري من النوع الثاني، قصور كلوي مزمن (المرحلة 3)",
      specialty: "",
    },
    {
      id: "pat-2",
      username: "patient2",
      password: "pass102",
      role: "patient",
      full_name: "فاطمة السيد حسن",
      age: 58,
      gender: "أنثى",
      blood_type: "O+",
      primary_diagnosis: "رجفان أذيني مزمن + صمام ميتري صناعي",
      chronic_conditions: "ارتفاع ضغط الدم، قصور الغدة الدرقية",
      specialty: "",
    },
    {
      id: "pat-3",
      username: "patient3",
      password: "pass103",
      role: "patient",
      full_name: "خالد مصطفى علي",
      age: 67,
      gender: "ذكر",
      blood_type: "B+",
      primary_diagnosis: "فشل القلب الاحتقاني (EF 32%) + ارتفاع ضغط الشريان الرئوي",
      chronic_conditions: "فشل كلوي خفيف، نقرس",
      specialty: "",
    },
    {
      id: "pat-4",
      username: "patient4",
      password: "pass104",
      role: "patient",
      full_name: "نادية إبراهيم كامل",
      age: 54,
      gender: "أنثى",
      blood_type: "AB+",
      primary_diagnosis: "اعتلال عضلة القلب الإقفاري + ارتفاع دهون الدم",
      chronic_conditions: "ارتفاع الكوليسترول الوراثي",
      specialty: "",
    },
    {
      id: "pat-5",
      username: "patient5",
      password: "pass105",
      role: "patient",
      full_name: "طارق حسن الشناوي",
      age: 71,
      gender: "ذكر",
      blood_type: "O-",
      primary_diagnosis: "تباطؤ ضربات القلب + حصار أذيني بطيني من الدرجة الأولى",
      chronic_conditions: "ارتفاع ضغط الدم",
      specialty: "",
    },
    {
      id: "pat-6",
      username: "patient6",
      password: "pass106",
      role: "patient",
      full_name: "منى عادل رزق",
      age: 49,
      gender: "أنثى",
      blood_type: "A-",
      primary_diagnosis: "ارتفاع ضغط الدم المقاوم + تضخم البطين الأيسر",
      chronic_conditions: "سمنة متوسطة",
      specialty: "",
    },
    {
      id: "pat-7",
      username: "patient7",
      password: "pass107",
      role: "patient",
      full_name: "سمير فؤاد نصار",
      age: 60,
      gender: "ذكر",
      blood_type: "B-",
      primary_diagnosis: "مرض الشريان التاجي ثلاثي الأوعية (ما بعد CABG)",
      chronic_conditions: "السكري من النوع الثاني، ارتفاع الكوليسترول",
      specialty: "",
    },
  ];

  const sampleRxSvg =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="260" viewBox="0 0 480 260"><rect width="480" height="260" rx="14" fill="#f8fafc" stroke="#0369a1" stroke-width="3"/><rect width="480" height="54" rx="14" fill="#0369a1"/><text x="240" y="34" text-anchor="middle" font-family="Tahoma,Arial" font-size="18" font-weight="bold" fill="#fff">Medix Cardiology — روشتة إلكترونية</text><text x="40" y="130" font-family="Arial" font-size="24" font-weight="bold" fill="#0369a1">Rx</text><text x="440" y="130" text-anchor="end" font-family="Arial" font-size="18" font-weight="bold" fill="#0f172a">Clopidogrel (Plavix) 75mg</text><text x="440" y="165" text-anchor="end" font-family="Tahoma,Arial" font-size="14" fill="#475569">مرة يومياً بعد الغداء</text></svg>`
    );

  const medications: Medication[] = [
    { id: 1, patient_id: "pat-1", name: "Clopidogrel (Plavix)", drug_class: "Antiplatelet", dosage: "75 mg", frequency: "مرة يومياً", status: "current", start_date: "2024-03-01", end_date: "", reaction_severity: "", notes: "بعد تركيب الدعامة الدوائية", prescription_image_url: sampleRxSvg },
    { id: 2, patient_id: "pat-1", name: "Aspirin", drug_class: "Antiplatelet", dosage: "81 mg", frequency: "مرة يومياً", status: "current", start_date: "2024-03-01", end_date: "", reaction_severity: "", notes: "وقاية قلبية", prescription_image_url: "" },
    { id: 3, patient_id: "pat-1", name: "Bisoprolol (Concor)", drug_class: "Beta-Blocker", dosage: "5 mg", frequency: "صباحاً", status: "current", start_date: "2023-11-10", end_date: "", reaction_severity: "", notes: "", prescription_image_url: "" },
    { id: 4, patient_id: "pat-1", name: "Penicillin", drug_class: "Penicillin", dosage: "-", frequency: "-", status: "allergy", start_date: "", end_date: "", reaction_severity: "شديدة (ضيق تنفس وطفح جلدي)", notes: "حساسية مؤكدة", prescription_image_url: "" },
    { id: 5, patient_id: "pat-2", name: "Warfarin (Marevan)", drug_class: "Anticoagulant", dosage: "5 mg", frequency: "مساءً", status: "current", start_date: "2022-04-01", end_date: "", reaction_severity: "", notes: "", prescription_image_url: sampleRxSvg },
    { id: 6, patient_id: "pat-2", name: "Lisinopril", drug_class: "ACE Inhibitor", dosage: "-", frequency: "-", status: "allergy", start_date: "", end_date: "", reaction_severity: "متوسطة (وذمة وعائية)", notes: "حساسية مثبطات ACE", prescription_image_url: "" },
    { id: 7, patient_id: "pat-3", name: "Furosemide (Lasix)", drug_class: "Loop Diuretic", dosage: "40 mg", frequency: "صباحاً", status: "current", start_date: "2024-01-01", end_date: "", reaction_severity: "", notes: "", prescription_image_url: "" },
    { id: 8, patient_id: "pat-3", name: "Sulfa (Sulfamethoxazole)", drug_class: "Sulfonamide", dosage: "-", frequency: "-", status: "allergy", start_date: "", end_date: "", reaction_severity: "متوسطة", notes: "", prescription_image_url: "" },
    { id: 9, patient_id: "pat-4", name: "Rosuvastatin (Crestor)", drug_class: "Statin", dosage: "20 mg", frequency: "مساءً", status: "current", start_date: "2025-02-01", end_date: "", reaction_severity: "", notes: "", prescription_image_url: "" },
    { id: 10, patient_id: "pat-5", name: "Atenolol", drug_class: "Beta-Blocker", dosage: "50 mg", frequency: "صباحاً", status: "current", start_date: "2023-05-01", end_date: "", reaction_severity: "", notes: "", prescription_image_url: "" },
    { id: 11, patient_id: "pat-6", name: "Valsartan", drug_class: "ARB", dosage: "160 mg", frequency: "مرة يومياً", status: "current", start_date: "2024-09-01", end_date: "", reaction_severity: "", notes: "", prescription_image_url: "" },
    { id: 12, patient_id: "pat-7", name: "Ticagrelor (Brilinta)", drug_class: "Antiplatelet", dosage: "90 mg", frequency: "مرتين يومياً", status: "current", start_date: "2024-02-01", end_date: "", reaction_severity: "", notes: "", prescription_image_url: "" },
    { id: 13, patient_id: "pat-7", name: "Amoxicillin", drug_class: "Penicillin", dosage: "-", frequency: "-", status: "allergy", start_date: "", end_date: "", reaction_severity: "متوسطة", notes: "", prescription_image_url: "" },
  ];

  const lab_tests: LabTest[] = [
    { id: 1, patient_id: "pat-1", test_name: "Creatinine", value: 1.5, unit: "mg/dL", normal_range: "0.7 - 1.3", status: "high", test_date: "2025-11-01", lab_name: "معمل المختبر", report_file_url: "", notes: "" },
    { id: 2, patient_id: "pat-1", test_name: "Creatinine", value: 1.8, unit: "mg/dL", normal_range: "0.7 - 1.3", status: "high", test_date: "2026-10-15", lab_name: "معمل البرج", report_file_url: "", notes: "" },
    { id: 3, patient_id: "pat-1", test_name: "NT-proBNP", value: 620, unit: "pg/mL", normal_range: "< 125", status: "high", test_date: "2025-11-01", lab_name: "معمل المختبر", report_file_url: "", notes: "" },
    { id: 4, patient_id: "pat-1", test_name: "NT-proBNP", value: 980, unit: "pg/mL", normal_range: "< 125", status: "critical", test_date: "2026-10-15", lab_name: "معمل البرج", report_file_url: "", notes: "" },
    { id: 5, patient_id: "pat-2", test_name: "INR", value: 3.6, unit: "ratio", normal_range: "2.0 - 3.0", status: "critical", test_date: "2026-11-05", lab_name: "معمل ألفا", report_file_url: "", notes: "" },
    { id: 6, patient_id: "pat-3", test_name: "K+", value: 5.3, unit: "mEq/L", normal_range: "3.5 - 5.1", status: "critical", test_date: "2026-11-10", lab_name: "معمل الشمس", report_file_url: "", notes: "" },
    { id: 7, patient_id: "pat-4", test_name: "CPK", value: 520, unit: "U/L", normal_range: "30 - 200", status: "critical", test_date: "2026-11-12", lab_name: "معمل المختبر", report_file_url: "", notes: "" },
    { id: 8, patient_id: "pat-7", test_name: "Troponin I", value: 0.19, unit: "ng/mL", normal_range: "< 0.04", status: "critical", test_date: "2026-11-18", lab_name: "معمل المختبر", report_file_url: "", notes: "" },
  ];

  const hospitalizations: Hospitalization[] = [
    {
      id: 1,
      patient_id: "pat-1",
      admission_date: "2025-12-10",
      discharge_date: "2025-12-15",
      hospital_name: "مستشفى دار الفؤاد",
      department: "العناية المركزة للقلب",
      crisis_reason: "أزمة ذبحة صدرية غير مستقرة",
      summary: "تم إجراء قسطرة استكشافية وضبط الجرعات",
      iv_fluids: [
        { id: 1, hospitalization_id: 1, fluid_name: "Normal Saline 0.9%", quantity_ml: 1200, infusion_rate: "80 ml/hr", administered_date: "2025-12-11" },
        { id: 2, hospitalization_id: 1, fluid_name: "Ringer Lactate", quantity_ml: 1100, infusion_rate: "60 ml/hr", administered_date: "2025-12-12" },
      ],
      total_iv_ml: 2300,
    },
    {
      id: 2,
      patient_id: "pat-3",
      admission_date: "2026-05-12",
      discharge_date: "2026-05-18",
      hospital_name: "مستشفى القصر العيني",
      department: "رعاية القلب",
      crisis_reason: "احتقان رئوي حاد",
      summary: "استجاب للمدرات الوريدية مع تقليل السوائل",
      iv_fluids: [
        { id: 3, hospitalization_id: 2, fluid_name: "Normal Saline 0.9%", quantity_ml: 2500, infusion_rate: "60 ml/hr", administered_date: "2026-05-13" },
      ],
      total_iv_ml: 2500,
    },
  ];

  const visits: MedicalVisit[] = [
    {
      id: 1,
      patient_id: "pat-1",
      doctor_id: "doc-1",
      doctor_name: "د. أحمد المنصور",
      doctor_specialty: "استشاري أمراض القلب والقسطرة",
      visit_date: "2026-09-20",
      doctor_notes: "المريض مستقر نسبياً مع ارتفاع طفيف في وظائف الكلى.",
      patient_needs: "تجنب المسكنات الضارة بالكلى.",
      approved_medications: ["Clopidogrel (Plavix) 75mg", "Aspirin 81mg", "Bisoprolol 5mg"],
      audio_file_url: "",
      raw_transcript: "",
      diet_instructions: "تقليل الملح لأقل من 2 جم يومياً وشرب 1.5 لتر ماء فقط.",
      exercise_instructions: "مشي خفيف لمدة 15 دقيقة يومياً على أرض مستوية.",
      lifestyle_warnings: "التوجه للطوارئ فوراً عند تورم الساقين المفاجئ أو ضيق التنفس.",
      follow_up_plan: "تحليل وظائف كلى وبوتاسيوم بعد 3 أسابيع ومراجعة العيادة.",
      ai_patient_summary: "يرجى الالتزام بمواعيد الأدوية وتقليل الملح ومتابعة وظائف الكلى.",
    },
  ];

  return { users, medications, lab_tests, hospitalizations, visits, qr_tokens: [], nextId: 100 };
}

const g = globalThis as unknown as { __medixStore?: MedixStore };
export function getStore(): MedixStore {
  if (!g.__medixStore) {
    g.__medixStore = createInitialStore();
  }
  return g.__medixStore;
}

export function authenticateDemoUser(username: string, password: string): UserProfile | null {
  const store = getStore();
  const found = store.users.find((u) => u.username === username && u.password === password);
  if (!found) return null;
  const { password: _pw, ...profile } = found;
  return profile;
}

export function getPatientRecord(patientId: string): PatientFullRecord | null {
  const store = getStore();
  const user = store.users.find((u) => u.id === patientId && u.role === "patient");
  if (!user) return null;
  const { password: _pw, ...patient } = user;

  const meds = store.medications.filter((m) => m.patient_id === patientId);
  const current_medications = meds.filter((m) => m.status === "current");
  const past_medications = meds.filter((m) => m.status === "past");
  const allergies = meds.filter((m) => m.status === "allergy");
  const lab_tests = store.lab_tests
    .filter((l) => l.patient_id === patientId)
    .sort((a, b) => b.test_date.localeCompare(a.test_date));
  const hospitalizations = store.hospitalizations.filter((h) => h.patient_id === patientId);
  const total_iv_fluids_ml = hospitalizations.reduce((sum, h) => sum + h.total_iv_ml, 0);
  const visits = store.visits.filter((v) => v.patient_id === patientId);

  return {
    patient,
    medications: meds,
    current_medications,
    past_medications,
    allergies,
    lab_tests,
    hospitalizations,
    total_iv_fluids_ml,
    visits,
    kpis: {
      current_meds_count: current_medications.length,
      allergies_count: allergies.length,
      labs_count: lab_tests.length,
      hospitalizations_count: hospitalizations.length,
      total_iv_fluids_ml,
      visits_count: visits.length,
    },
  };
}

export function listPatientsForDoctor(query = "") {
  const store = getStore();
  const q = query.trim().toLowerCase();
  return store.users
    .filter((u) => u.role === "patient")
    .filter((u) => !q || u.full_name.toLowerCase().includes(q) || u.primary_diagnosis.toLowerCase().includes(q))
    .map((u) => {
      const rec = getPatientRecord(u.id)!;
      return {
        ...rec.patient,
        ...rec.kpis,
      };
    });
}

export function generateQrToken(patientId: string): { token: string; expires_at: string } {
  const store = getStore();
  const token = "MEDIX-" + crypto.randomBytes(6).toString("hex").toUpperCase();
  const expiresMs = Date.now() + 15 * 60 * 1000;
  store.qr_tokens.push({ token, patient_id: patientId, expires_at: expiresMs });
  return { token, expires_at: new Date(expiresMs).toISOString() };
}

export function verifyQrToken(token: string): string | null {
  const store = getStore();
  const entry = store.qr_tokens.find((t) => t.token === token.trim());
  if (!entry) return null;
  if (Date.now() > entry.expires_at) return null;
  return entry.patient_id;
}
