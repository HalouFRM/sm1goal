-- Additive migration: preserve all existing calorie values.
CREATE TYPE "WorkoutIntensity" AS ENUM ('LIGHT', 'MODERATE', 'HIGH');
ALTER TABLE "workouts" ADD COLUMN "intensity" "WorkoutIntensity" NOT NULL DEFAULT 'MODERATE';
