import { getRole, type RoleKey } from "@/lib/roles";
import { SelectField } from "./ui";

/** Gives `role` to one person; whoever held it takes that person's old role. */
export function swapRole<K extends RoleKey>(current: K[], index: number, role: K): K[] {
  const holder = current.indexOf(role);
  return current.map((r, i) => (i === index ? role : i === holder ? current[index]! : r));
}

type Props<K extends RoleKey> = { label: string; value: K; options: readonly K[]; onChange: (r: K) => void };

export function RoleSelect<K extends RoleKey>({ label, value, options, onChange }: Props<K>) {
  return (
    <SelectField label={label} value={value} onChange={(e) => onChange(e.target.value as K)}>
      {options.map((k) => <option key={k} value={k}>{getRole(k)!.title}</option>)}
    </SelectField>
  );
}
