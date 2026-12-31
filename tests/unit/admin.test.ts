import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { swapRole } from "@/components/admin/RoleSelect";
import { meetingInput, memberInput, newBatchInput } from "@/lib/admin-schemas";
import { blankVotes, getBatches, rolesBySession, rolesChanged } from "@/lib/committee";
import { seedMeetings } from "@/lib/meetings";
import { hashPassword, verifyPassword } from "@/lib/password";
import { batchRoleKeys, NEW_BATCH_ROLE_KEYS, ROLE_KEYS } from "@/lib/roles";
import { compareSessions, sessionLabel, upcomingSession } from "@/lib/sessions";
import { assertUploaded, createUpload, readUpload, saveLocalUpload, uploadsConfigured } from "@/lib/storage";

afterEach(() => vi.unstubAllEnvs());

describe("passwords", () => {
  it("verifies only the right password and salts each hash", async () => {
    const a = await hashPassword("correct horse battery");
    expect(a).not.toContain("correct");
    expect(await hashPassword("correct horse battery")).not.toBe(a);
    expect(await verifyPassword("correct horse battery", a)).toBe(true);
    expect(await verifyPassword("correct horse batterz", a)).toBe(false);
    expect(await verifyPassword("anything", "not-a-hash")).toBe(false);
  });
});

describe("policy sessions", () => {
  it("labels, orders and picks the coming session", () => {
    expect(sessionLabel({ year: 2027, month: 2 })).toBe("February 2027 session");
    expect(compareSessions({ year: 2026, month: 12 }, { year: 2027, month: 2 })).toBeLessThan(0);
    expect(upcomingSession(new Date(2027, 0, 5))).toEqual({ year: 2027, month: 2 });
    expect(upcomingSession(new Date(2026, 11, 31))).toEqual({ year: 2026, month: 12 });
  });
});

describe("committee", () => {
  it("serves the founding batch without a database", async () => {
    const [batch] = await getBatches();
    expect(batch!.members.map((m) => m.name)[0]).toBe("Vaishali Singh");
    expect(batch!.members.map((m) => m.roleKey)).toEqual([
      "governor", "deputy-governor", "chief-economist", "external-markets", "external-rural", "research-coordinator",
    ]);
    expect(batch!.members[5]!.role).toBe("Research & Data Coordinator");
    expect(blankVotes(batch).map((v) => v.vote)).toEqual(["Hold", "Hold", "Hold", "Hold", "Hold", "Abstain"]);
  });

  it("keeps the last change of each session", () => {
    const change = (id: number, month: number) => ({ id, session: { year: 2027, month }, changedBy: "x", createdAt: "", roles: {} });
    expect(rolesBySession({ changes: [change(1, 2), change(3, 2), change(2, 4)] }).map((c) => c.id)).toEqual([3, 2]);
  });

  it("tells whether roles changed between sessions", async () => {
    const [batch] = await getBatches();
    const first = batch!.changes[0]!;
    const [a, b] = batch!.members;
    const swapped = { ...first.roles, [a!.id]: first.roles[b!.id]!, [b!.id]: first.roles[a!.id]! };
    const june = { year: 2026, month: 6 };
    const withChanges = (...changes: NonNullable<typeof batch>["changes"]) => rolesChanged({ members: batch!.members, changes });
    expect(withChanges(first)).toBe(false);
    expect(withChanges(first, { ...first, id: 2, session: june })).toBe(false);
    expect(withChanges(first, { ...first, id: 2, session: june, roles: swapped })).toBe(true);
    // A correction within one session is not a change of role.
    expect(withChanges(first, { ...first, id: 2, roles: swapped })).toBe(false);
  });

  it("swaps two people's roles and leaves the rest alone", () => {
    const six = batchRoleKeys(["research-coordinator", ...ROLE_KEYS.slice(0, 5)]);
    const next = swapRole(six, 0, "chief-economist");
    expect(next).toEqual(["chief-economist", "deputy-governor", "governor", "external-markets", "external-rural", "research-coordinator"]);
    expect(swapRole(six, 0, "governor")).toEqual(six);
  });
});

describe("roles of a new batch", () => {
  it("has the employment role in the coordinator's place", () => {
    expect(NEW_BATCH_ROLE_KEYS).toHaveLength(6);
    expect(NEW_BATCH_ROLE_KEYS).toContain("external-employment");
    expect(NEW_BATCH_ROLE_KEYS).not.toContain("research-coordinator");
    const batch = (last: string) => ({
      label: "B",
      session: { year: 2027, month: 2 },
      members: [...NEW_BATCH_ROLE_KEYS.slice(0, 5), last].map((roleKey) => ({ name: "A", photo: "/members/a.jpeg", roleKey })),
    });
    expect(newBatchInput.safeParse(batch("external-employment")).success).toBe(true);
    expect(newBatchInput.safeParse(batch("research-coordinator")).success).toBe(false);
  });

  it("falls back to the new roles when a batch has none saved", () => {
    expect(batchRoleKeys(["", "", "", "", "", ""])).toEqual([...NEW_BATCH_ROLE_KEYS]);
  });
});

describe("admin form validation", () => {
  const defaults = { memberVotes: [], dataPoints: [], attachments: [], rbiMatched: false, confetti: false };

  it("accepts every existing meeting", () => {
    for (const m of seedMeetings) {
      const res = meetingInput.safeParse({ ...defaults, ...m });
      expect(res.error?.issues, `meeting ${m.number}`).toBeUndefined();
    }
  });

  it("needs a decision for a completed meeting but not an upcoming one", () => {
    const m = { ...defaults, number: 5, date: "February 2027" };
    expect(meetingInput.safeParse({ ...m, status: "upcoming" }).success).toBe(true);
    expect(meetingInput.safeParse({ ...m, status: "completed" }).success).toBe(false);
  });

  it("accepts a completed meeting with a calibrated tightening stance", () => {
    const m = { number: 5, date: "December 2026", status: "completed", decision: "HIKE", rate: "5.75%", stance: "Calibrated Tightening", vote: "5-0", memberVotes: [], dataPoints: [], attachments: [], rbiMatched: false, confetti: false };
    expect(meetingInput.safeParse(m).success).toBe(true);
  });

  it("rejects photos and links that point elsewhere", () => {
    const m = { id: 1, name: "A", photo: "/members/a-b.jpeg", linkedin: "https://www.linkedin.com/in/a" };
    expect(memberInput.safeParse(m).success).toBe(true);
    expect(memberInput.safeParse({ ...m, photo: "https://evil.example/x.jpg" }).success).toBe(false);
    expect(memberInput.safeParse({ ...m, photo: "/uploads/members/../x.jpg" }).success).toBe(false);
    expect(memberInput.safeParse({ ...m, linkedin: "javascript:alert(1)" }).success).toBe(false);
  });
});

describe("uploads on the local disk", () => {
  it("stores, serves and checks files", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "smpc-uploads-"));
    vi.stubEnv("UPLOADS_DIR", dir);
    vi.stubEnv("SUPABASE_URL", "");
    try {
      await expect(createUpload("members", "image/svg+xml", 10)).rejects.toThrow("JPEG");
      await expect(createUpload("meetings", "application/pdf", 21 * 1024 * 1024)).rejects.toThrow("20 MB");

      const good = await createUpload("meetings", "application/pdf", 10);
      await expect(assertUploaded(good.url)).rejects.toThrow("missing");
      const key = good.url.replace("/uploads/", "");
      expect(await saveLocalUpload(key, new TextEncoder().encode("%PDF-1.7 hello"))).toBe(true);
      await assertUploaded(good.url);
      const file = await readUpload(key);
      expect(file?.contentType).toBe("application/pdf");
      expect(await new Response(file!.body).text()).toBe("%PDF-1.7 hello");

      const fake = await createUpload("meetings", "application/pdf", 10);
      await saveLocalUpload(fake.url.replace("/uploads/", ""), new TextEncoder().encode("<html>nope</html>"));
      await expect(assertUploaded(fake.url)).rejects.toThrow("valid PDF");

      expect(await saveLocalUpload("../escape.pdf", new Uint8Array())).toBe(false);
      expect(await readUpload("../../etc/passwd")).toBeNull();
    } finally {
      await rm(dir, { recursive: true });
    }
  });

  it("is off in production without a store", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("UPLOADS_DIR", "");
    vi.stubEnv("SUPABASE_URL", "");
    expect(uploadsConfigured()).toBe(false);
  });
});
