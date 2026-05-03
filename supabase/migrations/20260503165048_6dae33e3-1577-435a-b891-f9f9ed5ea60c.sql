CREATE TABLE public.user_exercise_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  exercise_name text NOT NULL,
  muscle_group text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, exercise_name)
);

ALTER TABLE public.user_exercise_tags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tags own"
ON public.user_exercise_tags
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_user_exercise_tags_user ON public.user_exercise_tags(user_id);