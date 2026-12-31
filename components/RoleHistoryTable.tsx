import { rolesBySession, type Batch } from "@/lib/committee";
import { sessionLabel } from "@/lib/sessions";

/** Who held which role in each session. Members keep their order; new roles are marked. */
export function RoleHistoryTable({ batch }: { batch: Batch }) {
  const sessions = rolesBySession(batch);
  if (sessions.length === 0) return null;
  return (
      <div className="overflow-x-auto rounded-xl border border-fg/10" tabIndex={0} role="region" aria-label={`Roles by session, ${batch.label}`}>
        <table className="w-full min-w-max border-collapse bg-surface text-left text-sm">
          <thead>
            <tr className="border-b border-fg/10">
              <th scope="col" className="px-4 py-3 font-semibold text-fg">Member</th>
              {sessions.map((s) => (
                <th key={s.id} scope="col" className="px-4 py-3 font-semibold text-fg">{sessionLabel(s.session)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {batch.members.map((m) => (
              <tr key={m.id} className="border-b border-fg/5 last:border-0">
                <th scope="row" className="px-4 py-3 font-medium text-fg">{m.name}</th>
                {sessions.map((s, i) => {
                  const role = s.roles[m.id];
                  const before = sessions[i - 1]?.roles[m.id];
                  const changed = before && role && before.roleKey !== role.roleKey;
                  return (
                    <td key={s.id} className="max-w-56 px-4 py-3 align-top text-fg-muted/90">
                      {role?.role ?? "Not recorded"}
                      {changed && <span className="mt-0.5 block text-xs font-medium text-accent">New role</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
  );
}
