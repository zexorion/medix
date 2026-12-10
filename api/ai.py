"""
Medix — Task 5: LLM Summarizer, Patient Explainer, SHA-256 Cache & Fallback Engine
الملف ده مسؤول عن:
1. تلخيص ملف المريض في 5 سطور عربي قصيرة للدكتور (من البيانات الموجودة فقط).
2. شرح الحالة أو التعارض للمريض بكلام بسيط (<= 120 كلمة، وينتهي بجملة ثابتة).
3. الكاش بـ SHA-256 عشان السرعة وعدم تكرار استدعاء الـ API.
4. دالة الطوارئ fallback_summary() لو النت أو الـ API وقع وقت المناقشة.
"""

import hashlib
import json
import os
import re
import sqlite3
import time
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple
import urllib.request
import urllib.error

PROMPT_VERSION = "v1.1"
MAX_INPUT_MEDS = 10
MAX_INPUT_LABS = 8
MAX_INPUT_VISITS = 3
LLM_TIMEOUT_SECONDS = 15
LLM_TEMPERATURE = 0.1
MAX_OUTPUT_TOKENS = 350

REQUIRED_ENDING = "الكلام ده شرح لملفك، والقرار للدكتور"

SYSTEM_PROMPT = """You are a clinical summarizer inside an EMR. You do not diagnose and you do not give medical advice. You only restate facts that appear in the provided JSON.

Rules:
- Use ONLY the facts in the input. Never add a disease, drug, dose, or number that is not in the input.
- summary_lines: exactly 5 short lines, Arabic, each under 18 words, ordered:
  (1) age/sex + main chronic conditions
  (2) current medications count + names
  (3) notable abnormal labs with values
  (4) last visit reason and date
  (5) what a doctor should notice first (only from the data given).
- patient_explanation: Arabic, simple everyday words, max 120 words.
  No advice to stop or change any medicine.
  Must end with this exact sentence: الكلام ده شرح لملفك، والقرار للدكتور
- If the data is thin, say so in the relevant line instead of filling the gap.
- Return JSON only: {"summary_lines":[...5...], "patient_explanation":"..."}"""


def _load_env_file(env_path: str = ".env") -> None:
    """Loads key=value pairs from .env into os.environ if not already set."""
    if not os.path.exists(env_path):
        return
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k, v = k.strip(), v.strip().strip('"').strip("'")
            if k and v and k not in os.environ:
                os.environ[k] = v


def prepare_prompt_input(raw_record: Dict[str, Any]) -> Dict[str, Any]:
    """
    تجهيز المدخل المنظم للبرومبت (بحد أقصى 10 أدوية، 8 تحاليل، 3 زيارات)
    عشان حجم المدخل ميتعداش ~2500 توكن.
    """
    patient = raw_record.get("patient", {})
    conditions = raw_record.get("conditions", [])
    meds = raw_record.get("current_medications", [])[:MAX_INPUT_MEDS]
    labs = raw_record.get("last_labs", [])[:MAX_INPUT_LABS]
    visits = raw_record.get("last_visits", [])[:MAX_INPUT_VISITS]

    return {
        "patient": {
            "age": patient.get("age"),
            "sex": patient.get("sex"),
            "allergies": patient.get("allergies", []),
        },
        "conditions": conditions,
        "current_medications": meds,
        "last_labs": labs,
        "last_visits": visits,
    }


def compute_record_hash(prompt_input: Dict[str, Any]) -> str:
    """حساب بصمة SHA-256 للبيانات المنظمة للكاش."""
    canonical = json.dumps(prompt_input, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


# ==============================================================================
# طبقة الكاش (SQLite ai_summary table)
# ==============================================================================
def _ensure_cache_table(db_path: str) -> None:
    conn = sqlite3.connect(db_path)
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS ai_summary (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                patient_id TEXT NOT NULL,
                record_hash TEXT NOT NULL,
                model TEXT NOT NULL,
                prompt_version TEXT NOT NULL,
                summary_text TEXT NOT NULL,
                explanation_text TEXT NOT NULL,
                created_at TEXT NOT NULL,
                UNIQUE(patient_id, record_hash)
            )
            """
        )
        conn.commit()
    finally:
        conn.close()


def get_cached_summary(
    patient_id: str, record_hash: str, db_path: str = "medix_ai_cache.db"
) -> Optional[Dict[str, Any]]:
    if not os.path.exists(db_path):
        return None
    _ensure_cache_table(db_path)
    conn = sqlite3.connect(db_path)
    try:
        cur = conn.execute(
            """
            SELECT summary_text, explanation_text, model, created_at
            FROM ai_summary
            WHERE patient_id = ? AND record_hash = ?
            """,
            (str(patient_id), record_hash),
        )
        row = cur.fetchone()
        if not row:
            return None
        return {
            "summary_lines": json.loads(row[0]),
            "patient_explanation": row[1],
            "model": row[2],
            "generated_at": row[3],
            "cached": True,
        }
    finally:
        conn.close()


def save_cached_summary(
    patient_id: str,
    record_hash: str,
    model: str,
    summary_lines: List[str],
    explanation_text: str,
    db_path: str = "medix_ai_cache.db",
) -> str:
    _ensure_cache_table(db_path)
    now_iso = datetime.utcnow().isoformat() + "Z"
    conn = sqlite3.connect(db_path)
    try:
        conn.execute(
            """
            INSERT OR REPLACE INTO ai_summary
            (patient_id, record_hash, model, prompt_version, summary_text, explanation_text, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                str(patient_id),
                record_hash,
                model,
                PROMPT_VERSION,
                json.dumps(summary_lines, ensure_ascii=False),
                explanation_text,
                now_iso,
            ),
        )
        conn.commit()
    finally:
        conn.close()
    return now_iso


# ==============================================================================
# خطة الطوارئ (Fallback Summary) لو الـ API وقع أو المفتاح مش موجود
# ==============================================================================
def fallback_summary(prompt_input: Dict[str, Any]) -> Dict[str, Any]:
    """
    بتبني نفس الـ 5 سطور من الداتا بقوالب جاهزة بدون أي اختراع أرقام أو أدوية.
    """
    p = prompt_input.get("patient", {})
    age = p.get("age", "غير مسجل")
    sex_raw = str(p.get("sex", "")).upper()
    sex_ar = "ذكر" if sex_raw in ("M", "MALE", "ذكر") else "أنثى" if sex_raw in ("F", "FEMALE", "أنثى") else "غير محدد"
    allergies = p.get("allergies", [])

    conditions = prompt_input.get("conditions", [])
    cond_names = [c.get("name", str(c)) if isinstance(c, dict) else str(c) for c in conditions]
    cond_str = "، ".join(cond_names[:3]) if cond_names else "لا توجد أمراض مزمنة مسجلة"
    line1 = f"المريض {sex_ar} عمره {age} سنة، الحالات المسجلة: {cond_str}."

    meds = prompt_input.get("current_medications", [])
    med_names = [m.get("drug_name") or m.get("name") or str(m) for m in meds]
    if med_names:
        line2 = f"الأدوية الحالية ({len(med_names)}): {'، '.join(med_names[:4])}."
    else:
        line2 = "لا توجد أدوية حالية مسجلة في الملف."

    labs = prompt_input.get("last_labs", [])
    abnormal_labs = [
        f"{l.get('test_name', 'تحليل')} {l.get('value', '')} {l.get('unit', '')}".strip()
        for l in labs
        if isinstance(l, dict) and str(l.get("flag", "")).lower() in ("high", "low", "abnormal")
    ]
    if abnormal_labs:
        line3 = f"تحاليل غير طبيعية: {'، '.join(abnormal_labs[:2])}."
    elif labs:
        line3 = "التحاليل المسجلة ضمن الحدود الطبيعية."
    else:
        line3 = "بيانات التحاليل محدودة ولا توجد نتائج مسجلة."

    visits = prompt_input.get("last_visits", [])
    if visits:
        last_v = visits[0]
        v_reason = last_v.get("chief_complaint") or last_v.get("reason") or "متابعة"
        v_date = last_v.get("visit_date") or last_v.get("date") or "تاريخ غير مسجل"
        line4 = f"آخر زيارة: {v_reason} بتاريخ {v_date}."
    else:
        line4 = "بيانات الزيارات محدودة (لا توجد زيارات سابقة)."

    if allergies:
        alg_str = "، ".join([str(a) for a in allergies[:2]])
        line5 = f"تنبيه مهم: حساسية مسجلة من {alg_str}."
    elif abnormal_labs:
        line5 = f"أول ملاحظة للدكتور: متابعة {abnormal_labs[0]} مع الأدوية الحالية."
    elif len(visits) <= 1 and not meds:
        line5 = "ملف محدود البيانات، يفضل مراجعة التفاصيل مع المريض."
    else:
        line5 = f"أول ملاحظة: مراجعة الأدوية الحالية ({len(med_names)}) قبل أي وصفة جديدة."

    lines = [_trim_to_17_words(x) for x in [line1, line2, line3, line4, line5]]

    # بناء شرح مبسط للمريض من البيانات فقط
    exp_parts = [f"ملخص جاهز من بيانات الملف: حالتك المسجلة تشمل {cond_str}."]
    if med_names:
        exp_parts.append(f"تأخذ حالياً {len(med_names)} أدوية مسجلة في ملفك هي: {'، '.join(med_names[:4])}.")
    if allergies:
        exp_parts.append(f"مسجل لديك حساسية من: {'، '.join([str(a) for a in allergies[:2]])}.")
    if abnormal_labs:
        exp_parts.append(f"يوجد في آخر تحاليلك قراءة تحتاج متابعة ({abnormal_labs[0]}).")
    exp_parts.append(REQUIRED_ENDING)

    explanation = " ".join(exp_parts)
    return {
        "summary_lines": lines,
        "patient_explanation": explanation,
        "model": "fallback-template",
    }


def _trim_to_17_words(text: str) -> str:
    words = text.split()
    if len(words) <= 17:
        return text
    return " ".join(words[:17]).rstrip("،.") + "."


# ==============================================================================
# شرح تعارض دوائي للمريض (حالة الاختبار رقم 9)
# ==============================================================================
def explain_interaction_for_patient(
    drug_a: str, drug_b: str, effect: str, severity: str
) -> str:
    """
    يشرح للمريض تعارض الدواء بكلام عادي <= 120 كلمة، بدون نصيحة بوقف الدواء،
    وينتهي بجملة: الكلام ده شرح لملفك، والقرار للدكتور
    """
    sev_ar = {"high": "عالية", "medium": "متوسطة", "low": "بسيطة"}.get(
        str(severity).lower(), "مسجلة"
    )
    explanation = (
        f"ظهر تنبيه بدرجة خطورة {sev_ar} لأن الدواء الجديد ({drug_a}) "
        f"مذكور في المرجع الطبي أنه قد يتداخل مع دواء آخر في ملفك ({drug_b})، "
        f"وهذا التداخل قد يسبب: {effect}. "
        f"يرجى مناقشة هذا التنبيه مع طبيبك قبل البدء في أي دواء جديد. "
        f"{REQUIRED_ENDING}"
    )
    return explanation


# ==============================================================================
# استدعاء الـ LLM الحقيقي (Gemini / OpenAI) مع المهلة والحدود الصارمة
# ==============================================================================
def _call_gemini_api(prompt_input: Dict[str, Any], api_key: str, model: str) -> Dict[str, Any]:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    payload = {
        "contents": [
            {
                "parts": [
                    {
                        "text": f"{SYSTEM_PROMPT}\n\nUSER:\n{json.dumps(prompt_input, ensure_ascii=False)}"
                    }
                ]
            }
        ],
        "generationConfig": {
            "temperature": LLM_TEMPERATURE,
            "maxOutputTokens": MAX_OUTPUT_TOKENS,
            "responseMimeType": "application/json",
        },
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=LLM_TIMEOUT_SECONDS) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        text = data["candidates"][0]["content"]["parts"][0]["text"]
        return json.loads(text)


def _call_openai_api(prompt_input: Dict[str, Any], api_key: str, model: str = "gpt-4o-mini") -> Dict[str, Any]:
    url = "https://api.openai.com/v1/chat/completions"
    payload = {
        "model": model,
        "temperature": LLM_TEMPERATURE,
        "max_tokens": MAX_OUTPUT_TOKENS,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": json.dumps(prompt_input, ensure_ascii=False)},
        ],
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=LLM_TIMEOUT_SECONDS) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        text = data["choices"][0]["message"]["content"]
        return json.loads(text)


# ==============================================================================
# التحقق من جودة المخرجات ومنع الهلوسة (Validation Gate)
# ==============================================================================
FORBIDDEN_ADVICE_PATTERNS = [
    "أوقف الدواء",
    "اوقف الدواء",
    "وقف الدواء",
    "غير الجرعة",
    "غيّر الجرعة",
    "توقف عن تناول",
]


def validate_summary_output(
    output: Dict[str, Any], prompt_input: Dict[str, Any]
) -> Tuple[bool, List[str]]:
    """
    تتحقق إن المخرج يطابق شروط قسم 11 و 11.3:
    - 5 سطور بالظبط، كل سطر < 18 كلمة.
    - الشرح <= 120 كلمة وينتهي بالجملة الإلزامية.
    - مفيش نصيحة طبية محظورة.
    - مفيش أي رقم مخترع مش موجود في المدخل.
    """
    errors: List[str] = []
    lines = output.get("summary_lines", [])
    explanation = output.get("patient_explanation", "")

    if not isinstance(lines, list) or len(lines) != 5:
        errors.append(f"Expected exactly 5 summary_lines, got {len(lines) if isinstance(lines, list) else type(lines)}")
    else:
        for idx, line in enumerate(lines, 1):
            wc = len(str(line).split())
            if wc >= 18:
                errors.append(f"Line {idx} has {wc} words (must be < 18)")

    exp_words = len(str(explanation).split())
    if exp_words > 120:
        errors.append(f"patient_explanation has {exp_words} words (max 120)")

    if not str(explanation).strip().endswith(REQUIRED_ENDING):
        errors.append(f"patient_explanation must end with '{REQUIRED_ENDING}'")

    for pat in FORBIDDEN_ADVICE_PATTERNS:
        if pat in explanation or any(pat in str(l) for l in lines):
            errors.append(f"Forbidden medical advice found: '{pat}'")

    # التحقق من الأرقام: أي رقم كبير/قيمة يظهر في الملخص لازم يكون موجود في المدخل
    input_str = json.dumps(prompt_input, ensure_ascii=False)
    input_numbers = set(re.findall(r"\d+(?:\.\d+)?", input_str))
    # نسمح برقم عداد الأدوية (len(meds)) وبأرقام الـ 5 سطور فقط لو كانت مطابقة للمدخل
    meds_count = str(len(prompt_input.get("current_medications", [])))
    allowed_numbers = input_numbers | {meds_count, "1", "0"}

    output_text = " ".join(str(l) for l in lines)
    output_numbers = set(re.findall(r"\d+(?:\.\d+)?", output_text))
    hallucinated_nums = output_numbers - allowed_numbers
    if hallucinated_nums:
        errors.append(f"Hallucinated numbers not in input: {sorted(hallucinated_nums)}")

    return (len(errors) == 0), errors


# ==============================================================================
# الدالة الرئيسية التي يناديها POST /api/ai/summary
# ==============================================================================
def generate_patient_summary(
    patient_id: str,
    raw_record: Dict[str, Any],
    force: bool = False,
    db_path: str = "medix_ai_cache.db",
) -> Dict[str, Any]:
    """
    الدالة الموحدة لتوليد ملخص الـ 5 سطور وشرح المريض مع الكاش والـ Fallback.
    """
    _load_env_file()
    prompt_input = prepare_prompt_input(raw_record)
    record_hash = compute_record_hash(prompt_input)

    # 1. فحص الكاش أولاً (لو force=False)
    if not force:
        cached = get_cached_summary(patient_id, record_hash, db_path=db_path)
        if cached:
            return cached

    # 2. محاولة استدعاء الـ LLM لو المفتاح موجود في .env
    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    openai_key = os.environ.get("OPENAI_API_KEY", "").strip()
    model_name = os.environ.get("LLM_MODEL", "gemini-1.5-flash").strip()

    result: Optional[Dict[str, Any]] = None
    used_model = "fallback-template"

    if gemini_key:
        try:
            candidate = _call_gemini_api(prompt_input, gemini_key, model_name)
            ok, errs = validate_summary_output(candidate, prompt_input)
            if ok:
                result = candidate
                used_model = model_name
            else:
                print(f"[AI Warning] Gemini output failed validation: {errs}. Falling back.")
        except Exception as e:
            print(f"[AI Warning] Gemini API call failed: {e}. Using fallback.")
    elif openai_key:
        try:
            candidate = _call_openai_api(prompt_input, openai_key)
            ok, errs = validate_summary_output(candidate, prompt_input)
            if ok:
                result = candidate
                used_model = "gpt-4o-mini"
            else:
                print(f"[AI Warning] OpenAI output failed validation: {errs}. Falling back.")
        except Exception as e:
            print(f"[AI Warning] OpenAI API call failed: {e}. Using fallback.")

    # 3. لو مفيش مفتاح أو الـ API وقع -> نشغل الـ Fallback الجاهز فوراً
    if result is None:
        result = fallback_summary(prompt_input)
        used_model = "fallback-template"

    # 4. حفظ النتيجة في الكاش
    generated_at = save_cached_summary(
        patient_id=patient_id,
        record_hash=record_hash,
        model=used_model,
        summary_lines=result["summary_lines"],
        explanation_text=result["patient_explanation"],
        db_path=db_path,
    )

    return {
        "summary_lines": result["summary_lines"],
        "patient_explanation": result["patient_explanation"],
        "cached": False,
        "model": used_model,
        "generated_at": generated_at,
    }
