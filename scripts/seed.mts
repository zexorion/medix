import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

type CsvRow = Record<string, string>;

function loadEnvLocal(rootDir: string): void {
  const envPath = path.join(rootDir, ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function parseCsv(filePath: string): CsvRow[] {
  const text = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell !== "")) rows.push(row);
  }

  if (rows.length < 2) return [];
  const headers = rows[0];
  return rows.slice(1).map((vals) => {
    const obj: CsvRow = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? "";
    });
    return obj;
  });
}

function parseApprovedMeds(raw: string): string[] {
  const cleaned = raw.trim();
  if (!cleaned || cleaned === "[]") return [];
  return cleaned
    .split(/[,،]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

interface Dataset {
  doctors: CsvRow[];
  patients: CsvRow[];
  drugs: CsvRow[];
  interactions: CsvRow[];
  medications: CsvRow[];
  labs: CsvRow[];
  visits: CsvRow[];
  hospitalizations: CsvRow[];
}

function loadAndValidateDataset(dataDir: string): Dataset {
  const doctors = parseCsv(path.join(dataDir, "doctors.csv"));
  const patients = parseCsv(path.join(dataDir, "patients.csv"));
  const drugs = parseCsv(path.join(dataDir, "drugs.csv"));
  const interactions = parseCsv(path.join(dataDir, "drug_interactions.csv"));
  const medications = parseCsv(path.join(dataDir, "medications.csv"));
  const labs = parseCsv(path.join(dataDir, "labs.csv"));
  const visits = parseCsv(path.join(dataDir, "visits.csv"));
  const hospitalizations = parseCsv(path.join(dataDir, "hospitalizations.csv"));

  const errors: string[] = [];

  if (doctors.length < 3) errors.push(`Expected >= 3 doctors, got ${doctors.length}`);
  if (patients.length !== 15) errors.push(`Expected 15 patients, got ${patients.length}`);
  if (drugs.length < 25) errors.push(`Expected >= 25 drugs, got ${drugs.length}`);
  if (interactions.length < 20) errors.push(`Expected >= 20 interactions, got ${interactions.length}`);

  const doctorUsernames = new Set(doctors.map((d) => d.username));
  const patientUsernames = new Set(patients.map((p) => p.username));
  const drugGenerics = new Set<string>();

  for (const d of drugs) {
    if (!d.generic_name || d.generic_name !== d.generic_name.toLowerCase()) {
      errors.push(`drugs.csv invalid lowercase generic_name: "${d.generic_name}"`);
    }
    if (drugGenerics.has(d.generic_name)) {
      errors.push(`drugs.csv duplicate generic_name: "${d.generic_name}"`);
    }
    drugGenerics.add(d.generic_name);
  }

  const pairSet = new Set<string>();
  const validSeverities = new Set(["high", "medium", "low"]);
  for (const row of interactions) {
    if (!validSeverities.has(row.severity)) {
      errors.push(`Invalid severity "${row.severity}" for ${row.drug_a} + ${row.drug_b}`);
    }
    if (!row.source_ref) {
      errors.push(`Missing source_ref for ${row.drug_a} + ${row.drug_b}`);
    }
    if (!drugGenerics.has(row.drug_a) || !drugGenerics.has(row.drug_b)) {
      errors.push(`Interaction references unknown drug: ${row.drug_a}, ${row.drug_b}`);
    }
    if (row.drug_a !== row.drug_a.toLowerCase() || row.drug_b !== row.drug_b.toLowerCase() || row.drug_a >= row.drug_b) {
      errors.push(`Interaction pair not strictly alphabetically ordered (drug_a < drug_b): ${row.drug_a}, ${row.drug_b}`);
    }
    const key = `${row.drug_a}::${row.drug_b}`;
    if (pairSet.has(key)) {
      errors.push(`Duplicate interaction pair: ${key}`);
    }
    pairSet.add(key);
  }

  for (const m of medications) {
    if (!patientUsernames.has(m.patient_username)) {
      errors.push(`medications.csv unknown patient_username: ${m.patient_username}`);
    }
    if ((m.status === "current" || m.status === "past") && !drugGenerics.has(m.drug_generic)) {
      errors.push(`medications.csv unknown drug_generic "${m.drug_generic}" for ${m.patient_username}`);
    }
  }

  for (const l of labs) {
    if (!patientUsernames.has(l.patient_username)) {
      errors.push(`labs.csv unknown patient_username: ${l.patient_username}`);
    }
    if (Number.isNaN(Number(l.value))) {
      errors.push(`labs.csv invalid numeric value "${l.value}" for ${l.patient_username}`);
    }
  }

  for (const v of visits) {
    if (!patientUsernames.has(v.patient_username)) {
      errors.push(`visits.csv unknown patient_username: ${v.patient_username}`);
    }
    if (!doctorUsernames.has(v.doctor_username)) {
      errors.push(`visits.csv unknown doctor_username: ${v.doctor_username}`);
    }
  }

  for (const h of hospitalizations) {
    if (!patientUsernames.has(h.patient_username)) {
      errors.push(`hospitalizations.csv unknown patient_username: ${h.patient_username}`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`CSV dataset validation failed:\n- ${errors.join("\n- ")}`);
  }

  return { doctors, patients, drugs, interactions, medications, labs, visits, hospitalizations };
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has("--dry-run");
  const reset = args.has("--reset");

  if (!dryRun && !reset) {
    console.log("Usage: node scripts/seed.mts --dry-run | --reset");
    process.exit(1);
  }

  const rootDir = process.cwd();
  loadEnvLocal(rootDir);

  const startedAt = Date.now();
  const data = loadAndValidateDataset(path.join(rootDir, "data"));

  console.log("CSV validation passed:");
  console.log(
    `  doctors=${data.doctors.length}, patients=${data.patients.length}, drugs=${data.drugs.length}, interactions=${data.interactions.length}, medications=${data.medications.length}, labs=${data.labs.length}, visits=${data.visits.length}, hospitalizations=${data.hospitalizations.length}`
  );

  if (dryRun) {
    console.log("Dry-run completed cleanly.");
    return;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local. Paste your Supabase project credentials first, then run `npm run seed`."
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Reset clinical & transactional tables via service_role RPC
  const { error: resetErr } = await supabase.rpc("reset_clinical_demo_data");
  if (resetErr) {
    throw new Error(`reset_clinical_demo_data RPC failed (did you run 001 + 002 migrations?): ${resetErr.message}`);
  }

  // 2. Ensure Auth users exist & map username -> auth_user_id
  const { data: listed, error: listErr } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  if (listErr) throw new Error(`Failed listing auth users: ${listErr.message}`);
  const existingAuthByEmail = new Map(listed.users.map((u) => [u.email?.toLowerCase() ?? "", u]));

  async function ensureAuthUser(email: string, password: string, role: "doctor" | "patient", username: string) {
    const existing = existingAuthByEmail.get(email.toLowerCase());
    if (existing) {
      const { data: updated, error } = await supabase.auth.admin.updateUserById(existing.id, {
        password,
        email_confirm: true,
        user_metadata: { role, username },
      });
      if (error || !updated.user) throw new Error(`Failed updating auth user ${email}: ${error?.message}`);
      return updated.user.id;
    }
    const { data: created, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { role, username },
    });
    if (error || !created.user) throw new Error(`Failed creating auth user ${email}: ${error?.message}`);
    return created.user.id;
  }

  const profileRows: Record<string, unknown>[] = [];
  for (const doc of data.doctors) {
    const authId = await ensureAuthUser(doc.email, doc.password, "doctor", doc.username);
    profileRows.push({
      auth_user_id: authId,
      username: doc.username,
      role: "doctor",
      full_name: doc.full_name,
      email: doc.email,
      phone: doc.phone,
      age: Number(doc.age),
      gender: doc.gender,
      blood_type: doc.blood_type,
      specialty: doc.specialty,
      clinic_name: doc.clinic_name,
      license_no: doc.license_no,
      file_no: null,
      primary_diagnosis: "",
      chronic_conditions: "",
      allergies_summary: "",
    });
  }

  for (const pat of data.patients) {
    const authId = await ensureAuthUser(pat.email, pat.password, "patient", pat.username);
    profileRows.push({
      auth_user_id: authId,
      username: pat.username,
      role: "patient",
      file_no: pat.file_no,
      full_name: pat.full_name,
      email: pat.email,
      phone: pat.phone,
      age: Number(pat.age),
      gender: pat.gender,
      blood_type: pat.blood_type,
      primary_diagnosis: pat.primary_diagnosis,
      chronic_conditions: pat.chronic_conditions,
      allergies_summary: pat.allergies_summary,
      specialty: "",
      clinic_name: "",
      license_no: "",
    });
  }

  const { data: upsertedProfiles, error: profErr } = await supabase
    .from("profiles")
    .upsert(profileRows, { onConflict: "username" })
    .select("id, username");
  if (profErr || !upsertedProfiles) {
    throw new Error(`Failed upserting profiles: ${profErr?.message}`);
  }
  const profileIdByUsername = new Map(upsertedProfiles.map((p) => [p.username, p.id]));

  // 3. Seed drugs & drug_interactions
  const { error: drugErr } = await supabase.from("drugs").insert(data.drugs);
  if (drugErr) throw new Error(`Failed inserting drugs: ${drugErr.message}`);

  const { error: ddiErr } = await supabase.from("drug_interactions").insert(data.interactions);
  if (ddiErr) throw new Error(`Failed inserting drug_interactions: ${ddiErr.message}`);

  // 4. Seed medications & labs
  const medRows = data.medications.map((m) => ({
    patient_id: profileIdByUsername.get(m.patient_username),
    drug_generic: m.drug_generic,
    name: m.name,
    drug_class: m.drug_class,
    dosage: m.dosage,
    frequency: m.frequency,
    route: m.route || "oral",
    status: m.status,
    start_date: m.start_date,
    end_date: m.end_date,
    reaction_severity: m.reaction_severity,
    notes: m.notes,
  }));
  const { error: medErr } = await supabase.from("medications").insert(medRows);
  if (medErr) throw new Error(`Failed inserting medications: ${medErr.message}`);

  const labRows = data.labs.map((l) => ({
    patient_id: profileIdByUsername.get(l.patient_username),
    test_name: l.test_name,
    value: Number(l.value),
    unit: l.unit,
    normal_range: l.normal_range,
    status: l.status,
    test_date: l.test_date,
    lab_name: l.lab_name,
    notes: l.notes,
  }));
  const { error: labErr } = await supabase.from("lab_tests").insert(labRows);
  if (labErr) throw new Error(`Failed inserting lab_tests: ${labErr.message}`);

  // 5. Seed hospitalizations + linked iv_fluids
  const hospGroups = new Map<string, { header: CsvRow; fluids: CsvRow[] }>();
  for (const h of data.hospitalizations) {
    const key = `${h.patient_username}|${h.admission_date}|${h.hospital_name}`;
    const existing = hospGroups.get(key);
    if (existing) {
      existing.fluids.push(h);
    } else {
      hospGroups.set(key, { header: h, fluids: [h] });
    }
  }

  for (const { header, fluids } of hospGroups.values()) {
    const { data: insertedHosp, error: hospErr } = await supabase
      .from("hospitalizations")
      .insert({
        patient_id: profileIdByUsername.get(header.patient_username),
        admission_date: header.admission_date,
        discharge_date: header.discharge_date,
        hospital_name: header.hospital_name,
        department: header.department,
        crisis_reason: header.crisis_reason,
        summary: header.summary,
      })
      .select("id")
      .single();
    if (hospErr || !insertedHosp) throw new Error(`Failed inserting hospitalization: ${hospErr?.message}`);

    const ivRows = fluids
      .filter((f) => f.fluid_name)
      .map((f) => ({
        hospitalization_id: insertedHosp.id,
        fluid_name: f.fluid_name,
        quantity_ml: Number(f.quantity_ml || 0),
        infusion_rate: f.infusion_rate,
        administered_date: f.administered_date,
      }));
    if (ivRows.length > 0) {
      const { error: ivErr } = await supabase.from("iv_fluids").insert(ivRows);
      if (ivErr) throw new Error(`Failed inserting iv_fluids: ${ivErr.message}`);
    }
  }

  // 6. Seed medical_visits
  const visitRows = data.visits.map((v) => ({
    patient_id: profileIdByUsername.get(v.patient_username),
    doctor_id: profileIdByUsername.get(v.doctor_username),
    specialty: v.specialty,
    visit_date: v.visit_date,
    chief_complaint: v.chief_complaint,
    doctor_notes: v.doctor_notes,
    approved_medications: parseApprovedMeds(v.approved_medications),
    diet_instructions: v.diet_instructions,
    exercise_instructions: v.exercise_instructions,
    lifestyle_warnings: v.lifestyle_warnings,
    follow_up_plan: v.follow_up_plan,
    ai_patient_summary: v.ai_patient_summary,
  }));
  const { error: visitErr } = await supabase.from("medical_visits").insert(visitRows);
  if (visitErr) throw new Error(`Failed inserting medical_visits: ${visitErr.message}`);

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(2);
  console.log(`Supabase MVP reset & seed completed in ${elapsedSec}s.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
