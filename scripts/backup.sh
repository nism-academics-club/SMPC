#!/usr/bin/env bash
# Saves the site's data as one encrypted file:
#
#   BACKUP_DATABASE_URL=... BACKUP_PASSPHRASE=... scripts/backup.sh [folder]
#
# With SUPABASE_URL and SUPABASE_SECRET_KEY set, uploaded photos and PDFs are
# included too. Needs bash, gpg, and a pg_dump at least as new as the server.
# See "Backups" in README.md.
set -euo pipefail

: "${BACKUP_DATABASE_URL:?Set BACKUP_DATABASE_URL to the session pooler URI (port 5432)}"
: "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE}"
if [ "${#BACKUP_PASSPHRASE}" -lt 20 ]; then
  echo "BACKUP_PASSPHRASE must be at least 20 characters." >&2
  exit 1
fi

here=$(cd "$(dirname "$0")" && pwd)
folder=${1:-backups}
mkdir -p "$folder"
out="$folder/smpc-$(date -u +%Y%m%d-%H%M%S).tar.gz.gpg"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Sign-in tables (admin_users, admin_sessions, admin_login_attempts) are left
# out on purpose: a backup should hold no password hashes. So are refresh_runs
# and newsletter_attempts, which are short-lived logs. Keep this list and the
# one in restore.sh the same.
tables=(batches policy_sessions members role_changes role_assignments meetings indicator_entries admin_audit_log newsletter_subscribers)
args=()
for t in "${tables[@]}"; do args+=("--table=public.$t"); done
pg_dump "$BACKUP_DATABASE_URL" --data-only --no-owner --no-privileges "${args[@]}" --file="$work/data.sql"

# A dump that lost its content should fail here, not on the day it is needed.
for t in batches members meetings indicator_entries; do
  rows=$(awk -v start="COPY public.$t " 'on && /^\\\.$/ {exit} on {n++} index($0, start) == 1 {on = 1} END {print n + 0}' "$work/data.sql")
  echo "$t: $rows rows"
  if [ "$rows" -eq 0 ]; then
    echo "The table $t came out empty, so no backup was written." >&2
    exit 1
  fi
done

if [ -n "${SUPABASE_URL:-}" ] && [ -n "${SUPABASE_SECRET_KEY:-}" ]; then
  (cd "$here/.." && npx tsx scripts/backup-files.mts download "$work/files")
else
  echo "Uploaded photos and PDFs are NOT included: SUPABASE_URL and SUPABASE_SECRET_KEY aren't set."
fi

tar -czf - -C "$work" . |
  gpg --batch --yes --quiet --pinentry-mode loopback --symmetric --cipher-algo AES256 --passphrase-fd 3 --output "$out" 3<<<"$BACKUP_PASSPHRASE"
echo "Saved $out"
