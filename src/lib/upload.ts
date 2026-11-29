import fs from "fs";
import path from "path";
import crypto from "crypto";

/** Persist an uploaded File under `public/uploads/<folder>/` and return its public URL path. */
export async function saveUploadedFile(file: File, folder: string): Promise<string> {
  const dir = path.join(process.cwd(), "public", "uploads", folder);
  fs.mkdirSync(dir, { recursive: true });
  const ext = path.extname(file.name || ".png") || ".png";
  const safeName = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(path.join(dir, safeName), bytes);
  return `/uploads/${folder}/${safeName}`;
}
