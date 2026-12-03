BEGIN;
ALTER TABLE "workouts" ADD COLUMN "route_points" JSONB NOT NULL DEFAULT '[]';
CREATE TABLE "exercise_catalog" (
  "id" TEXT PRIMARY KEY,
  "name" VARCHAR(200) NOT NULL,
  "category" TEXT NOT NULL,
  "muscles" TEXT[] NOT NULL,
  "equipment" TEXT,
  "refreshed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "exercise_catalog_name_idx" ON "exercise_catalog"("name");
COMMIT;
