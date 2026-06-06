
-- 1) user_foods + profile nvidia key + meal_presets tweaks
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS nvidia_api_key text;

CREATE TABLE IF NOT EXISTS public.user_foods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  brand text,
  serving_label text DEFAULT '1 serving',
  calories integer NOT NULL,
  protein real DEFAULT 0,
  carbs real DEFAULT 0,
  fat real DEFAULT 0,
  times_used integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_foods TO authenticated;
GRANT ALL ON public.user_foods TO service_role;

ALTER TABLE public.user_foods ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Users can read own foods" ON public.user_foods FOR SELECT TO authenticated USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Users can insert own foods" ON public.user_foods FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Users can update own foods" ON public.user_foods FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Users can delete own foods" ON public.user_foods FOR DELETE TO authenticated USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS idx_user_foods_user_id ON public.user_foods(user_id);
CREATE INDEX IF NOT EXISTS idx_user_foods_name ON public.user_foods(name);

ALTER TABLE public.meal_presets ADD COLUMN IF NOT EXISTS source_meal text;
ALTER TABLE public.meal_presets ALTER COLUMN meal DROP NOT NULL;

-- 2) daily_checkin
CREATE TABLE IF NOT EXISTS public.daily_checkin (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  checkin_date date NOT NULL DEFAULT CURRENT_DATE,
  sleep_hours numeric DEFAULT 0,
  sleep_quality integer DEFAULT 3,
  soreness_level integer DEFAULT 3,
  energy_level integer DEFAULT 3,
  stress_level integer DEFAULT 3,
  hydration boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, checkin_date)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_checkin TO authenticated;
GRANT ALL ON public.daily_checkin TO service_role;

ALTER TABLE public.daily_checkin ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Users can read own daily checkins" ON public.daily_checkin FOR SELECT TO authenticated USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Users can insert own daily checkins" ON public.daily_checkin FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Users can update own daily checkins" ON public.daily_checkin FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
