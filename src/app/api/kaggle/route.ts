import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";

export async function GET() {
  const csvPath = path.join(process.cwd(), "data", "kaggle_heart_disease_benchmark.csv");
  if (!fs.existsSync(csvPath)) {
    return NextResponse.json({ headers: [], rows: [] });
  }
  const lines = fs
    .readFileSync(csvPath, "utf-8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return NextResponse.json({ headers: [], rows: [] });
  const headers = lines[0].split(",");
  const rows = lines.slice(1).map((line) => line.split(","));
  return NextResponse.json({ headers, rows });
}
