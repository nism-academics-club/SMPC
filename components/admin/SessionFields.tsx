import { monthName, SESSION_MONTHS, type PolicySession } from "@/lib/sessions";
import { SelectField, TextField } from "./ui";

export function SessionFields({ value, onChange }: { value: PolicySession; onChange: (s: PolicySession) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <SelectField label="Session" value={value.month} onChange={(e) => onChange({ ...value, month: Number(e.target.value) })}>
        {SESSION_MONTHS.map((m) => <option key={m} value={m}>{monthName(m)} session</option>)}
      </SelectField>
      <TextField
        label="Year"
        type="number"
        min={2020}
        max={2100}
        required
        value={value.year || ""}
        onChange={(e) => onChange({ ...value, year: Number(e.target.value) })}
      />
    </div>
  );
}
