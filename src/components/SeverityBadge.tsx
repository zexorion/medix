"use client";

export type SeverityLevel = "high" | "medium" | "low" | "contraindicated" | "caution" | "safe";

const SEVERITY_STYLES: Record<SeverityLevel, { bg: string; text: string; label: string }> = {
  high: { bg: "bg-red-100 border-danger/30", text: "text-danger", label: "خطورة عالية" },
  contraindicated: { bg: "bg-red-100 border-danger/30", text: "text-danger", label: "ممنوع / تعارض خطير" },
  medium: { bg: "bg-amber-100 border-orange/30", text: "text-orange", label: "خطورة متوسطة" },
  caution: { bg: "bg-amber-100 border-orange/30", text: "text-orange", label: "يحتاج حذر" },
  low: { bg: "bg-sky-100 border-sky-300", text: "text-sky-800", label: "خطورة منخفضة" },
  safe: { bg: "bg-emerald-100 border-ok/30", text: "text-ok", label: "آمن / لا تعارض" },
};

export function SeverityBadge({
  level,
  label,
  className = "",
}: {
  level: SeverityLevel;
  label?: string;
  className?: string;
}) {
  const style = SEVERITY_STYLES[level] || SEVERITY_STYLES.low;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${style.bg} ${style.text} ${className}`}
    >
      {label || style.label}
    </span>
  );
}

export function ConsentStatusBadge({ status }: { status?: "none" | "pending" | "active" }) {
  if (status === "active") {
    return (
      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-ok">
        سارية
      </span>
    );
  }
  if (status === "pending") {
    return (
      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-orange">
        مطلوبة (قيد الانتظار)
      </span>
    );
  }
  return (
    <span className="rounded-full bg-field px-2.5 py-0.5 text-xs font-bold text-muted">
      مفيش
    </span>
  );
}
