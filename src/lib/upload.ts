import fs from "fs";
import path from "path";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

const STORAGE_BUCKET = "medix-uploads";

/**
 * Persist an uploaded File to Supabase Storage (`medix-uploads`) when configured,
 * or fall back to local `public/uploads/<folder>/` in unconfigured local dev.
 */
export async function saveUploadedFile(
  file: File,
  folder: string,
  ownerId = "anonymous"
): Promise<string> {
  const ext = path.extname(file.name || ".png") || ".png";
  const safeName = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const objectPath = `${ownerId}/${folder}/${safeName}`;
    const { error } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(objectPath, bytes, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });
    if (error) {
      throw new Error(`Supabase Storage upload failed: ${error.message}`);
    }
    const { data: signed, error: signErr } = await supabase.storage
      .from(STORAGE_BUCKET)
      .createSignedUrl(objectPath, 60 * 60 * 24 * 7);
    if (signErr || !signed?.signedUrl) {
      return `storage://${STORAGE_BUCKET}/${objectPath}`;
    }
    return signed.signedUrl;
  }

  if (process.env.VERCEL) {
    throw new Error(
      "Supabase Storage is required for file uploads in Vercel production."
    );
  }

  const dir = path.join(process.cwd(), "public", "uploads", folder);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, safeName), bytes);
  return `/uploads/${folder}/${safeName}`;
}
