export type UserRole = "patient" | "doctor";

export interface UserProfile {
  id: string;
  username: string;
  role: UserRole;
  full_name: string;
  file_no?: string | null;
  email?: string;
  phone?: string;
  age: number;
  gender: string;
  blood_type: string;
  primary_diagnosis: string;
  chronic_conditions: string;
  specialty: string;
  clinic_name?: string;
  license_no?: string;
  allergies_summary?: string;
}

export interface Medication {
  id: number;
  patient_id: string;
  name: string;
  drug_class: string;
  dosage: string;
  frequency: string;
  status: "current" | "past" | "allergy";
  start_date: string;
  end_date: string;
  reaction_severity: string;
  notes: string;
  prescription_image_url: string;
}

export interface LabTest {
  id: number;
  patient_id: string;
  test_name: string;
  value: number;
  unit: string;
  normal_range: string;
  status: "normal" | "high" | "low" | "critical";
  test_date: string;
  lab_name: string;
  report_file_url: string;
  notes: string;
}

export interface IvFluid {
  id: number;
  hospitalization_id: number;
  fluid_name: string;
  quantity_ml: number;
  infusion_rate: string;
  administered_date: string;
}

export interface Hospitalization {
  id: number;
  patient_id: string;
  admission_date: string;
  discharge_date: string;
  hospital_name: string;
  department: string;
  crisis_reason: string;
  summary: string;
  iv_fluids: IvFluid[];
  total_iv_ml: number;
}

export interface MedicalVisit {
  id: number;
  patient_id: string;
  doctor_id: string;
  doctor_name: string;
  doctor_specialty: string;
  visit_date: string;
  chief_complaint?: string;
  doctor_notes: string;
  patient_needs: string;
  approved_medications: string[];
  audio_file_url: string;
  raw_transcript: string;
  diet_instructions: string;
  exercise_instructions: string;
  lifestyle_warnings: string;
  follow_up_plan: string;
  ai_patient_summary: string;
}

export interface PatientFullRecord {
  patient: UserProfile;
  medications: Medication[];
  current_medications: Medication[];
  past_medications: Medication[];
  allergies: Medication[];
  lab_tests: LabTest[];
  hospitalizations: Hospitalization[];
  total_iv_fluids_ml: number;
  visits: MedicalVisit[];
  kpis: {
    current_meds_count: number;
    allergies_count: number;
    labs_count: number;
    hospitalizations_count: number;
    total_iv_fluids_ml: number;
    visits_count: number;
  };
}

export interface LabTrend {
  test_name: string;
  oldest_value: number;
  oldest_date: string;
  latest_value: number;
  latest_date: string;
  unit: string;
  normal_range: string;
  status: "normal" | "high" | "low" | "critical";
  direction: "up" | "down" | "stable" | "single";
  summary: string;
}

export interface PreVisitSummary {
  engine: string;
  model?: string;
  cached?: boolean;
  summary_lines?: string[];
  patient_explanation?: string;
  executive_summary: string;
  red_flags: string[];
  clinical_focus_points: string[];
  lab_trends: LabTrend[];
  iv_summary: {
    hospitalizations_count: number;
    total_iv_fluids_ml: number;
    fluid_overload_alert: boolean;
  };
  medications_overview: {
    current_count: number;
    past_count: number;
    allergies_count: number;
    prescription_images: { name: string; path: string }[];
  };
  existing_interactions: string[];
}

export interface DrugSafetyItem {
  drug_name: string;
  generic_name?: string;
  drug_class: string;
  status: "safe" | "caution" | "contraindicated";
  severity?: "high" | "medium" | "low";
  badge: "🟢" | "🟡" | "🔴";
  reasons: string[];
  alternatives: string[];
  sources?: string[];
  management?: string;
}

export interface DrugSafetyResponse {
  engine: string;
  overall_status: "safe" | "caution" | "contraindicated";
  results: DrugSafetyItem[];
}

export interface CarePlanExtraction {
  engine: string;
  raw_transcript: string;
  diet_instructions: string;
  exercise_instructions: string;
  lifestyle_warnings: string;
  follow_up_plan: string;
  ai_patient_summary: string;
}
