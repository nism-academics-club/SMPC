import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { StorageClient } from "@supabase/storage-js";
import { UserError } from "./errors";
import { MAX_UPLOAD_BYTES, UPLOAD_TYPES, type UploadKind } from "./uploads";

/**
 * Uploaded files. Vercel's disk is read-only and its functions accept at most
 * 4.5 MB per request, so in production the browser sends files straight to a
 * private Supabase Storage bucket with a one-time signed URL. The site serves
 * them at /uploads/<key>, which keeps the database free of provider URLs.
 *
 * Without Supabase keys, development (or any host with UPLOADS_DIR set) stores
 * files on the local disk instead.
 */
const BUCKET = "smpc-uploads";
const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};
const KEY = /^(members|meetings)\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/;

export type StoredFile = { body: ReadableStream<Uint8Array>; contentType: string };

function supabaseBucket() {
  const { SUPABASE_URL, SUPABASE_SECRET_KEY: key } = process.env;
  if (!SUPABASE_URL || !key) return null;
  const url = new URL("/storage/v1", SUPABASE_URL).href;
  return new StorageClient(url, { apikey: key, Authorization: `Bearer ${key}` }).from(BUCKET);
}

function localDir(): string | null {
  if (process.env.UPLOADS_DIR) return path.resolve(/* turbopackIgnore: true */ process.env.UPLOADS_DIR);
  return process.env.NODE_ENV === "production" ? null : path.join(/* turbopackIgnore: true */ process.cwd(), ".uploads");
}

export function uploadsConfigured(): boolean {
  return Boolean(supabaseBucket() ?? localDir());
}

export function isUploadKey(key: string): boolean {
  return KEY.test(key);
}

/** Reserves a key and returns where the browser should PUT the file. */
export async function createUpload(kind: UploadKind, contentType: string, size: number): Promise<{ uploadUrl: string; url: string }> {
  if (!UPLOAD_TYPES[kind].includes(contentType)) {
    throw new UserError(kind === "members" ? "Choose a JPEG, PNG or WebP photo." : "Choose a PDF file.");
  }
  if (size > MAX_UPLOAD_BYTES) throw new UserError("That file is over 20 MB. Choose a smaller one.");

  const key = `${kind}/${randomUUID()}.${EXTENSIONS[contentType]}`;
  const bucket = supabaseBucket();
  if (bucket) {
    const { data, error } = await bucket.createSignedUploadUrl(key);
    if (error) {
      console.error("[storage] could not sign an upload", error);
      throw new UserError("The file store refused the upload. Check SUPABASE_URL and SUPABASE_SECRET_KEY.");
    }
    return { uploadUrl: data.signedUrl, url: `/uploads/${key}` };
  }
  if (!localDir()) throw new UserError("Uploads aren't set up. Add SUPABASE_URL and SUPABASE_SECRET_KEY.");
  return { uploadUrl: `/api/admin/uploads/${key}`, url: `/uploads/${key}` };
}

/** Local disk only: receives the PUT that Supabase would get in production. */
export async function saveLocalUpload(key: string, data: Uint8Array): Promise<boolean> {
  const dir = localDir();
  if (supabaseBucket() || !dir || !isUploadKey(key)) return false;
  const file = path.join(/* turbopackIgnore: true */ dir, key);
  await mkdir(path.dirname(file), { recursive: true });
  // "wx": a key is written once, like a signed upload URL.
  await writeFile(file, data, { flag: "wx" });
  return true;
}

export async function readUpload(key: string): Promise<StoredFile | null> {
  if (!isUploadKey(key)) return null;
  const ext = key.split(".").at(-1);
  const contentType = Object.entries(EXTENSIONS).find(([, e]) => e === ext)![0];

  const bucket = supabaseBucket();
  if (bucket) {
    const { data, error } = await bucket.download(key).asStream();
    return error ? null : { body: data as ReadableStream<Uint8Array>, contentType };
  }
  const dir = localDir();
  if (!dir) return null;
  const file = path.join(/* turbopackIgnore: true */ dir, key);
  if (!(await stat(file).catch(() => null))) return null;
  return { body: Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array>, contentType };
}

/** Every uploaded file's key, for backups. Supabase only. */
export async function listUploads(): Promise<string[]> {
  const bucket = supabaseBucket();
  if (!bucket) throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY.");
  const keys: string[] = [];
  const limit = 100;
  for (const kind of Object.keys(UPLOAD_TYPES)) {
    for (let offset = 0; ; offset += limit) {
      const { data, error } = await bucket.list(kind, { limit, offset, sortBy: { column: "name", order: "asc" } });
      if (error) throw error;
      keys.push(...data.map((f) => `${kind}/${f.name}`).filter(isUploadKey));
      if (data.length < limit) break;
    }
  }
  return keys;
}

/** Puts a file from a backup back under its old key. Returns false when it is already there. */
export async function restoreUpload(key: string, data: Uint8Array): Promise<boolean> {
  const bucket = supabaseBucket();
  if (!bucket) throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY.");
  if (!isUploadKey(key)) throw new Error(`Unexpected file in the backup: ${key}`);
  const ext = key.split(".").at(-1);
  const contentType = Object.entries(EXTENSIONS).find(([, e]) => e === ext)![0];
  const { error } = await bucket.upload(key, data, { contentType, upsert: false });
  if (!error) return true;
  if ("statusCode" in error && String(error.statusCode) === "409") return false;
  throw error;
}

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));

function looksLike(contentType: string, b: Uint8Array): boolean {
  switch (contentType) {
    case "application/pdf":
      return ascii(b, 0, 5) === "%PDF-";
    case "image/jpeg":
      return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    case "image/png":
      return ascii(b, 1, 4) === "PNG";
    default:
      return ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP";
  }
}

/**
 * Checks that a newly uploaded file arrived and really is what its name says,
 * before a page starts pointing at it. Files bundled with the site pass as is.
 */
export async function assertUploaded(url: string): Promise<void> {
  if (!url.startsWith("/uploads/")) return;
  const file = await readUpload(url.slice("/uploads/".length));
  if (!file) throw new UserError("The uploaded file is missing. Upload it again.");
  const reader = file.body.getReader();
  let head = new Uint8Array();
  while (head.length < 12) {
    const { done, value } = await reader.read();
    if (done) break;
    head = new Uint8Array([...head, ...value.subarray(0, 12)]);
  }
  await reader.cancel();
  if (!looksLike(file.contentType, head)) {
    throw new UserError(file.contentType === "application/pdf" ? "That file isn't a valid PDF." : "That file isn't a valid photo.");
  }
}
