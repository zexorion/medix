"use client";

import { DangerIcon, TickSquareIcon } from "@/components/icons";

export type ToastVariant = "success" | "error" | "warning" | "info";

export function Toast({
  variant = "info",
  message,
  actionLabel,
  onAction,
  onClose,
}: {
  variant?: ToastVariant;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onClose?: () => void;
}) {
  if (!message) return null;

  const styles: Record<ToastVariant, string> = {
    success: "border-ok/30 bg-emerald-50 text-ok",
    error: "border-danger/30 bg-red-50 text-danger",
    warning: "border-orange/30 bg-amber-50 text-orange",
    info: "border-line bg-signal-tint/60 text-ink",
  };

  return (
    <div
      role={variant === "error" || variant === "warning" ? "alert" : "status"}
      aria-live="polite"
      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm font-bold ${styles[variant]}`}
    >
      <div className="flex items-center gap-2">
        {variant === "success" ? (
          <TickSquareIcon className="shrink-0 text-ok" />
        ) : (
          <DangerIcon className="shrink-0" />
        )}
        <span>{message}</span>
      </div>
      <div className="flex items-center gap-2">
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="rounded-xl bg-ink px-3 py-1.5 text-xs font-bold text-white hover:bg-body"
          >
            {actionLabel}
          </button>
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق التنبيه"
            className="rounded-lg px-2 py-1 text-xs opacity-70 hover:opacity-100"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
}
