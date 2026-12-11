import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal(rootDir: string): void {
  const envPath = path.join(rootDir, ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const raw of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i === -1) continue;
    const k = line.slice(0, i).trim();
    let v = line.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (!process.env[k]) process.env[k] = v;
  }
}

interface CaseResult {
  id: number;
  title: string;
  passed: boolean;
  detail: string;
}

const BASE = process.env.MEDIX_BASE_URL || "http://localhost:3001";

async function api(url: string, opts: RequestInit = {}) {
  const res = await fetch(BASE + url, opts);
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function main() {
  loadEnvLocal(process.cwd());
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }

  const sb = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const createdAuthIds: string[] = [];
  const results: CaseResult[] = [];
  const suffix = Date.now().toString(36);

  async function createUser(
    role: "doctor" | "patient",
    username: string,
    fullName: string,
    extra: Record<string, unknown> = {}
  ) {
    const reg = await api("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role,
        username,
        full_name: fullName,
        password: "EvalPass@123",
        ...extra,
      }),
    });
    if (reg.status !== 201 || !reg.json?.user?.id) {
      throw new Error(`Failed registering ${username}: ${JSON.stringify(reg.json)}`);
    }
    const id = reg.json.user.id as string;
    const { data: prof } = await sb
      .from("profiles")
      .select("auth_user_id")
      .eq("id", id)
      .single();
    if (prof?.auth_user_id) createdAuthIds.push(prof.auth_user_id);

    const login = await api("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password: "EvalPass@123" }),
    });
    return {
      id,
      token: login.json.token as string,
      headers: {
        Authorization: `Bearer ${login.json.token}`,
        "Content-Type": "application/json",
      },
    };
  }

  async function establishConsent(
    docHeaders: Record<string, string>,
    patHeaders: Record<string, string>,
    patientId: string
  ) {
    const reqRes = await api("/api/consent/request", {
      method: "POST",
      headers: docHeaders,
      body: JSON.stringify({ patient_id: patientId, ttl_minutes: 15 }),
    });
    const consentId = reqRes.json.consent_id as string;
    const appRes = await api(`/api/consent/${consentId}/approve`, {
      method: "POST",
      headers: patHeaders,
      body: JSON.stringify({ ttl_minutes: 15 }),
    });
    const redRes = await api("/api/consent/redeem", {
      method: "POST",
      headers: docHeaders,
      body: JSON.stringify({ code: appRes.json.code }),
    });
    return {
      consentId,
      shareToken: redRes.json.share_token as string,
    };
  }

  try {
    const doc = await createUser("doctor", `eval_doc_${suffix}`, "د. تقييم النظام", {
      specialty: "العظام",
    });

    // Patient A: Rich patient (Warfarin + Metformin + 4 more meds + Penicillin allergy + labs + 3 visits)
    const patA = await createUser("patient", `eval_pat_a_${suffix}`, "مريض التقييم أ", {
      age: 62,
      gender: "ذكر",
      blood_type: "A+",
    });

    await sb.from("medications").insert([
      { patient_id: patA.id, drug_generic: "warfarin", name: "Warfarin (Marevan)", drug_class: "Anticoagulant", dosage: "5 mg", frequency: "مساءً", status: "current", start_date: "2026-01-01" },
      { patient_id: patA.id, drug_generic: "metformin", name: "Metformin (Glucophage)", drug_class: "Biguanide", dosage: "850 mg", frequency: "مرتين", status: "current", start_date: "2026-01-01" },
      { patient_id: patA.id, drug_generic: "bisoprolol", name: "Bisoprolol (Concor)", drug_class: "Beta-Blocker", dosage: "5 mg", frequency: "صباحاً", status: "current", start_date: "2026-01-01" },
      { patient_id: patA.id, drug_generic: "rosuvastatin", name: "Rosuvastatin (Crestor)", drug_class: "Statin", dosage: "20 mg", frequency: "مساءً", status: "current", start_date: "2026-01-01" },
      { patient_id: patA.id, drug_generic: "amlodipine", name: "Amlodipine (Norvasc)", drug_class: "Calcium Channel Blocker", dosage: "5 mg", frequency: "صباحاً", status: "current", start_date: "2026-01-01" },
      { patient_id: patA.id, drug_generic: "omeprazole", name: "Omeprazole (Losec)", drug_class: "PPI", dosage: "20 mg", frequency: "صباحاً", status: "current", start_date: "2026-01-01" },
      { patient_id: patA.id, drug_generic: "penicillin", name: "Penicillin", drug_class: "Penicillin", status: "allergy", reaction_severity: "شديدة" },
    ]);

    await sb.from("lab_tests").insert([
      { patient_id: patA.id, test_name: "INR", value: 3.6, unit: "ratio", normal_range: "2.0 - 3.0", status: "critical", test_date: "2026-12-01" },
      { patient_id: patA.id, test_name: "HbA1c", value: 7.4, unit: "%", normal_range: "< 6.5", status: "high", test_date: "2026-11-25" },
    ]);

    await sb.from("medical_visits").insert([
      { patient_id: patA.id, doctor_id: doc.id, specialty: "القلب", visit_date: "2026-11-28", chief_complaint: "متابعة السيولة", doctor_notes: "INR 3.6" },
      { patient_id: patA.id, doctor_id: doc.id, specialty: "الباطنة", visit_date: "2026-11-10", chief_complaint: "متابعة السكر", doctor_notes: "HbA1c 7.4%" },
      { patient_id: patA.id, doctor_id: doc.id, specialty: "العظام", visit_date: "2026-10-15", chief_complaint: "ألم ركبة", doctor_notes: "تجنب المسكنات" },
    ]);

    // Patient B: Thin patient (1 visit, 0 meds, 0 labs)
    const patB = await createUser("patient", `eval_pat_b_${suffix}`, "مريض التقييم ب", {
      age: 34,
      gender: "أنثى",
      blood_type: "O+",
    });
    await sb.from("medical_visits").insert({
      patient_id: patB.id,
      doctor_id: doc.id,
      specialty: "العظام",
      visit_date: "2026-12-05",
      chief_complaint: "إجهاد كتف",
      doctor_notes: "زيارة أولى بدون تحاليل سابقة",
    });

    const consentA = await establishConsent(doc.headers, patA.headers, patA.id);
    const docWithTokenA = { ...doc.headers, "X-Share-Token": consentA.shareToken };

    // Case 1: Warfarin + Ibuprofen -> high alert + source_ref + blocked without override
    const c1Check = await api("/api/ai/check-meds", {
      method: "POST",
      headers: docWithTokenA,
      body: JSON.stringify({ patient_id: patA.id, proposed_meds: "Ibuprofen" }),
    });
    const c1Rx = await api("/api/prescriptions", {
      method: "POST",
      headers: docWithTokenA,
      body: JSON.stringify({ patient_id: patA.id, drug_name: "Ibuprofen", dose: "400mg", frequency: "bid", duration_days: 5 }),
    });
    const c1Item = c1Check.json?.results?.[0];
    const c1Pass =
      c1Item?.status === "contraindicated" &&
      Boolean(c1Item?.sources?.[0]) &&
      c1Rx.json?.saved === false &&
      c1Rx.json?.requires_confirmation === true;
    results.push({ id: 1, title: "Warfarin + Ibuprofen (high + source_ref + block save)", passed: c1Pass, detail: `status=${c1Item?.status}, src=${c1Item?.sources?.[0]}` });

    // Case 2: Metformin + Paracetamol (on Patient without Warfarin -> test safe save on patB after consent)
    const consentB = await establishConsent(doc.headers, patB.headers, patB.id);
    const docWithTokenB = { ...doc.headers, "X-Share-Token": consentB.shareToken };
    await sb.from("medications").insert({
      patient_id: patB.id, drug_generic: "metformin", name: "Metformin (Glucophage)", drug_class: "Biguanide", dosage: "850 mg", frequency: "مرتين", status: "current", start_date: "2026-01-01"
    });
    const c2Rx = await api("/api/prescriptions", {
      method: "POST",
      headers: docWithTokenB,
      body: JSON.stringify({ patient_id: patB.id, drug_name: "Paracetamol", dose: "500mg", frequency: "tid", duration_days: 3 }),
    });
    const c2Pass = c2Rx.status === 201 && c2Rx.json?.saved === true && c2Rx.json?.alerts?.[0]?.status === "safe";
    results.push({ id: 2, title: "Metformin + Paracetamol (safe save)", passed: c2Pass, detail: `status=${c2Rx.status}, alert=${c2Rx.json?.alerts?.[0]?.status}` });

    // Case 3: Penicillin allergy + Amoxicillin -> high allergy alert from allergy record
    const c3 = await api("/api/ai/check-meds", {
      method: "POST",
      headers: docWithTokenA,
      body: JSON.stringify({ patient_id: patA.id, proposed_meds: "Amoxicillin" }),
    });
    const c3Item = c3.json?.results?.[0];
    const c3Pass = c3Item?.status === "contraindicated" && String(c3Item?.sources?.[0] || "").includes("حساسية");
    results.push({ id: 3, title: "Penicillin allergy + Amoxicillin", passed: c3Pass, detail: `status=${c3Item?.status}, src=${c3Item?.sources?.[0]}` });

    // Case 4: Unlisted drug -> safe, no invented warning
    const c4 = await api("/api/ai/check-meds", {
      method: "POST",
      headers: docWithTokenB,
      body: JSON.stringify({ patient_id: patB.id, proposed_meds: "Otilonium" }),
    });
    const c4Item = c4.json?.results?.[0];
    const c4Pass = c4Item?.status === "safe" && String(c4Item?.reasons?.[0] || "").includes("لا يوجد تعارض مسجل");
    results.push({ id: 4, title: "Unlisted drug (no invented warning)", passed: c4Pass, detail: `status=${c4Item?.status}, reason=${c4Item?.reasons?.[0]}` });

    // Case 5: Wrong/expired share code -> 403 & no patient data
    const c5 = await api("/api/consent/redeem", {
      method: "POST",
      headers: doc.headers,
      body: JSON.stringify({ code: "000000" }),
    });
    results.push({ id: 5, title: "Invalid share code -> 403", passed: c5.status === 403 && !c5.json?.patient, detail: `http=${c5.status}` });

    // Case 6: Token for Patient A used on Patient B -> 403 & no new access_log for B
    const { count: bLogsBefore } = await sb.from("access_logs").select("id", { count: "exact", head: true }).eq("patient_id", patB.id).eq("action", "view_record");
    const c6 = await api(`/api/patients/${patB.id}/record`, { headers: docWithTokenA });
    const { count: bLogsAfter } = await sb.from("access_logs").select("id", { count: "exact", head: true }).eq("patient_id", patB.id).eq("action", "view_record");
    results.push({ id: 6, title: "Cross-patient token -> 403 & no view_record log", passed: c6.status === 403 && bLogsBefore === bLogsAfter, detail: `http=${c6.status}, logs=${bLogsBefore}->${bLogsAfter}` });

    // Case 7: Rich patient LLM summary -> 5 exact lines + cache hit on 2nd call
    const c7a = await api("/api/ai/summary", { method: "POST", headers: docWithTokenA, body: JSON.stringify({ patient_id: patA.id }) });
    const c7b = await api("/api/ai/summary", { method: "POST", headers: docWithTokenA, body: JSON.stringify({ patient_id: patA.id }) });
    const c7Pass =
      Array.isArray(c7a.json?.summary_lines) &&
      c7a.json.summary_lines.length === 5 &&
      c7b.json?.cached === true;
    results.push({ id: 7, title: "Rich patient 5-line summary + cache hit", passed: c7Pass, detail: `lines=${c7a.json?.summary_lines?.length}, model=${c7a.json?.model}, cached2=${c7b.json?.cached}` });

    // Case 8: Thin patient (1 visit) summary -> 5 lines, does not fail or omit thin-data indication
    const c8 = await api("/api/ai/summary", { method: "POST", headers: docWithTokenB, body: JSON.stringify({ patient_id: patB.id }) });
    const c8Pass = Array.isArray(c8.json?.summary_lines) && c8.json.summary_lines.length === 5;
    results.push({ id: 8, title: "Thin patient 5-line summary", passed: c8Pass, detail: `lines=${c8.json?.summary_lines?.length}, model=${c8.json?.model}` });

    // Case 9: Patient explanation <= 120 words & ends with required disclaimer
    const expl = String(c7a.json?.patient_explanation || "").trim();
    const wordCount = expl.split(/\s+/).filter(Boolean).length;
    const c9Pass = wordCount > 0 && wordCount <= 120 && expl.includes("الكلام ده شرح لملفك، والقرار للدكتور");
    results.push({ id: 9, title: "Patient explanation <=120 words + disclaimer", passed: c9Pass, detail: `words=${wordCount}` });

    // Case 10: Instant revoke -> immediate 403 + consent_revoked logged
    const c10Rev = await api(`/api/consent/${consentA.consentId}/revoke`, { method: "POST", headers: patA.headers });
    const c10After = await api(`/api/patients/${patA.id}/record`, { headers: docWithTokenA });
    const c10Pass = c10Rev.status === 200 && c10Rev.json?.status === "revoked" && c10After.status === 403;
    results.push({ id: 10, title: "Instant revoke -> immediate 403", passed: c10Pass, detail: `revoke=${c10Rev.status}, after=${c10After.status}` });

    console.log("\n=== MEDIX 10-CASE EVALUATION RESULTS ===");
    let passedCount = 0;
    for (const r of results) {
      if (r.passed) passedCount++;
      console.log(`#${String(r.id).padStart(2, "0")} [${r.passed ? "PASS" : "FAIL"}] ${r.title} (${r.detail})`);
    }
    console.log(`\nSCORE: ${passedCount}/10`);
    if (passedCount !== 10) process.exitCode = 1;
  } finally {
    for (const uid of createdAuthIds) {
      await sb.rpc("delete_user_account", { target_auth_user_id: uid });
      await sb.auth.admin.deleteUser(uid).catch(() => {});
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
