/*
  # Add Daily Checkin Table

  1. New Tables
    - `daily_checkin`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to auth.users)
      - `checkin_date` (date, unique per user)
      - `sleep_hours` (numeric 0-12)
      - `sleep_quality` (integer 1-5)
      - `soreness_level` (integer 1-5)
      - `energy_level` (integer 1-5)
      - `stress_level` (integer 1-5)
      - `hydration` (boolean)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

  2. Security
    - Enable RLS on `daily_checkin` table
    - Add policy for authenticated users to read/write their own data
*/

CREATE TABLE IF NOT EXISTS daily_checkin (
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

ALTER TABLE daily_checkin ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own daily checkins"
  ON daily_checkin FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own daily checkins"
  ON daily_checkin FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own daily checkins"
  ON daily_checkin FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
