import {
  ALLERGY_CROSS_REACTIVITY,
  DDI_RULES,
  identifyDrug,
  LAB_RULES,
} from "./clinical-kb";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { DrugSafetyItem, DrugSafetyResponse, LabTest, PatientFullRecord } from "@/types/medix";

const RANK: Record<DrugSafetyItem["status"], number> = {
  safe: 0,
  caution: 1,
  contraindicated: 2,
};

const BADGE: Record<DrugSafetyItem["status"], DrugSafetyItem["badge"]> = {
  safe: "🟢",
  caution: "🟡",
  contraindicated: "🔴",
};

interface DbDrugRow {
  name: string;
  generic_name: string;
  drug_class: string;
}

interface DbInteractionRow {
  drug_a: string;
  drug_b: string;
  severity: "high" | "medium" | "low";
  effect: string;
  management: string;
  source_ref: string;
}

function resolveGenericName(
  rawName: string,
  explicitGeneric: string | undefined,
  dbDrugs: DbDrugRow[]
): { generic: string; displayName: string; drugClass: string } {
  const cleaned = (rawName || "").trim();
  const low = cleaned.toLowerCase();

  if (explicitGeneric) {
    const g = explicitGeneric.trim().toLowerCase();
    const matched = dbDrugs.find((d) => d.generic_name === g);
    if (matched) {
      return { generic: matched.generic_name, displayName: cleaned || matched.name, drugClass: matched.drug_class };
    }
  }

  for (const d of dbDrugs) {
    if (
      low === d.generic_name ||
      low.includes(d.generic_name) ||
      d.name.toLowerCase().includes(low)
    ) {
      return { generic: d.generic_name, displayName: cleaned || d.name, drugClass: d.drug_class };
    }
  }

  const [canonical, kbClass] = identifyDrug(cleaned);
  const firstWord = canonical.split(/[\s(]+/)[0].toLowerCase();
  const matchedKb = dbDrugs.find((d) => d.generic_name === firstWord);
  if (matchedKb) {
    return { generic: matchedKb.generic_name, displayName: cleaned || matchedKb.name, drugClass: matchedKb.drug_class || kbClass };
  }

  return { generic: firstWord || low, displayName: cleaned || canonical, drugClass: kbClass };
}

/**
 * Deterministic 3-layer medication safety checker backed by Supabase `drugs` &
 * `drug_interactions` tables (with `source_ref` citations), patient allergies, and labs.
 */
export async function checkProposedMedicationsFromDb(
  record: PatientFullRecord,
  proposedMeds: string[]
): Promise<DrugSafetyResponse> {
  const admin = createSupabaseAdminClient();
  const [drugsRes, interactionsRes] = await Promise.all([
    admin.from("drugs").select("name, generic_name, drug_class"),
    admin.from("drug_interactions").select("drug_a, drug_b, severity, effect, management, source_ref"),
  ]);

  const dbDrugs = (drugsRes.data || []) as DbDrugRow[];
  const dbInteractions = (interactionsRes.data || []) as DbInteractionRow[];

  const pairMap = new Map<string, DbInteractionRow>();
  for (const row of dbInteractions) {
    pairMap.set(`${row.drug_a}::${row.drug_b}`, row);
  }

  const latestLabs = new Map<string, LabTest>();
  const sortedLabs = [...record.lab_tests].sort((a, b) =>
    a.test_date === b.test_date ? a.id - b.id : a.test_date.localeCompare(b.test_date)
  );
  for (const lab of sortedLabs) {
    latestLabs.set(lab.test_name.trim().toLowerCase(), lab);
  }

  const results: DrugSafetyItem[] = [];
  let overallRank = 0;

  for (const raw of proposedMeds) {
    const medText = (raw || "").trim();
    if (!medText) continue;

    const resolved = resolveGenericName(medText, undefined, dbDrugs);
    let status: DrugSafetyItem["status"] = "safe";
    let maxSeverity: "high" | "medium" | "low" | undefined;
    const reasons: string[] = [];
    const alternatives: string[] = [];
    const sources: string[] = [];
    const managements: string[] = [];

    const escalate = (
      newStatus: DrugSafetyItem["status"],
      reason: string,
      opts: { alts?: string[]; source?: string; management?: string; severity?: "high" | "medium" | "low" } = {}
    ) => {
      if (RANK[newStatus] > RANK[status]) status = newStatus;
      if (opts.severity === "high" || (!maxSeverity && opts.severity)) {
        maxSeverity = opts.severity;
      } else if (opts.severity === "medium" && maxSeverity !== "high") {
        maxSeverity = "medium";
      }
      if (!reasons.includes(reason)) reasons.push(reason);
      for (const a of opts.alts || []) {
        if (!alternatives.includes(a)) alternatives.push(a);
      }
      if (opts.source && !sources.includes(opts.source)) sources.push(opts.source);
      if (opts.management && !managements.includes(opts.management)) managements.push(opts.management);
    };

    // Layer 1: Direct & Cross-Reactivity Allergy
    for (const al of record.allergies) {
      const [alName, alClass] = identifyDrug(al.name, al.drug_class);
      if (
        alName.toLowerCase().includes(resolved.generic) ||
        resolved.generic.includes(alName.toLowerCase()) ||
        resolved.displayName.toLowerCase().includes(alName.toLowerCase())
      ) {
        escalate("contraindicated", `حساسية مباشرة مسجلة ضد ${al.name}.`, {
          alts: ["اختيار بديل من عائلة دوائية مختلفة"],
          source: "سجل حساسية المريض",
          severity: "high",
        });
      }
      for (const rule of ALLERGY_CROSS_REACTIVITY[alClass] || []) {
        if (resolved.drugClass === rule.target_class) {
          escalate(rule.status, rule.reason, {
            alts: rule.alternatives,
            source: "سجل حساسية المريض (تفاعل متقاطع)",
            severity: rule.status === "contraindicated" ? "high" : "medium",
          });
        }
      }
    }

    // Layer 2: Referenced Drug-Drug Interactions from PostgreSQL `drug_interactions`
    for (const cm of record.current_medications) {
      const cmResolved = resolveGenericName(
        cm.name,
        (cm as { drug_generic?: string }).drug_generic,
        dbDrugs
      );
      if (cmResolved.generic === resolved.generic) continue;

      const [a, b] = [resolved.generic, cmResolved.generic].sort();
      const dbRow = pairMap.get(`${a}::${b}`);
      if (dbRow) {
        const mappedStatus: DrugSafetyItem["status"] =
          dbRow.severity === "high" ? "contraindicated" : "caution";
        escalate(
          mappedStatus,
          `تداخل (${dbRow.severity.toUpperCase()}) مع ${cm.name}: ${dbRow.effect}`,
          {
            source: dbRow.source_ref,
            management: dbRow.management,
            alts: dbRow.management ? [dbRow.management] : [],
            severity: dbRow.severity,
          }
        );
      } else {
        // Fallback to class-level rule only if pair isn't in DB table
        for (const rule of DDI_RULES) {
          if (
            (resolved.drugClass === rule.a && cmResolved.drugClass === rule.b) ||
            (resolved.drugClass === rule.b && cmResolved.drugClass === rule.a)
          ) {
            escalate(rule.status, `تداخل مع ${cm.name}: ${rule.reason}`, {
              alts: rule.alternatives,
              source: "قاعدة التداخلات الدوائية السريرية",
              severity: rule.status === "contraindicated" ? "high" : "medium",
            });
          }
        }
      }
    }

    // Layer 3: Lab Conflicts
    for (const rule of LAB_RULES) {
      if (resolved.drugClass !== rule.target_class) continue;
      const lab = latestLabs.get(rule.test);
      if (!lab) continue;
      if (Number(lab.value) >= rule.threshold) {
        escalate(
          rule.status,
          `${rule.reason} (القيمة المسجلة: ${lab.value} ${lab.unit})`,
          {
            alts: rule.alternatives,
            source: `تحاليل المريض (${lab.test_name} بتاريخ ${lab.test_date})`,
            severity: rule.status === "contraindicated" ? "high" : "medium",
          }
        );
      }
    }

    if (!reasons.length) {
      reasons.push("لا يوجد تعارض مسجل في المرجع أو مع حساسيات وتحاليل المريض.");
      sources.push("جدول التفاعلات المرجعي (لا يوجد تعارض مسجل)");
    }

    overallRank = Math.max(overallRank, RANK[status]);
    results.push({
      drug_name: resolved.displayName,
      generic_name: resolved.generic,
      drug_class: resolved.drugClass,
      status,
      severity: maxSeverity,
      badge: BADGE[status],
      reasons,
      alternatives,
      sources,
      management: managements.join("؛ ") || undefined,
    });
  }

  const invRank: Record<number, DrugSafetyResponse["overall_status"]> = {
    0: "safe",
    1: "caution",
    2: "contraindicated",
  };

  return {
    engine: "medix-deterministic-db-ddi",
    overall_status: invRank[overallRank],
    results,
  };
}

/** Synchronous compatibility helper if needed without DB. */
export function checkProposedMedications(
  record: PatientFullRecord,
  proposedMeds: string[]
): DrugSafetyResponse {
  const results: DrugSafetyItem[] = proposedMeds
    .map((m) => m.trim())
    .filter(Boolean)
    .map((med) => {
      const [drugName, drugClass] = identifyDrug(med);
      return {
        drug_name: drugName,
        drug_class: drugClass,
        status: "safe" as const,
        badge: "🟢" as const,
        reasons: ["يرجى استخدام الفحص المتصل بقاعدة البيانات."],
        alternatives: [],
      };
    });
  return {
    engine: "medix-sync-stub",
    overall_status: "safe",
    results,
  };
}
