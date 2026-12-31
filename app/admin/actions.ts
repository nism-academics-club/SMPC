"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { changePassword, endSession, signIn, type Admin } from "@/lib/admin-auth";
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
import { appendManual, deleteEntry, updateEntry } from "@/lib/history";
import { indicators } from "@/lib/indicators";
import { createMeeting, deleteUpcomingMeeting, updateMeeting } from "@/lib/meeting-store";
import { deleteSubscriber, unsubscribeById } from "@/lib/newsletter";
import { failedResults, runRefresh } from "@/lib/refresh";
import { assertUploaded, createUpload } from "@/lib/storage";
import type { UploadKind } from "@/lib/uploads";

export type Result<T = void> = { ok: true; data: T } | { ok: false; error: string };

function failure(e: unknown): { ok: false; error: string } {
  if (e instanceof UserError) return { ok: false, error: e.message };
  if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Check the form and try again." };
  console.error("[admin]", e);
  return { ok: false, error: "Something went wrong and nothing was saved. Try again." };
}

/** Every admin write: check the session, run it, then refresh the public pages. */
async function save<T>(work: (admin: Admin) => Promise<T>): Promise<Result<T>> {
  const admin = await requireAdmin();
  try {
    const data = await work(admin);
    revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (e) {
    return failure(e);
  }
}

const credentials = z.object({
  loginId: z.string().trim().min(1, "Enter your admin ID.").max(100),
  password: z.string().min(1, "Enter your password.").max(200),
});

export async function signInAction(_prev: { error?: string }, form: FormData): Promise<{ error?: string }> {
  try {
    const { loginId, password } = credentials.parse(Object.fromEntries(form));
    const session = await signIn(loginId, password, clientIp(await headers()));
    await writeSessionCookie(session.token, session.expiresAt);
  } catch (e) {
    return { error: failure(e).error };
  }
  redirect("/admin");
}

export async function signOutAction(): Promise<void> {
  await endSession(await readSessionToken());
  await clearSessionCookie();
  redirect("/admin/login");
}

export async function changePasswordAction(current: string, next: string): Promise<Result> {
  const admin = await requireAdmin();
  try {
    const input = z.object({ current: z.string().max(200), next: z.string().max(200) }).parse({ current, next });
    await changePassword(admin, input.current, input.next, await readSessionToken());
    return { ok: true, data: undefined };
  } catch (e) {
    return failure(e);
  }
}

export async function createUploadAction(
  kind: UploadKind,
  contentType: string,
  size: number,
): Promise<Result<{ uploadUrl: string; url: string }>> {
  await requireAdmin();
  try {
    const input = z
      .object({ kind: z.enum(["members", "meetings"]), contentType: z.string(), size: z.number().int().positive("That file is empty.") })
      .parse({ kind, contentType, size });
    return { ok: true, data: await createUpload(input.kind, input.contentType, input.size) };
  } catch (e) {
    return failure(e);
  }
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
  return save(() => renameBatch(z.number().int().parse(id), batchLabel.parse(label)));
}

export async function makeBatchCurrentAction(id: number): Promise<Result> {
  return save(() => makeBatchCurrent(z.number().int().parse(id)));
}

export async function updateMemberAction(input: MemberInput): Promise<Result> {
  return save(async () => {
    const { id, ...member } = memberInput.parse(input);
    await assertUploaded(member.photo);
    await updateMember(id, member);
  });
}

function knownIndicator(id: string): string {
  if (!indicators.some((i) => i.id === id)) throw new UserError("Unknown indicator.");
  return id;
}

export async function addEntryAction(indicatorId: string, input: EntryInput): Promise<Result> {
  return save(async () => {
    const entry = entryInput.parse(input);
    await appendManual(knownIndicator(indicatorId), { ...entry, change: entry.change || undefined });
  });
}

export async function updateEntryAction(indicatorId: string, entryId: number, input: EntryInput): Promise<Result> {
  return save(async () => {
    const found = await updateEntry(knownIndicator(indicatorId), z.number().int().parse(entryId), entryInput.parse(input));
    if (!found) throw new UserError("That entry no longer exists.");
  });
}

export async function deleteEntryAction(indicatorId: string, entryId: number): Promise<Result> {
  return save(async () => {
    const found = await deleteEntry(knownIndicator(indicatorId), z.number().int().parse(entryId));
    if (!found) throw new UserError("That entry no longer exists.");
  });
}

export async function runRefreshAction(): Promise<Result> {
  const res = await save((admin) => runRefresh("admin", admin.loginId));
  if (!res.ok) return res;
  const failed = failedResults(res.data);
  if (!failed.length) return { ok: true, data: undefined };
  return { ok: false, error: `Finished, but ${failed.length} of ${res.data.length} sources failed. The errors are listed below.` };
}

export async function saveMeetingAction(input: MeetingInput, isNew: boolean): Promise<Result> {
  return save(async () => {
    const meeting = meetingInput.parse(input);
    const files = [meeting.documentUrl, ...meeting.attachments.map((a) => a.url)].filter((u): u is string => Boolean(u));
    await Promise.all(files.map(assertUploaded));
    await (isNew ? createMeeting(meeting) : updateMeeting(meeting));
  });
}

export async function deleteMeetingAction(number: number): Promise<Result> {
  return save(() => deleteUpcomingMeeting(z.number().int().parse(number)));
}

export async function unsubscribeAction(id: number): Promise<Result> {
  return save(() => unsubscribeById(z.number().int().parse(id)));
}

export async function deleteSubscriberAction(id: number): Promise<Result> {
  return save(() => deleteSubscriber(z.number().int().parse(id)));
}
