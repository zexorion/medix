"use client";

import { useMemo, useState } from "react";
import { LabTest } from "@/types/medix";

interface LabTrendsChartProps {
  labs: LabTest[];
}

interface ParsedRange {
  min?: number;
  max?: number;
}

function parseNormalRange(raw: string): ParsedRange {
  const s = (raw || "").trim();
  if (!s) return {};

  // Match "2.0 - 3.0" or "70-110"
  const rangeMatch = s.match(/(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)/);
  if (rangeMatch) {
    return { min: Number(rangeMatch[1]), max: Number(rangeMatch[2]) };
  }

  // Match "< 6.5" or "<= 200"
  const ltMatch = s.match(/^[<≤]\s*(\d+(?:\.\d+)?)/);
  if (ltMatch) {
    return { max: Number(ltMatch[1]) };
  }

  // Match "> 40" or ">= 60"
  const gtMatch = s.match(/^[>≥]\s*(\d+(?:\.\d+)?)/);
  if (gtMatch) {
    return { min: Number(gtMatch[1]) };
  }

  return {};
}

export function LabTrendsChart({ labs }: LabTrendsChartProps) {
  const grouped = useMemo(() => {
    const map = new Map<string, LabTest[]>();
    for (const l of labs) {
      const list = map.get(l.test_name) || [];
      list.push(l);
      map.set(l.test_name, list);
    }
    const entries = Array.from(map.entries()).map(([name, items]) => ({
      name,
      items: [...items].sort((a, b) => a.test_date.localeCompare(b.test_date)),
    }));
    entries.sort((a, b) => b.items.length - a.items.length);
    return entries;
  }, [labs]);

  const [selectedTest, setSelectedTest] = useState<string>("");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (grouped.length === 0) return null;

  const activeGroup =
    grouped.find((g) => g.name === selectedTest) || grouped[0];
  const points = activeGroup.items;
  const latest = points[points.length - 1];
  const parsedRange = parseNormalRange(latest.normal_range);

  // Chart dimensions
  const W = 640;
  const H = 220;
  const PAD_L = 46;
  const PAD_R = 20;
  const PAD_T = 20;
  const PAD_B = 34;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const numericValues = points.map((p) => p.value);
  if (parsedRange.min !== undefined) numericValues.push(parsedRange.min);
  if (parsedRange.max !== undefined) numericValues.push(parsedRange.max);

  const rawMin = Math.min(...numericValues);
  const rawMax = Math.max(...numericValues);
  const span = rawMax - rawMin || Math.max(Math.abs(rawMax) * 0.2, 1);
  const yMin = Math.max(0, rawMin - span * 0.15);
  const yMax = rawMax + span * 0.15;

  const toX = (idx: number) =>
    points.length === 1
      ? PAD_L + plotW / 2
      : PAD_L + (idx / (points.length - 1)) * plotW;

  const toY = (val: number) =>
    PAD_T + plotH - ((val - yMin) / (yMax - yMin || 1)) * plotH;

  const coords = points.map((p, i) => ({
    x: toX(i),
    y: toY(p.value),
    lab: p,
  }));

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(PAD_T + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(PAD_T + plotH).toFixed(1)} Z`
      : "";

  const activePoint = hoveredIdx !== null ? coords[hoveredIdx] : null;

  const bandTop =
    parsedRange.max !== undefined ? Math.max(PAD_T, toY(parsedRange.max)) : PAD_T;
  const bandBottom =
    parsedRange.min !== undefined
      ? Math.min(PAD_T + plotH, toY(parsedRange.min))
      : PAD_T + plotH;
  const hasRangeBand =
    parsedRange.min !== undefined || parsedRange.max !== undefined;

  return (
    <div className="mb-4 rounded-xl border border-line bg-bg-soft/70 p-3.5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-extrabold text-ink">
            مؤشر تغيّر التحاليل ({activeGroup.name})
          </div>
          <div className="text-[11px] text-muted">
            المعدل الطبيعي:{" "}
            <span dir="ltr" className="font-mono font-bold text-ink">
              {latest.normal_range || "غير محدد"}
            </span>{" "}
            {latest.unit ? `(${latest.unit})` : ""}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {grouped.map((g) => {
            const isSelected = g.name === activeGroup.name;
            return (
              <button
                key={g.name}
                type="button"
                onClick={() => {
                  setSelectedTest(g.name);
                  setHoveredIdx(null);
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  isSelected
                    ? "bg-ink text-white"
                    : "border border-line bg-surface text-body hover:bg-field"
                }`}
              >
                {g.name} ({g.items.length})
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative w-full overflow-hidden rounded-lg border border-line/60 bg-surface p-2">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-48 w-full select-none"
          role="img"
          aria-label={`رسم بياني لتغيّر نتائج ${activeGroup.name}`}
        >
          <defs>
            <linearGradient id="labTrendArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--signal)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--signal)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = PAD_T + t * plotH;
            const val = yMax - t * (yMax - yMin);
            return (
              <g key={t}>
                <line
                  x1={PAD_L}
                  y1={y}
                  x2={W - PAD_R}
                  y2={y}
                  stroke="var(--line)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <text
                  x={PAD_L - 6}
                  y={y + 3}
                  textAnchor="end"
                  fill="var(--muted)"
                  fontSize="10"
                >
                  {val.toFixed(val < 10 ? 1 : 0)}
                </text>
              </g>
            );
          })}

          {/* Normal Range Band */}
          {hasRangeBand && bandBottom > bandTop && (
            <rect
              x={PAD_L}
              y={bandTop}
              width={plotW}
              height={bandBottom - bandTop}
              fill="var(--signal-tint)"
              rx="4"
            />
          )}
          {parsedRange.max !== undefined && (
            <line
              x1={PAD_L}
              y1={toY(parsedRange.max)}
              x2={W - PAD_R}
              y2={toY(parsedRange.max)}
              stroke="var(--ok)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          )}
          {parsedRange.min !== undefined && (
            <line
              x1={PAD_L}
              y1={toY(parsedRange.min)}
              x2={W - PAD_R}
              y2={toY(parsedRange.min)}
              stroke="var(--ok)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          )}

          {/* Area & Line */}
          {areaPath && <path d={areaPath} fill="url(#labTrendArea)" />}
          {coords.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke="var(--signal-strong)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Data Points & X Labels */}
          {coords.map((c, i) => {
            const isDanger =
              c.lab.status === "critical" || c.lab.status === "high";
            const isLow = c.lab.status === "low";
            const pointColor = isDanger
              ? "var(--danger)"
              : isLow
                ? "var(--orange)"
                : "var(--signal-strong)";
            const isHovered = hoveredIdx === i;

            return (
              <g
                key={c.lab.id}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                {isDanger && (
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={isHovered ? 11 : 8}
                    fill="var(--danger)"
                    opacity="0.18"
                  />
                )}
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isHovered ? 6 : 4.5}
                  fill={pointColor}
                  stroke="var(--surface)"
                  strokeWidth="2"
                />
                <text
                  x={c.x}
                  y={H - 10}
                  textAnchor="middle"
                  fill="var(--muted)"
                  fontSize="10"
                >
                  {c.lab.test_date.slice(5)}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Tooltip */}
        {activePoint && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-field px-3 py-1.5 text-xs">
            <span className="font-bold text-ink">
              {activePoint.lab.test_date}:{" "}
              <span dir="ltr" className="font-mono">
                {activePoint.lab.value} {activePoint.lab.unit}
              </span>
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                activePoint.lab.status === "critical" ||
                activePoint.lab.status === "high"
                  ? "bg-red-100 text-danger"
                  : activePoint.lab.status === "normal"
                    ? "bg-emerald-100 text-ok"
                    : "bg-amber-100 text-orange"
              }`}
            >
              {activePoint.lab.status}
              {activePoint.lab.normal_range
                ? ` · الطبيعي: ${activePoint.lab.normal_range}`
                : ""}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
