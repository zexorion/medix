"use client";

import { useState } from "react";
import { validatePhone } from "@/lib/validation";

export type CountryCode = "EG" | "SA";

interface CountryConfig {
  code: CountryCode;
  name: string;
  dial: string;
  placeholder: string;
}

const COUNTRIES: CountryConfig[] = [
  { code: "EG", name: "مصر", dial: "+20", placeholder: "010 1234 5678" },
  { code: "SA", name: "السعودية", dial: "+966", placeholder: "050 123 4567" },
];

function CountryFlag({ code }: { code: CountryCode }) {
  if (code === "EG") {
    return (
      <svg viewBox="0 0 3 2" className="h-3.5 w-5 shrink-0 rounded-[2px] border border-white/10" aria-hidden="true">
        <rect width="3" height="2" fill="#fff" />
        <rect width="3" height="0.67" y="0" fill="#ce1126" />
        <rect width="3" height="0.67" y="1.33" fill="#000" />
        <circle cx="1.5" cy="1" r="0.18" fill="#c09300" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 3 2" className="h-3.5 w-5 shrink-0 rounded-[2px] border border-white/10" aria-hidden="true">
      <rect width="3" height="2" fill="#006c35" />
      <rect x="0.7" y="1.35" width="1.6" height="0.12" rx="0.06" fill="#fff" />
      <rect x="0.85" y="0.7" width="1.3" height="0.22" rx="0.1" fill="#fff" />
    </svg>
  );
}

function formatPhoneNumber(raw: string, countryCode: CountryCode): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (countryCode === "EG") {
    const d = digits.slice(0, 11);
    if (d.length <= 3) return d;
    if (d.length <= 7) return `${d.slice(0, 3)} ${d.slice(3)}`;
    return `${d.slice(0, 3)} ${d.slice(3, 7)} ${d.slice(7)}`;
  }
  const d = digits.slice(0, 10);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)} ${d.slice(3)}`;
  return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
}

interface PhoneInputProps {
  value: string;
  onChange: (rawDigits: string, country: CountryCode) => void;
  error?: boolean;
}

export function PhoneInput({ value, onChange, error = false }: PhoneInputProps) {
  const [country, setCountry] = useState<CountryCode>("EG");
  const [open, setOpen] = useState(false);

  const selected = COUNTRIES.find((c) => c.code === country) || COUNTRIES[0];
  const formatted = formatPhoneNumber(value, country);
  const check = value.length > 0 ? validatePhone(value, country) : { isValid: false };

  return (
    <div
      dir="ltr"
      className={`relative flex items-center rounded-xl bg-field transition-all focus-within:ring-2 focus-within:ring-signal-strong/30 ${
        error ? "ring-2 ring-danger/50" : ""
      }`}
    >
      {/* Country Selector */}
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="اختر الدولة"
          className="flex h-full items-center gap-1.5 border-r border-line/60 px-3 py-3 text-xs font-bold text-ink transition-colors hover:text-signal-strong"
        >
          <CountryFlag code={selected.code} />
          <span className="font-mono">{selected.dial}</span>
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5 text-muted" aria-hidden="true">
            <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
          </svg>
        </button>

        {open && (
          <div className="absolute top-full left-0 z-30 mt-1.5 w-36 overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-lg">
            {COUNTRIES.map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => {
                  setCountry(c.code);
                  setOpen(false);
                  onChange(value, c.code);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
                  c.code === country ? "bg-field text-ink" : "text-body hover:bg-field/60"
                }`}
              >
                <span className="flex items-center gap-2">
                  <CountryFlag code={c.code} />
                  <span>{c.name}</span>
                </span>
                <span className="font-mono text-[11px] text-muted">{c.dial}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Formatted Numeric Input */}
      <input
        id="phone"
        type="tel"
        inputMode="numeric"
        dir="ltr"
        aria-label="رقم الموبايل"
        value={formatted}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "");
          onChange(digits, country);
        }}
        placeholder={selected.placeholder}
        className="min-w-0 flex-1 bg-transparent px-3 py-3 text-left font-mono text-sm text-ink outline-none placeholder:text-muted/70"
      />

      {/* Live Valid Indicator */}
      {value.length > 0 && (
        <span className="pl-3 pr-2.5" aria-hidden="true">
          {check.isValid ? (
            <span className="block h-2 w-2 rounded-full bg-ok" />
          ) : (
            <span className="block h-2 w-2 rounded-full bg-danger/70" />
          )}
        </span>
      )}
    </div>
  );
}
