"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { changePassword, endSession, signIn, type Admin } from "@/lib/admin-auth";
import { recordAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import {
  batchLabel,
  entryInput,
  meetingInput,
  memberInput,
  newBatchInput,
  roleChangeInput,
  type EntryInput,
  type MeetingInput,
  type MemberInput,
  type NewBatchInput,
  type RoleChangeInput,
} from "@/lib/admin-schemas";
import { clearSessionCookie, readSessionToken, requireAdmin, writeSessionCookie } from "@/lib/admin-session";
import { clientIp } from "@/lib/client-ip";
import { changeRoles, createBatch, makeBatchCurrent, renameBatch, updateMember } from "@/lib/committee";
import { UserError } from "@/lib/errors";
import { isSameOrigin } from "@/lib/same-origin";
import { appendManual, deleteEntry, updateEntry } from "@/lib/history";
import { indicators } from "@/lib/indicators";
import { createMeeting, deleteUpcomingMeeting, updateMeeting } from "@/lib/meeting-store";
import { deleteSubscriber, unsubscribeById } from "@/lib/newsletter";
import { failedResults, runRefresh } from "@/lib/refresh";
import { assertUploaded, createUpload } from "@/lib/storage";
import { refreshPublicSite } from "@/lib/public-cache";
import type { UploadKind } from "@/lib/uploads";

export type Result<T = void> = { ok: true; data: T } | { ok: false; error: string };

function failure(e: unknown): { ok: false; error: string } {
  if (e instanceof UserError) return { ok: false, error: e.message };
  if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Check the form and try again." };
  console.error("[admin]", e);
  return { ok: false, error: "Something went wrong and nothing was saved. Try again." };
}

/** Next.js compares Origin with Host itself, but lets requests without an Origin through. This doesn't. */
async function assertSameOrigin(): Promise<void> {
  if (!isSameOrigin(await headers())) throw new UserError("This request didn't come from the admin pages. Reload and try again.");
}

/** Every signed-in action: check the session and where the request came from, then run it. */
async function asAdmin<T>(work: (admin: Admin) => Promise<T>): Promise<Result<T>> {
  const admin = await requireAdmin();
  try {
    await assertSameOrigin();
    return { ok: true, data: await work(admin) };
  } catch (e) {
    return failure(e);
  }
}

/** An admin write that changes the public pages, which are refreshed afterwards. Each one writes to the audit log. */
async function save<T>(work: (admin: Admin) => Promise<T>): Promise<Result<T>> {
  const result = await asAdmin(work);
  if (result.ok) refreshPublicSite();
  return result;
}

const credentials = z.object({
  loginId: z.string().trim().min(1, "Enter your admin ID.").max(100),
  password: z.string().min(1, "Enter your password.").max(200),
});

export async function signInAction(_prev: { error?: string }, form: FormData): Promise<{ error?: string }> {
  try {
    await assertSameOrigin();
    const { loginId, password } = credentials.parse(Object.fromEntries(form));
    const session = await signIn(loginId, password, clientIp(await headers()));
    await writeSessionCookie(session.token, session.expiresAt);
  } catch (e) {
    return { error: failure(e).error };
  }
  redirect("/admin");
}

export async function signOutAction(): Promise<void> {
  await assertSameOrigin();
  await endSession(await readSessionToken());
  await clearSessionCookie();
  redirect("/admin/login");
}

export async function changePasswordAction(current: string, next: string): Promise<Result> {
  return asAdmin(async (admin) => {
    const input = z.object({ current: z.string().max(200), next: z.string().max(200) }).parse({ current, next });
    await changePassword(admin, input.current, input.next, await readSessionToken());
  });
}

export async function createUploadAction(
  kind: UploadKind,
  contentType: string,
  size: number,
): Promise<Result<{ uploadUrl: string; url: string }>> {
  return asAdmin(async (admin) => {
    const input = z
      .object({ kind: z.enum(["members", "meetings"]), contentType: z.string(), size: z.number().int().positive("That file is empty.") })
      .parse({ kind, contentType, size });
    const upload = await createUpload(input.kind, input.contentType, input.size);
    await recordAudit(getDb()!, { actor: admin.loginId, action: "file.upload", summary: `Uploaded a file to ${upload.url}` });
    return upload;
  });
}

export async function createBatchAction(input: NewBatchInput): Promise<Result> {
  return save(async (admin) => {
    const batch = newBatchInput.parse(input);
    await Promise.all(batch.members.map((m) => assertUploaded(m.photo)));
    await createBatch(batch, admin.loginId);
  });
}

export async function changeRolesAction(input: RoleChangeInput): Promise<Result> {
  return save((admin) => changeRoles(roleChangeInput.parse(input), admin.loginId));
}

export async function renameBatchAction(id: number, label: string): Promise<Result> {
  return save((admin) => renameBatch(z.number().int().parse(id), batchLabel.parse(label), admin.loginId));
}

export async function makeBatchCurrentAction(id: number): Promise<Result> {
  return save((admin) => makeBatchCurrent(z.number().int().parse(id), admin.loginId));
}

export async function updateMemberAction(input: MemberInput): Promise<Result> {
  return save(async (admin) => {
    const { id, ...member } = memberInput.parse(input);
    await assertUploaded(member.photo);
    await updateMember(id, member, admin.loginId);
  });
}

function knownIndicator(id: string): string {
  if (!indicators.some((i) => i.id === id)) throw new UserError("Unknown indicator.");
  return id;
}

export async function addEntryAction(indicatorId: string, input: EntryInput): Promise<Result> {
  return save(async (admin) => {
    const entry = entryInput.parse(input);
    await appendManual(knownIndicator(indicatorId), { ...entry, change: entry.change || undefined }, admin.loginId);
  });
}

export async function updateEntryAction(indicatorId: string, entryId: number, input: EntryInput): Promise<Result> {
  return save(async (admin) => {
    const found = await updateEntry(knownIndicator(indicatorId), z.number().int().parse(entryId), entryInput.parse(input), admin.loginId);
    if (!found) throw new UserError("That entry no longer exists.");
  });
}

export async function deleteEntryAction(indicatorId: string, entryId: number): Promise<Result> {
  return save(async (admin) => {
    const found = await deleteEntry(knownIndicator(indicatorId), z.number().int().parse(entryId), admin.loginId);
    if (!found) throw new UserError("That entry no longer exists.");
  });
}

export async function runRefreshAction(): Promise<Result> {
  const res = await save(async (admin) => {
    const results = await runRefresh("admin", admin.loginId);
    await recordAudit(getDb()!, { actor: admin.loginId, action: "refresh.run", summary: "Ran a refresh of the automatic indicators" });
    return results;
  });
  if (!res.ok) return res;
  const failed = failedResults(res.data);
  if (!failed.length) return { ok: true, data: undefined };
  return { ok: false, error: `Finished, but ${failed.length} of ${res.data.length} sources failed. The errors are listed below.` };
}

export async function saveMeetingAction(input: MeetingInput, isNew: boolean): Promise<Result> {
  return save(async (admin) => {
    const meeting = meetingInput.parse(input);
    const files = [meeting.documentUrl, ...meeting.attachments.map((a) => a.url)].filter((u): u is string => Boolean(u));
    await Promise.all(files.map(assertUploaded));
    await (isNew ? createMeeting(meeting, admin.loginId) : updateMeeting(meeting, admin.loginId));
  });
}

export async function deleteMeetingAction(number: number): Promise<Result> {
  return save((admin) => deleteUpcomingMeeting(z.number().int().parse(number), admin.loginId));
}

export async function unsubscribeAction(id: number): Promise<Result> {
  return save((admin) => unsubscribeById(z.number().int().parse(id), admin.loginId));
}

export async function deleteSubscriberAction(id: number): Promise<Result> {
  return save((admin) => deleteSubscriber(z.number().int().parse(id), admin.loginId));
}
