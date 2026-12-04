import { pl } from './i18n/pl';
export type FitnessGoal = 'LOSE_WEIGHT' | 'MAINTAIN' | 'GAIN_MUSCLE';
export type WorkoutIntensity = 'LIGHT' | 'MODERATE' | 'HIGH';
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

export interface RoutePoint { latitude: number; longitude: number; timestamp: number; }
export interface RouteMetrics { distance_km: number; duration_seconds: number; pace_seconds_per_km: number | null; }

export interface Workout {
  id: string;
  user_id: string;
  title: string;
  type: WorkoutType;
  intensity?: WorkoutIntensity;
  calorie_mode?: 'AUTO' | 'MANUAL';
  duration_minutes: number;
  calories_burned: number | null;
  distance_km: string | number | null;
  source: ExternalProvider | null;
  workout_date: string;
  route_points?: RoutePoint[];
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
  streakDays?: number;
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
  LOSE_WEIGHT: pl.redukcjaMasy400Kcal,
  MAINTAIN: pl.utrzymanieMasy,
  GAIN_MUSCLE: pl.budowaMasy350Kcal,
};

export const WORKOUT_TYPE_LABELS: Record<WorkoutType, string> = {
  STRENGTH: pl.silowy,
  RUNNING: pl.bieganie,
  CARDIO: pl.kardio,
};

export function toNum(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('pl-PL', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
