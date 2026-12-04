-- Historical calorie values are treated as saved/manual until explicitly recalculated.
CREATE TYPE "WorkoutCalorieMode" AS ENUM ('AUTO', 'MANUAL');
ALTER TABLE "workouts" ADD COLUMN "calorie_mode" "WorkoutCalorieMode" NOT NULL DEFAULT 'MANUAL';
