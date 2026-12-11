export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

export interface PhoneValidationResult extends ValidationResult {
  normalized?: string;
  country?: "EG" | "SA";
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  barClass: string;
}

/**
 * Validates full name (Arabic or English letters, optional Dr./د. title,
 * at least 2 words of >= 2 characters each, no digits or random symbols).
 */
export function validateFullName(fullName: string): ValidationResult {
  const trimmed = (fullName || "").trim();
  if (!trimmed) {
    return { isValid: false, error: "يرجى إدخال الاسم الكامل" };
  }

  if (!/^[\u0600-\u06FFa-zA-Z.\s]+$/.test(trimmed)) {
    return {
      isValid: false,
      error: "الاسم يجب أن يحتوي على حروف عربية أو إنجليزية فقط بدون أرقام أو رموز",
    };
  }

  const words = trimmed
    .replace(/^(د\.|د|dr\.?)\s+/i, "")
    .split(/\s+/)
    .filter(Boolean);

  if (words.length < 2) {
    return {
      isValid: false,
      error: "يرجى إدخال الاسم ثنائياً على الأقل (الاسم الأول والعائلة)",
    };
  }

  for (const word of words) {
    if (word.replace(/\./g, "").length < 2) {
      return {
        isValid: false,
        error: `الجزء "${word}" قصير جداً — كل اسم يجب أن يكون حرفين على الأقل`,
      };
    }
  }

  return { isValid: true };
}

/**
 * Validates Egyptian (010/011/012/015 — 11 digits) and Saudi (05 — 10 digits)
 * mobile numbers, supporting +20 / +966 prefixes and optional leading 0.
 */
export function validatePhone(
  phone: string,
  preferredCountry?: "EG" | "SA"
): PhoneValidationResult {
  const trimmed = (phone || "").trim();
  if (!trimmed) {
    return { isValid: false, error: "يرجى إدخال رقم الموبايل" };
  }

  let digits = trimmed.replace(/\D/g, "");
  if (!digits) {
    return { isValid: false, error: "رقم الموبايل غير صالح" };
  }

  let country: "EG" | "SA" = preferredCountry || "EG";
  if (!preferredCountry) {
    if (digits.startsWith("966") || digits.startsWith("05") || (digits.length === 9 && digits.startsWith("5"))) {
      country = "SA";
    } else if (digits.startsWith("20") || digits.startsWith("01") || (digits.length === 10 && digits.startsWith("1"))) {
      country = "EG";
    }
  }

  if (country === "EG") {
    if (digits.startsWith("20") && digits.length > 10) {
      digits = digits.slice(2);
    }
    if (digits.length === 10 && /^1[0125]/.test(digits)) {
      digits = `0${digits}`;
    }
    if (digits.length !== 11 || !/^01[0125]/.test(digits)) {
      return {
        isValid: false,
        error: "أدخل رقم موبايل مصري صحيح (11 رقم يبدأ بـ 010/011/012/015)",
      };
    }
    return { isValid: true, normalized: digits, country: "EG" };
  }

  if (digits.startsWith("966") && digits.length > 9) {
    digits = digits.slice(3);
  }
  if (digits.length === 9 && digits.startsWith("5")) {
    digits = `0${digits}`;
  }
  if (digits.length !== 10 || !/^05/.test(digits)) {
    return {
      isValid: false,
      error: "أدخل رقم جوال سعودي صحيح (10 أرقام يبدأ بـ 05)",
    };
  }
  return { isValid: true, normalized: digits, country: "SA" };
}

/**
 * Validates username: English letters, numbers, underscore, dot, or hyphen (3-20 chars).
 */
export function validateUsername(username: string): ValidationResult {
  const trimmed = (username || "").trim();
  if (!trimmed) {
    return { isValid: false, error: "يرجى إدخال اسم المستخدم" };
  }
  if (/[\u0600-\u06FF]/.test(trimmed)) {
    return {
      isValid: false,
      error: "اسم المستخدم يجب أن يكون بحروف إنجليزية وأرقام فقط",
    };
  }
  if (/\s/.test(trimmed)) {
    return { isValid: false, error: "اسم المستخدم لا يمكن أن يحتوي على مسافات" };
  }
  if (trimmed.length < 3) {
    return { isValid: false, error: "اسم المستخدم قصير جداً (3 أحرف على الأقل)" };
  }
  if (trimmed.length > 20) {
    return { isValid: false, error: "اسم المستخدم طويل جداً (20 حرفاً كحد أقصى)" };
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return {
      isValid: false,
      error: "يُسمح بالحروف الإنجليزية والأرقام و _ و . و - فقط",
    };
  }
  return { isValid: true };
}

export function validatePassword(password: string): ValidationResult {
  if (!password || password.length < 6) {
    return { isValid: false, error: "كلمة المرور يجب ألا تقل عن 6 أحرف" };
  }
  if (!/^[A-Za-z0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~ ]+$/.test(password)) {
    return {
      isValid: false,
      error: "كلمة المرور يجب أن تحتوي على حروف إنجليزية وأرقام ورموز فقط",
    };
  }
  return { isValid: true };
}

export function getPasswordStrength(password: string): PasswordStrength {
  if (!password) return { score: 0, label: "", barClass: "bg-line" };
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;
  const clamped = Math.min(4, Math.max(1, score)) as 1 | 2 | 3 | 4;

  const map: Record<1 | 2 | 3 | 4, { label: string; barClass: string }> = {
    1: { label: "ضعيفة", barClass: "bg-danger" },
    2: { label: "متوسطة", barClass: "bg-orange" },
    3: { label: "جيدة", barClass: "bg-signal" },
    4: { label: "قوية", barClass: "bg-ok" },
  };
  return { score: clamped, ...map[clamped] };
}
