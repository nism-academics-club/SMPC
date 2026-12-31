import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/AccountForms";
import { getAdmin } from "@/lib/admin-session";

export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  return (
    <main id="main" className="flex min-h-screen items-center justify-center bg-canvas px-5">
      <div className="w-full max-w-sm rounded-2xl border border-fg/10 bg-surface p-7 shadow-card">
        <h1 className="mb-6 font-display text-2xl text-fg">SMPC admin</h1>
        <LoginForm />
      </div>
    </main>
  );
}
