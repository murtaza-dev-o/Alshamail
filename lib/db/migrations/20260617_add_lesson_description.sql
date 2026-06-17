-- Add description support for lessons so lesson descriptions are persisted and returned.
ALTER TABLE lessons
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
