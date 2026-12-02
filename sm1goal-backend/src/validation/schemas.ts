import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email('Некорректный формат email'),
  password: z.string().min(6, 'Пароль должен содержать минимум 6 символов'),
  full_name: z.string().trim().min(1, 'Укажите имя'),
});

export const loginSchema = z.object({
  email: z.string().email('Некорректный формат email'),
  password: z.string().min(1, 'Введите пароль'),
});

export const updateProfileSchema = z.object({
  full_name: z.string().trim().min(1, 'Имя не может быть пустым').optional(),
  weight_kg: z.number().positive('Вес должен быть положительным').max(500).nullable().optional(),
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
  exercise_name: z.string().trim().min(1, 'Укажите название упражнения'),
  sets: z.number().int().positive('Количество подходов должно быть > 0'),
  reps: z.number().int().positive('Количество повторений должно быть > 0'),
  weight_kg: z.number().min(0).optional(),
});

export const createWorkoutSchema = z.object({
  title: z.string().trim().min(1, 'Укажите название тренировки'),
  type: z.enum(['STRENGTH', 'RUNNING', 'CARDIO']),
  duration_minutes: z.number().int().positive('Длительность должна быть > 0'),
  calories_burned: z.number().int().min(0).optional(),
  distance_km: z.number().min(0).nullable().optional(),
  workout_date: z.iso.datetime({ offset: true }).optional(),
  exercises: z.array(exerciseInputSchema).optional(),
});

export const updateWorkoutSchema = createWorkoutSchema.partial();

export const syncWorkoutSchema = z.object({
  provider: z.enum(['STRAVA', 'HEVY']),
  payload: z.record(z.string(), z.unknown()),
  workout_date: z.iso.datetime({ offset: true }).optional(),
});

export const createMealSchema = z.object({
  product_id: z.uuid(),
  grams: z.number().positive('Граммовка должна быть больше 0'),
  meal_type: z.string().trim().min(1, 'Укажите тип приёма пищи'),
  consumed_at: z.iso.datetime({ offset: true }).optional(),
});

export const createProductSchema = z.object({
  name: z.string().trim().min(1, 'Укажите название продукта'),
  kcal_per_100g: z.number().min(0, 'Калории не могут быть отрицательными'),
  protein_per_100g: z.number().min(0, 'Белки не могут быть отрицательными'),
  fat_per_100g: z.number().min(0, 'Жиры не могут быть отрицательными'),
  carbs_per_100g: z.number().min(0, 'Углеводы не могут быть отрицательными'),
});

export const externalProviderEnum = z.enum(['STRAVA', 'HEVY', 'FITATU']);

export const upsertConnectionSchema = z.object({
  provider: externalProviderEnum,
  access_token: z.string().trim().min(1).optional(),
  is_active: z.boolean().optional(),
});

export const syncMealSchema = z.object({
  provider: z.literal('FITATU'),
  payload: z.record(z.string(), z.unknown()),
  consumed_at: z.iso.datetime({ offset: true }).optional(),
});
