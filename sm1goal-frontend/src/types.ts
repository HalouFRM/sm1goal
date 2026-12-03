export type FitnessGoal = 'LOSE_WEIGHT' | 'MAINTAIN' | 'GAIN_MUSCLE';
export type WorkoutType = 'STRENGTH' | 'RUNNING' | 'CARDIO';
export type ExternalProvider = 'HEVY' | 'FITATU' | 'STRAVA';
export type MealType = 'Завтрак' | 'Обед' | 'Ужин' | 'Перекус';

export interface ExternalConnection {
  id: string;
  provider: ExternalProvider;
  is_active: boolean;
  last_synced_at: string | null;
}

export interface FoodProduct {
  id: string;
  name: string;
  kcal_per_100g: string | number;
  protein_per_100g: string | number;
  fat_per_100g: string | number;
  carbs_per_100g: string | number;
  external_source: ExternalProvider | null;
}

export interface WorkoutExercise {
  id: string;
  exercise_name: string;
  sets: number;
  reps: number;
  weight_kg: string | number | null;
}

export interface Workout {
  id: string;
  user_id: string;
  title: string;
  type: WorkoutType;
  duration_minutes: number;
  calories_burned: number | null;
  distance_km: string | number | null;
  source: ExternalProvider | null;
  workout_date: string;
  workout_exercises: WorkoutExercise[];
}

export interface Meal {
  id: string;
  user_id: string;
  product_id: string;
  grams: string | number;
  meal_type: string;
  consumed_at: string;
  food_products: FoodProduct;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: 'USER' | 'ADMIN';
  isBlocked: boolean;
  weight_kg: string | number | null;
  height_cm: number | null;
  age: number | null;
  gender: string | null;
  goal: FitnessGoal | null;
  daily_calorie_target: number | null;
  daily_protein_target: number | null;
  daily_fat_target: number | null;
  daily_carbs_target: number | null;
  workouts?: Workout[];
  meals?: Meal[];
}

export const GOAL_LABELS: Record<FitnessGoal, string> = {
  LOSE_WEIGHT: 'Похудение (−400 ккал)',
  MAINTAIN: 'Поддержание веса',
  GAIN_MUSCLE: 'Набор массы (+350 ккал)',
};

export const WORKOUT_TYPE_LABELS: Record<WorkoutType, string> = {
  STRENGTH: 'Силовая',
  RUNNING: 'Бег',
  CARDIO: 'Кардио',
};

export function toNum(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
