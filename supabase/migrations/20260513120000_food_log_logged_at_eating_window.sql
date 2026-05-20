-- Idempotent: ensure meal timestamps exist on older databases
ALTER TABLE public.food_log
  ADD COLUMN IF NOT EXISTS logged_at timestamptz NOT NULL DEFAULT now();

-- Optional eating window (wall clock; app compares in the user's local timezone)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS eating_window_start time,
  ADD COLUMN IF NOT EXISTS eating_window_end time;
