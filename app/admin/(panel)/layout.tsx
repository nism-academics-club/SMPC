import Link from "next/link";
import { signOutAction } from "@/app/admin/actions";
import { ThemeToggle } from "@/components/ThemeToggle";
import { requireAdmin } from "@/lib/admin-session";

const links = [
  { href: "/admin/committee", label: "Committee" },
  { href: "/admin/indicators", label: "Indicators" },
  { href: "/admin/refresh", label: "Refresh status" },
  { href: "/admin/meetings", label: "Meetings" },
  { href: "/admin/subscribers", label: "Subscribers" },
  { href: "/admin/activity", label: "Activity" },
  { href: "/admin/account", label: "Account" },
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <header className="border-b border-fg/10 bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3">
          <Link href="/admin" className="font-display text-lg text-fg">SMPC admin</Link>
          <nav aria-label="Admin" className="order-last flex w-full flex-wrap gap-x-5 gap-y-1 text-sm sm:order-none sm:w-auto">
            {links.map((l) => <Link key={l.href} href={l.href} className="py-1 text-fg-muted hover:text-accent">{l.label}</Link>)}
          </nav>
          <div className="ml-auto flex items-center gap-2 text-sm">
            <ThemeToggle className="hover:bg-fg/10" />
            <Link href="/" prefetch={false} className="text-fg-muted hover:text-accent">View site</Link>
            <form action={signOutAction}>
              <button className="rounded-md px-2 py-1 text-fg-muted hover:text-accent">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto min-h-screen max-w-5xl space-y-6 px-5 py-8">{children}</main>
    </>
  );
}
