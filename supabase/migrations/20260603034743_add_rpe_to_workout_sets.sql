/*
  # Add RPE column to workout_sets
  
  1. New Columns
    - `rpe` (integer, optional) - Rate of Perceived Exertion (1-10 scale)
      - Used for intensity-based volume calculations
      - RPE 10 = maximum effort, RPE 7 = moderate effort
  
  2. Changes
    - Added `rpe` column to `workout_sets` table with default NULL
    - Allows retroactive and future RPE logging
  
  3. Notes
    - RPE is optional to maintain backward compatibility
    - Will be used in acute:chronic load ratio calculations
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'workout_sets' AND column_name = 'rpe'
  ) THEN
    ALTER TABLE workout_sets ADD COLUMN rpe integer CHECK (rpe IS NULL OR (rpe >= 1 AND rpe <= 10));
  END IF;
END $$;
