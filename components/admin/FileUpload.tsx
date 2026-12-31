"use client";

import Image from "next/image";
import { useId, useState } from "react";
import { createUploadAction } from "@/app/admin/actions";
import { UPLOAD_TYPES, type UploadKind } from "@/lib/uploads";

const PHOTO_MAX_SIDE = 1200;

/**
 * Shrinks a photo and re-encodes it as JPEG. Besides the size, this drops the
 * camera's hidden metadata, which on phones includes where it was taken.
 */
async function preparePhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("That photo couldn't be read. Try a JPEG or PNG.");
  const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
  if (!blob) throw new Error("That photo couldn't be read. Try a JPEG or PNG.");
  return blob;
}

async function upload(kind: UploadKind, file: File): Promise<string> {
  const body = kind === "members" ? await preparePhoto(file) : file;
  const res = await createUploadAction(kind, body.type, body.size);
  if (!res.ok) throw new Error(res.error);
  const put = await fetch(res.data.uploadUrl, { method: "PUT", headers: { "Content-Type": body.type }, body });
  if (!put.ok) throw new Error(`The upload failed (${put.status}). Try again.`);
  return res.data.url;
}

/** Picks a file, uploads it straight away and reports its address on the site. */
export function FileUpload({ kind, label, value, onChange, onBusy }: {
  kind: UploadKind;
  label: string;
  value?: string;
  onChange: (url: string, fileName: string) => void;
  onBusy?: (busy: boolean) => void;
}) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setBusy(true);
    onBusy?.(true);
    setError(undefined);
    try {
      onChange(await upload(kind, file), file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The upload failed. Try again.");
    } finally {
      input.value = "";
      setBusy(false);
      onBusy?.(false);
    }
  }

  return (
    <div className="flex items-center gap-4">
      {kind === "members" && (
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-fg/10">
          {value && <Image src={value} alt="" fill sizes="80px" className="object-cover object-[center_15%]" />}
        </div>
      )}
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-medium text-fg">{label}</label>
        <input
          id={id}
          type="file"
          accept={UPLOAD_TYPES[kind].join(",")}
          onChange={pick}
          disabled={busy}
          aria-describedby={`${id}-status`}
          className="mt-1 block w-full text-sm text-fg-muted file:mr-3 file:rounded-md file:border file:bg-surface file:px-3 file:py-1.5 file:text-sm file:text-fg"
        />
        <p id={`${id}-status`} aria-live="polite" className="mt-1 text-xs text-fg-muted/75">
          {busy ? "Uploading…" : error ? <span className="font-medium text-rose-700 dark:text-rose-300">{error}</span> : null}
          {!busy && !error && kind === "meetings" && value && (
            <a href={value} target="_blank" rel="noreferrer" className="text-accent underline">Open the current file</a>
          )}
        </p>
      </div>
    </div>
  );
}
