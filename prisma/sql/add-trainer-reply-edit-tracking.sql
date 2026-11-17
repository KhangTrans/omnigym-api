-- Existing edit_count values combine customer and trainer edits and cannot be
-- separated reliably. Preserve them; track reply edits independently from now on.
ALTER TABLE trainer_reviews ADD COLUMN IF NOT EXISTS reply_edit_count INT NOT NULL DEFAULT 0;
ALTER TABLE trainer_reviews ADD COLUMN IF NOT EXISTS reply_updated_at TIMESTAMPTZ(6);
