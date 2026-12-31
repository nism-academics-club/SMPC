import { roles, type RoleKey } from "@/lib/roles";
import { SelectField } from "./ui";

/** Gives `role` to one person; whoever held it takes that person's old role. */
export function swapRole(current: RoleKey[], index: number, role: RoleKey): RoleKey[] {
  const holder = current.indexOf(role);
  return current.map((r, i) => (i === index ? role : i === holder ? current[index]! : r));
}

export function RoleSelect({ label, value, onChange }: { label: string; value: RoleKey; onChange: (r: RoleKey) => void }) {
  return (
    <SelectField label={label} value={value} onChange={(e) => onChange(e.target.value as RoleKey)}>
      {roles.map((r) => <option key={r.key} value={r.key}>{r.title}</option>)}
    </SelectField>
  );
}
