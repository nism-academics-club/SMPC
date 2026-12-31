import { PasswordForm } from "@/components/admin/AccountForms";
import { cardClass } from "@/components/admin/styles";
import { SESSION_HOURS } from "@/lib/admin-auth";
import { requireAdmin } from "@/lib/admin-session";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";

export default async function AccountPage() {
  const admin = await requireAdmin();
  return (
    <>
      <h1 className="font-display text-3xl text-fg">Account</h1>
      <p className="text-sm text-fg-muted/85">
        Signed in as <strong className="font-semibold text-fg">{admin.loginId}</strong>. You are signed out automatically after {SESSION_HOURS} hours.
      </p>
      <section className={cardClass}>
        <h2 className="mb-4 font-display text-xl text-fg">Change password</h2>
        <PasswordForm minLength={MIN_PASSWORD_LENGTH} />
      </section>
    </>
  );
}
