import { z } from "zod";
import { DECISIONS, MEETING_STATUSES, STANCES, VOTES } from "./meetings";
import { NEW_BATCH_ROLE_KEYS, ROLE_KEYS } from "./roles";
import { SESSION_MONTHS } from "./sessions";

const text = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required.`).max(max, `${label} is too long (max ${max} characters).`);
const optionalText = (label: string, max: number) =>
  z.string().trim().max(max, `${label} is too long (max ${max} characters).`).optional();
const link = (label: string) =>
  z.union([z.literal(""), z.url({ protocol: /^https$/, error: `${label} must be a full https:// link.` })]).optional();

// Only files uploaded here or bundled with the site, never links to elsewhere.
const photo = z
  .string({ error: "Add a photo." })
  .regex(/^\/(uploads\/members\/[0-9a-f-]{36}\.(jpg|png|webp)|members\/[\w-]+\.(jpe?g|png|webp))$/, "Add a photo.");
const pdf = z
  .string()
  .regex(/^\/(uploads\/meetings\/[0-9a-f-]{36}\.pdf|documents\/[\w-]+\.pdf)$/, "Upload the PDF again.");

const id = z.number().int().positive();
const session = z.object({
  year: z.number({ error: "Enter the session's year." }).int().min(2020, "Check the session's year.").max(2100, "Check the session's year."),
  month: z.number().refine((m) => (SESSION_MONTHS as readonly number[]).includes(m), "Choose a session month."),
});

const memberFields = {
  name: text("Name", 80),
  photo,
  message: optionalText("Message", 1000),
  linkedin: link("LinkedIn"),
};

export const batchLabel = text("Batch name", 80);
export const memberInput = z.object({ id, ...memberFields });
export const newBatchInput = z.object({
  label: batchLabel,
  session,
  members: z.array(z.object({ ...memberFields, roleKey: z.enum(NEW_BATCH_ROLE_KEYS) })).length(6, "A batch has six members."),
});
export const roleChangeInput = z.object({
  batchId: id,
  session,
  note: optionalText("Note", 500),
  roles: z.array(z.object({ memberId: id, roleKey: z.enum(ROLE_KEYS) })).length(6),
});

export const entryInput = z.object({
  value: text("Value", 64),
  asOf: text("As of", 200),
  note: text("Commentary", 5000),
  change: z.string().trim().max(64).optional(),
  trend: z.enum(["up", "down", "flat"]).optional(),
});

export const meetingInput = z
  .object({
    number: z.number({ error: "Enter the review number." }).int().min(1, "Enter the review number.").max(9999),
    date: text("Date", 60),
    status: z.enum(MEETING_STATUSES),
    decision: z.enum(DECISIONS).optional(),
    rate: z.union([z.literal(""), z.string().trim().regex(/^\d{1,2}\.\d{2}%$/, "Write the rate like 5.50%.")]).optional(),
    stance: z.enum(STANCES).optional(),
    vote: z.union([z.literal(""), z.string().trim().regex(/^\d(-\d){1,2}$/, "Write the vote like 4-1.")]).optional(),
    voteSummary: optionalText("Vote summary", 60),
    rationale: optionalText("Rationale", 10_000),
    memberVotes: z
      .array(
        z.object({
          name: text("Member name", 80),
          role: text("Member role", 80),
          vote: z.enum(VOTES),
          statement: text("Each member's statement", 5000),
        }),
      )
      .max(12),
    dataPoints: z
      .array(z.object({ label: text("Data point label", 60), value: text("Data point value", 40), qualifier: optionalText("Qualifier", 60) }))
      .max(24),
    postMeetingAnalysis: optionalText("Post-meeting analysis", 10_000),
    next: optionalText("Next meeting note", 300),
    documentUrl: pdf.optional(),
    attachments: z.array(z.object({ title: text("File title", 120), url: pdf })).max(12),
    rbiMatched: z.boolean(),
    rbiDecisionUrl: link("RBI decision link"),
    rbiMatchNote: optionalText("RBI comparison", 5000),
    confetti: z.boolean(),
  })
  .superRefine((m, ctx) => {
    if (m.status !== "completed") return;
    for (const [field, label] of [["decision", "decision"], ["rate", "repo rate"], ["stance", "stance"], ["vote", "vote"]] as const) {
      if (!m[field]) ctx.addIssue({ code: "custom", path: [field], message: `A completed meeting needs a ${label}.` });
    }
  });

export type NewBatchInput = z.input<typeof newBatchInput>;
export type RoleChangeInput = z.input<typeof roleChangeInput>;
export type MemberInput = z.input<typeof memberInput>;
export type EntryInput = z.input<typeof entryInput>;
export type MeetingInput = z.input<typeof meetingInput>;
