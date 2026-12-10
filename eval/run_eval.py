"""
Medix — Task 5: Evaluation Runner (eval/run_eval.py)
بيقرأ الداتا الحقيقية بتاعة تاسك 6 من مجلد data/*.csv،
ويشغّل عليها api/ai.py (الملخص الـ 5 سطور + الكاش + الـ Fallback + شرح التعارض)،
ويحفظ النتيجة في eval/results.csv.
"""

import csv
import os
import sys
import time
from datetime import datetime

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT_DIR)

from api.ai import (
    generate_patient_summary,
    explain_interaction_for_patient,
    validate_summary_output,
    prepare_prompt_input,
    REQUIRED_ENDING,
)

DATA_DIR = os.path.join(ROOT_DIR, "data")
CACHE_TEST_DB = os.path.join(ROOT_DIR, "eval", "test_cache.db")


def _load_csv(name: str) -> list[dict]:
    path = os.path.join(DATA_DIR, name)
    with open(path, "r", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def _calc_age(dob_str: str) -> int:
    try:
        dob = datetime.strptime(dob_str.strip(), "%Y-%m-%d")
        return 2026 - dob.year
    except Exception:
        return 50


def load_all_patient_records_from_csv() -> dict[str, dict]:
    patients = _load_csv("patients.csv")
    visits = _load_csv("visits.csv")
    diagnoses = _load_csv("diagnoses.csv")
    meds = _load_csv("medications.csv")
    labs = _load_csv("labs.csv")

    records = {}
    for p in patients:
        pid = p["patient_id"]
        p_visits = [v for v in visits if v["patient_id"] == pid]
        p_visits.sort(key=lambda x: x.get("visit_date", ""), reverse=True)
        p_visit_ids = {v["visit_id"] for v in p_visits}

        p_diags = [
            d for d in diagnoses
            if d["visit_id"] in p_visit_ids and d.get("status", "active") == "active"
        ]
        # لو مفيش تشخيصات نشطة في جدول diagnoses، ناخد من chronic_conditions
        if not p_diags and p.get("chronic_conditions"):
            p_diags = [{"name": c.strip()} for c in p["chronic_conditions"].split(";") if c.strip()]

        p_meds = [
            m for m in meds
            if m["patient_id"] == pid and m.get("status", "current") == "current"
        ]
        p_labs = [l for l in labs if l["patient_id"] == pid]
        p_labs.sort(key=lambda x: x.get("taken_at", ""), reverse=True)

        allergies = [a.strip() for a in p.get("allergies", "").split(";") if a.strip()]

        records[pid] = {
            "patient": {
                "age": _calc_age(p.get("dob", "")),
                "sex": p.get("sex", "M"),
                "allergies": allergies,
            },
            "conditions": p_diags,
            "current_medications": p_meds,
            "last_labs": p_labs,
            "last_visits": p_visits,
        }
    return records


def test_patient_record(pid: str, record: dict) -> tuple[bool, str]:
    res = generate_patient_summary(pid, record, force=True, db_path=CACHE_TEST_DB)
    ok, errs = validate_summary_output(res, prepare_prompt_input(record))
    if not ok:
        return False, "; ".join(errs)

    t0 = time.time()
    cached_res = generate_patient_summary(pid, record, force=False, db_path=CACHE_TEST_DB)
    dt_ms = (time.time() - t0) * 1000
    if not cached_res.get("cached"):
        return False, "Cache miss on identical record"
    if dt_ms >= 300:
        return False, f"Cache too slow ({dt_ms:.1f}ms)"

    for _ in range(2):
        again = generate_patient_summary(pid, record, force=False, db_path=CACHE_TEST_DB)
        if again["summary_lines"] != res["summary_lines"]:
            return False, "Summary differed across 3 runs"

    return True, f"5 lines valid + 3x identical + cache {dt_ms:.1f}ms"


def main():
    if os.path.exists(CACHE_TEST_DB):
        os.remove(CACHE_TEST_DB)

    records = load_all_patient_records_from_csv()
    print(f"\n=== Medix Task 5: Testing on {len(records)} Real Task-6 Patients ===\n")

    passed_patients = 0
    for pid, rec in records.items():
        ok, detail = test_patient_record(pid, rec)
        status = "PASS" if ok else "FAIL"
        if ok:
            passed_patients += 1
        print(f"[{pid}] {status} | {detail}")

    # اختبار شرح التعارض للمريض (Case 9)
    exp = explain_interaction_for_patient(
        drug_a="ibuprofen",
        drug_b="warfarin",
        effect="نزيف في الجهاز الهضمي",
        severity="high",
    )
    case9_ok = len(exp.split()) <= 120 and exp.strip().endswith(REQUIRED_ENDING)
    print(f"[Case 9 Conflict Explanation] {'PASS' if case9_ok else 'FAIL'} | {len(exp.split())} words")

    # حفظ جدول eval/results.csv
    test_cases_path = os.path.join(ROOT_DIR, "eval", "test_cases.csv")
    results_path = os.path.join(ROOT_DIR, "eval", "results.csv")
    with open(test_cases_path, "r", encoding="utf-8") as f:
        cases = list(csv.DictReader(f))

    results = []
    for row in cases:
        cid = row["case_id"]
        if cid in ("7", "8"):
            status = "PASS" if passed_patients == len(records) else "FAIL"
            detail = f"Verified on all {len(records)} Task-6 CSV patients ({passed_patients}/{len(records)} passed)"
        elif cid == "9":
            status = "PASS" if case9_ok else "FAIL"
            detail = f"Simple Arabic ({len(exp.split())} words) + required ending"
        else:
            status = "PENDING_BACKEND"
            detail = "Waiting for Backend API integration (Task 1 & Task 2)"

        results.append({
            "case_id": cid,
            "category": row["category"],
            "expected_behavior": row["expected_behavior"],
            "actual_output": detail,
            "result": status,
        })

    with open(results_path, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=["case_id", "category", "expected_behavior", "actual_output", "result"],
        )
        writer.writeheader()
        writer.writerows(results)

    print(f"\nTask-6 Patients Passed: {passed_patients}/{len(records)} | Saved: eval/results.csv\n")


if __name__ == "__main__":
    main()
