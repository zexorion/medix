"use client";

import { useEffect, useState } from "react";
import { ChartIcon, HomeIcon } from "@/components/icons";
import { MedixNav } from "@/components/MedixNav";

export default function KagglePage() {
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);

  useEffect(() => {
    fetch("/api/kaggle")
      .then((r) => r.json())
      .then((d) => {
        setHeaders(d.headers || []);
        setRows(d.rows || []);
      });
  }, []);

  return (
    <div className="min-h-screen bg-bg-soft pb-24">
      <MedixNav
        portalLabel="بيانات Kaggle المعيارية"
        dockBadge={rows.length}
        dockItems={[
          { id: "home", label: "الرئيسية", icon: <HomeIcon size="small" />, href: "/" },
          { id: "kaggle", label: "بيانات Kaggle", icon: <ChartIcon size="small" />, href: "/kaggle", active: true },
        ]}
      />

      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <h2 className="mb-3 text-lg font-bold text-ink">
            Kaggle UCI Heart Disease Benchmark ({rows.length} سجل)
          </h2>
          <table className="w-full border-collapse text-right text-sm">
            <thead>
              <tr className="bg-field text-ink">
                {headers.map((h) => (
                  <th key={h} className="border-b border-line px-3 py-2 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="hover:bg-bg-soft">
                  {r.map((cell, j) => (
                    <td key={j} className="border-b border-line px-3 py-2 text-body">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
