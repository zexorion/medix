import {
  ALLERGY_CROSS_REACTIVITY,
  DDI_RULES,
  identifyDrug,
  LAB_RULES,
} from "./clinical-kb";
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

export function checkProposedMedications(
  record: PatientFullRecord,
  proposedMeds: string[]
): DrugSafetyResponse {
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

    const [drugName, drugClass] = identifyDrug(medText);
    let status: DrugSafetyItem["status"] = "safe";
    const reasons: string[] = [];
    const alternatives: string[] = [];

    const escalate = (
      newStatus: DrugSafetyItem["status"],
      reason: string,
      alts: string[] = []
    ) => {
      if (RANK[newStatus] > RANK[status]) status = newStatus;
      if (!reasons.includes(reason)) reasons.push(reason);
      for (const a of alts) {
        if (!alternatives.includes(a)) alternatives.push(a);
      }
    };

    // Layer 1: Direct & Cross-Reactivity Allergy
    for (const al of record.allergies) {
      const [alName, alClass] = identifyDrug(al.name, al.drug_class);
      if (
        alName.toLowerCase().includes(drugName.toLowerCase()) ||
        drugName.toLowerCase().includes(alName.toLowerCase())
      ) {
        escalate("contraindicated", `حساسية مباشرة مسجلة ضد ${al.name}.`, [
          "اختيار بديل من عائلة دوائية مختلفة",
        ]);
      }
      for (const rule of ALLERGY_CROSS_REACTIVITY[alClass] || []) {
        if (drugClass === rule.target_class) {
          escalate(rule.status, rule.reason, rule.alternatives);
        }
      }
    }

    // Layer 2: Drug-Drug Interactions
    for (const cm of record.current_medications) {
      const [cmName, cmClass] = identifyDrug(cm.name, cm.drug_class);
      for (const rule of DDI_RULES) {
        if (
          (drugClass === rule.a && cmClass === rule.b) ||
          (drugClass === rule.b && cmClass === rule.a)
        ) {
          escalate(rule.status, `تداخل مع ${cmName}: ${rule.reason}`, rule.alternatives);
        }
      }
    }

    // Layer 3: Lab Conflicts
    for (const rule of LAB_RULES) {
      if (drugClass !== rule.target_class) continue;
      const lab = latestLabs.get(rule.test);
      if (!lab) continue;
      if (Number(lab.value) >= rule.threshold) {
        escalate(
          rule.status,
          `${rule.reason} (القيمة المسجلة: ${lab.value} ${lab.unit})`,
          rule.alternatives
        );
      }
    }

    if (!reasons.length) {
      reasons.push("لا توجد حساسيات متقاطعة أو تداخلات دوائية أو تعارضات مع التحاليل الحالية.");
    }

    overallRank = Math.max(overallRank, RANK[status]);
    results.push({
      drug_name: drugName,
      drug_class: drugClass,
      status,
      badge: BADGE[status],
      reasons,
      alternatives,
    });
  }

  const invRank: Record<number, DrugSafetyResponse["overall_status"]> = {
    0: "safe",
    1: "caution",
    2: "contraindicated",
  };

  return {
    engine: "builtin-hybrid-cardio-ai",
    overall_status: invRank[overallRank] || "safe",
    results,
  };
}
