-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "external_provider" AS ENUM ('HEVY', 'FITATU', 'STRAVA');

-- CreateEnum
CREATE TYPE "fitness_goal" AS ENUM ('LOSE_WEIGHT', 'MAINTAIN', 'GAIN_MUSCLE');

-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('USER', 'TRAINER', 'DIETITIAN');

-- CreateEnum
CREATE TYPE "workout_type" AS ENUM ('STRENGTH', 'RUNNING', 'CARDIO');

-- CreateTable
CREATE TABLE "external_connections" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "provider" "external_provider" NOT NULL,
    "access_token" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_synced_at" TIMESTAMPTZ(6),

    CONSTRAINT "external_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "food_products" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(200) NOT NULL,
    "kcal_per_100g" DECIMAL(6,2) NOT NULL,
    "protein_per_100g" DECIMAL(5,2) NOT NULL,
    "fat_per_100g" DECIMAL(5,2) NOT NULL,
    "carbs_per_100g" DECIMAL(5,2) NOT NULL,
    "external_source" "external_provider",

    CONSTRAINT "food_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "grams" DECIMAL(6,2) NOT NULL,
    "meal_type" VARCHAR(50) NOT NULL,
    "consumed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" VARCHAR(255) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "full_name" VARCHAR(100) NOT NULL,
    "role" "user_role" NOT NULL DEFAULT 'USER',
    "weight_kg" DECIMAL(5,2),
    "height_cm" INTEGER,
    "age" INTEGER,
    "gender" VARCHAR(10),
    "goal" "fitness_goal" DEFAULT 'MAINTAIN',
    "daily_calorie_target" INTEGER DEFAULT 2000,
    "daily_protein_target" INTEGER DEFAULT 150,
    "daily_fat_target" INTEGER DEFAULT 65,
    "daily_carbs_target" INTEGER DEFAULT 200,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "specialist_clients" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "specialist_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "specialist_clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workout_exercises" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "workout_id" UUID NOT NULL,
    "exercise_name" VARCHAR(150) NOT NULL,
    "sets" INTEGER NOT NULL,
    "reps" INTEGER NOT NULL,
    "weight_kg" DECIMAL(6,2) DEFAULT 0,

    CONSTRAINT "workout_exercises_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workouts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "type" "workout_type" NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "calories_burned" INTEGER DEFAULT 0,
    "distance_km" DECIMAL(6,2),
    "source" "external_provider",
    "workout_date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workouts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "external_connections_user_id_provider_key" ON "external_connections"("user_id", "provider");

-- CreateIndex
CREATE INDEX "idx_meals_user_date" ON "meals"("user_id", "consumed_at");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "specialist_clients_specialist_id_client_id_key" ON "specialist_clients"("specialist_id", "client_id");

-- CreateIndex
CREATE INDEX "idx_workouts_user_date" ON "workouts"("user_id", "workout_date");

-- AddForeignKey
ALTER TABLE "external_connections" ADD CONSTRAINT "external_connections_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "meals" ADD CONSTRAINT "meals_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "food_products"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "meals" ADD CONSTRAINT "meals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "specialist_clients" ADD CONSTRAINT "specialist_clients_specialist_id_fkey" FOREIGN KEY ("specialist_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "specialist_clients" ADD CONSTRAINT "specialist_clients_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "workout_exercises" ADD CONSTRAINT "workout_exercises_workout_id_fkey" FOREIGN KEY ("workout_id") REFERENCES "workouts"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

