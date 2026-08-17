DROP TABLE IF EXISTS public.exercises;

CREATE TABLE public.exercises (
  id text PRIMARY KEY,
  name text NOT NULL,
  keywords text[] NOT NULL DEFAULT '{}',
  primary_muscles text[] NOT NULL DEFAULT '{}',
  secondary_muscles text[] NOT NULL DEFAULT '{}',
  body_part text,
  equipment text,
  mechanic text,
  force text,
  difficulty text,
  instructions text,
  is_custom boolean NOT NULL DEFAULT false,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX exercises_name_idx ON public.exercises (lower(name));
CREATE INDEX exercises_keywords_idx ON public.exercises USING gin (keywords);
CREATE INDEX exercises_primary_idx ON public.exercises USING gin (primary_muscles);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.exercises TO authenticated;
GRANT ALL ON public.exercises TO service_role;

ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;

CREATE POLICY "exercises readable by authenticated" ON public.exercises
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "users can add custom exercises" ON public.exercises
  FOR INSERT TO authenticated WITH CHECK (is_custom = true AND user_id = auth.uid());

CREATE POLICY "users can update own custom exercises" ON public.exercises
  FOR UPDATE TO authenticated USING (is_custom = true AND user_id = auth.uid())
  WITH CHECK (is_custom = true AND user_id = auth.uid());

CREATE POLICY "users can delete own custom exercises" ON public.exercises
  FOR DELETE TO authenticated USING (is_custom = true AND user_id = auth.uid());