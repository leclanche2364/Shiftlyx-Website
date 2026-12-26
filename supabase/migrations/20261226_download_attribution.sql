-- Review before applying to the Shiftlyx project. Adds first-touch context to download clicks.
ALTER TABLE public.download_events
  ADD COLUMN IF NOT EXISTS first_source text CHECK (char_length(first_source) <= 100),
  ADD COLUMN IF NOT EXISTS first_page text CHECK (char_length(first_page) <= 200);
