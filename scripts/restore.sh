#!/usr/bin/env bash
# Puts a backup from backup.sh back into a migrated database:
#
#   RESTORE_DATABASE_URL=... BACKUP_PASSPHRASE=... scripts/restore.sh <file.tar.gz.gpg> [--replace]
#
# Stops if the database already has committee data, unless --replace is given,
# which deletes the content of every backed-up table first. Either everything
# is restored or nothing changes. Admin accounts are never touched.
set -euo pipefail

: "${RESTORE_DATABASE_URL:?Set RESTORE_DATABASE_URL to the database to restore into}"
: "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE}"
file=${1:?Give the backup file}

here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
gpg --batch --quiet --pinentry-mode loopback --decrypt --passphrase-fd 3 "$file" 3<<<"$BACKUP_PASSPHRASE" | tar -xzf - -C "$work"

tables="public.batches, public.policy_sessions, public.members, public.role_changes, public.role_assignments, public.meetings, public.indicator_entries, public.admin_audit_log, public.newsletter_subscribers"
if [ "${2:-}" = "--replace" ]; then
  # No CASCADE: if some newer table depends on these, stop instead of emptying it.
  first="truncate $tables;"
else
  first="do \$\$ begin if exists (select from public.batches) or exists (select from public.meetings) or exists (select from public.indicator_entries) then raise exception 'This database already has data. Add --replace to delete it first.'; end if; end \$\$;"
fi
psql "$RESTORE_DATABASE_URL" --no-psqlrc --quiet --single-transaction --set=ON_ERROR_STOP=1 --command="$first" --file="$work/data.sql" >/dev/null
echo "Database restored."

if [ -d "$work/files" ]; then
  if [ -n "${SUPABASE_URL:-}" ] && [ -n "${SUPABASE_SECRET_KEY:-}" ]; then
    (cd "$here/.." && npx tsx scripts/backup-files.mts upload "$work/files")
  else
    echo "This backup also has photos and PDFs. Set SUPABASE_URL and SUPABASE_SECRET_KEY and run it again with --replace to upload them."
  fi
fi
