-- Private Supabase Storage bucket for member photos and meeting files. The app
-- reads and writes it with the secret key and serves files at /uploads/*.
-- Plain Postgres (local, CI) has no storage schema, so this is skipped there.
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('smpc-uploads', 'smpc-uploads', false, 20971520,
            ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;
