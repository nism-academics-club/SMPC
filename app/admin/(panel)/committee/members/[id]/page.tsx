import Link from "next/link";
import { notFound } from "next/navigation";
import { MemberForm } from "@/components/admin/MemberForm";
import { cardClass } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin-session";
import { getBatches } from "@/lib/committee";

export default async function MemberPage({ params }: PageProps<"/admin/committee/members/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const member = (await getBatches()).flatMap((b) => b.members).find((m) => String(m.id) === id);
  if (!member) notFound();
  return (
    <>
      <p><Link href="/admin/committee" className="text-sm text-accent hover:underline">← Committee</Link></p>
      <h1 className="font-display text-3xl text-fg">{member.name}</h1>
      <p className="text-sm text-fg-muted/85">{member.role}. Change roles on the Committee page, so the change is kept in the history.</p>
      <div className={cardClass}><MemberForm member={member} /></div>
    </>
  );
}
