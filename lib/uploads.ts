/** Upload rules shared by the browser and the server. */
export type UploadKind = "members" | "meetings";

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export const UPLOAD_TYPES: Record<UploadKind, string[]> = {
  members: ["image/jpeg", "image/png", "image/webp"],
  meetings: ["application/pdf"],
};
