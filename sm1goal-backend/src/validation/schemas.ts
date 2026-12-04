import { MAX_WORKOUT_MINUTES, MAX_WORKOUT_KCAL } from '../lib/workoutEnergy';
import { z } from 'zod';

z.config(z.locales.pl());

export const registerSchema = z.object({
  email: z.string().max(255).email('Nieprawidłowy e-mail'),
  password: z.string().min(6, 'Hasło musi mieć co najmniej 6 znaków'),
  full_name: z.string().trim().min(1, 'Podaj imię').max(100),
});

export const loginSchema = z.object({
  email: z.string().max(255).email('Nieprawidłowy e-mail'),
  password: z.string().min(1, 'Podaj hasło'),
});

export const updateProfileSchema = z.object({
  full_name: z.string().trim().min(1, 'Podaj imię').max(100).optional(),
  weight_kg: z.number().positive('Masa musi być dodatnia').max(500).nullable().optional(),
  height_cm: z.number().int().min(50).max(300).nullable().optional(),
  age: z.number().int().min(10).max(120).nullable().optional(),
  gender: z.enum(['MALE', 'FEMALE']).nullable().optional(),
  goal: z.enum(['LOSE_WEIGHT', 'MAINTAIN', 'GAIN_MUSCLE']).nullable().optional(),
  daily_calorie_target: z.number().int().min(500).max(10000).nullable().optional(),
  daily_protein_target: z.number().int().min(10).max(1000).nullable().optional(),
  daily_fat_target: z.number().int().min(10).max(500).nullable().optional(),
  daily_carbs_target: z.number().int().min(10).max(1500).nullable().optional(),
});

export const exerciseInputSchema = z.object({
  exercise_name: z.string().trim().min(1, 'Podaj nazwę ćwiczenia').max(150),
  sets: z.number().int().positive('Liczba serii musi być dodatnia').max(10000),
  reps: z.number().int().positive('Liczba powtórzeń musi być dodatnia').max(10000),
  weight_kg: z.number().min(0).max(9999.99).optional(),
});

export const routePointSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timestamp: z.number().int().min(0).max(8640000000000000),
});
export const routePointsSchema = z.array(routePointSchema).max(5000);

export const createWorkoutSchema = z.object({
  title: z.string().trim().min(1, 'Podaj nazwę treningu').max(150),
  type: z.enum(['STRENGTH', 'RUNNING', 'CARDIO']),
  intensity: z.enum(['LIGHT', 'MODERATE', 'HIGH']).optional(),
  duration_minutes: z.number().int().positive('Czas musi być dodatni').max(MAX_WORKOUT_MINUTES),
  calories_burned: z.number().int().min(0).max(MAX_WORKOUT_KCAL).nullable().optional(),
  calorie_mode: z.enum(['AUTO', 'MANUAL']).optional(),
  distance_km: z.number().min(0).max(9999.99).nullable().optional(),
  workout_date: z.iso.datetime({ offset: true }).optional(),
  exercises: z.array(exerciseInputSchema).max(200).optional(),
  route_points: routePointsSchema.optional(),
});

export const updateWorkoutSchema = createWorkoutSchema.partial();

const stravaPayloadSchema = z.object({
  name: z.string().max(150).optional(), sport_type: z.string().max(50).optional(),
  elapsed_time: z.number().positive().max(6000000).optional(), distance: z.number().min(0).max(9999990).optional(), kilojoules: z.number().min(0).max(1e8).optional(), calories: z.number().min(0).max(MAX_WORKOUT_KCAL).optional(),
});
const hevyPayloadSchema = z.object({
  title: z.string().max(150).optional(), duration_sec: z.number().positive().max(6000000).optional(), estimated_kcal: z.number().min(0).max(MAX_WORKOUT_KCAL).optional(),
  exercises: z.array(z.object({ exercise_name: z.string().max(150).optional(), title: z.string().max(150).optional(), sets: z.number().int().positive().max(10000).optional(), reps: z.number().int().positive().max(10000).optional(), weight_kg: z.number().min(0).max(9999.99).optional() })).max(200).optional(),
});
export const syncWorkoutSchema = z.discriminatedUnion('provider', [
  z.object({ provider: z.literal('STRAVA'), payload: stravaPayloadSchema, workout_date: z.iso.datetime({ offset: true }).optional() }),
  z.object({ provider: z.literal('HEVY'), payload: hevyPayloadSchema, workout_date: z.iso.datetime({ offset: true }).optional() }),
]);

export const createMealSchema = z.object({
  product_id: z.uuid(),
  grams: z.number().positive('Masa musi być dodatnia').max(9999.99),
  meal_type: z.string().trim().min(1, 'Podaj rodzaj posiłku').max(50),
  consumed_at: z.iso.datetime({ offset: true }).optional(),
});

export const createProductSchema = z.object({
  name: z.string().trim().min(1, 'Podaj nazwę produktu').max(200),
  kcal_per_100g: z.number().min(0, 'Energia nie może być ujemna').max(9999.99),
  protein_per_100g: z.number().min(0, 'Białko nie może być ujemne').max(999.99),
  fat_per_100g: z.number().min(0, 'Tłuszcze nie mogą być ujemne').max(999.99),
  carbs_per_100g: z.number().min(0, 'Węglowodany nie mogą być ujemne').max(999.99),
});

export const externalProviderEnum = z.enum(['STRAVA', 'HEVY', 'FITATU']);

export const upsertConnectionSchema = z.object({
  provider: externalProviderEnum,
  access_token: z.string().trim().min(1).optional(),
  is_active: z.boolean().optional(),
});

export const syncMealSchema = z.object({
  provider: z.literal('FITATU'),
  payload: z.object({
    product_name: z.string().trim().min(1).max(200).optional(), name: z.string().trim().min(1).max(200).optional(),
    energy_kcal_100g: z.number().min(0).max(9999.99).optional(), kcal_per_100g: z.number().min(0).max(9999.99).optional(),
    protein_100g: z.number().min(0).max(999.99).optional(), protein_per_100g: z.number().min(0).max(999.99).optional(),
    fat_100g: z.number().min(0).max(999.99).optional(), fat_per_100g: z.number().min(0).max(999.99).optional(),
    carbs_100g: z.number().min(0).max(999.99).optional(), carbs_per_100g: z.number().min(0).max(999.99).optional(),
    portion_grams: z.number().positive().max(9999.99).optional(), grams: z.number().positive().max(9999.99).optional(),
    meal_category: z.string().trim().min(1).max(50).optional(), meal_type: z.string().trim().min(1).max(50).optional(),
  }),
  consumed_at: z.iso.datetime({ offset: true }).optional(),
});
