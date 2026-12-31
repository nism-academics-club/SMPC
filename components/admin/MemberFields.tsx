import { FileUpload } from "./FileUpload";
import { TextArea, TextField } from "./ui";

export type MemberDraft = { name: string; photo: string; linkedin: string; message: string };

export function MemberFields({ value, onChange, onBusy }: {
  value: MemberDraft;
  onChange: (patch: Partial<MemberDraft>) => void;
  onBusy: (busy: boolean) => void;
}) {
  return (
    <div className="space-y-4">
      <FileUpload kind="members" label="Photo" value={value.photo} onChange={(photo) => onChange({ photo })} onBusy={onBusy} />
      <div className="grid gap-4 md:grid-cols-2">
        <TextField label="Name" required maxLength={80} value={value.name} onChange={(e) => onChange({ name: e.target.value })} />
        <TextField
          label="LinkedIn (optional)"
          type="url"
          placeholder="https://www.linkedin.com/in/…"
          value={value.linkedin}
          onChange={(e) => onChange({ linkedin: e.target.value })}
        />
      </div>
      <TextArea
        label="Message to the community (optional)"
        rows={3}
        maxLength={1000}
        value={value.message}
        onChange={(e) => onChange({ message: e.target.value })}
      />
    </div>
  );
}
