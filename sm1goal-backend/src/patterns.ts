import { estimateWorkoutEnergy, DEFAULT_WORKOUT_WEIGHT } from './lib/workoutEnergy';
// ==========================================
// ПАТТЕРН STRATEGY: расчёт нормы калорий (BMR + цель)
// ==========================================
export interface UserMetrics {
  weightKg: number;
  heightCm: number;
  age: number;
  gender: string;
}

export interface DailyNutritionTargets {
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
}

export interface CalorieStrategy {
  calculateDailyTarget(metrics: UserMetrics): number;
  calculateDailyTargets(metrics: UserMetrics): DailyNutritionTargets;
}

/**
 * Базовый обмен веществ по формуле Mifflin-St Jeor.
 */
export function calculateBMR(m: UserMetrics): number {
  return 10 * m.weightKg + 6.25 * m.heightCm - 5 * m.age + (m.gender === 'FEMALE' ? -161 : 5);
}

function buildNutritionTargets(
  calories: number,
  weightKg: number,
  proteinPerKg: number,
  fatPerKg: number
): DailyNutritionTargets {
  const safeCalories = Math.max(1200, Math.round(calories));
  const desiredProtein = Math.max(50, Math.round(weightKg * proteinPerKg));
  const desiredFat = Math.max(30, Math.round(weightKg * fatPerKg));
  const availableKcal = safeCalories - 200;
  const scale = Math.min(1, availableKcal / (desiredProtein * 4 + desiredFat * 9));
  const protein = Math.floor(desiredProtein * scale);
  const fat = Math.floor(desiredFat * scale);
  const remainingKcal = safeCalories - protein * 4 - fat * 9;
  const carbs = Math.round(remainingKcal / 4);
  return { calories: safeCalories, protein, fat, carbs };
}

export class LoseWeightStrategy implements CalorieStrategy {
  calculateDailyTarget(m: UserMetrics): number {
    return Math.max(1200, Math.round(calculateBMR(m) * 1.4 - 400)); // Дефицит ~400 ккал
  }

  calculateDailyTargets(m: UserMetrics): DailyNutritionTargets {
    return buildNutritionTargets(this.calculateDailyTarget(m), m.weightKg, 2.0, 0.85);
  }
}

export class MaintainWeightStrategy implements CalorieStrategy {
  calculateDailyTarget(m: UserMetrics): number {
    return Math.max(1200, Math.round(calculateBMR(m) * 1.4));
  }

  calculateDailyTargets(m: UserMetrics): DailyNutritionTargets {
    return buildNutritionTargets(this.calculateDailyTarget(m), m.weightKg, 1.7, 0.95);
  }
}

export class GainMuscleStrategy implements CalorieStrategy {
  calculateDailyTarget(m: UserMetrics): number {
    return Math.max(1200, Math.round(calculateBMR(m) * 1.4 + 350)); // Профицит ~350 ккал
  }

  calculateDailyTargets(m: UserMetrics): DailyNutritionTargets {
    return buildNutritionTargets(this.calculateDailyTarget(m), m.weightKg, 2.0, 0.95);
  }
}

export class CalorieCalculatorContext {
  private strategy: CalorieStrategy;

  constructor(goal: string | null) {
    if (goal === 'LOSE_WEIGHT') this.strategy = new LoseWeightStrategy();
    else if (goal === 'GAIN_MUSCLE') this.strategy = new GainMuscleStrategy();
    else this.strategy = new MaintainWeightStrategy();
  }

  execute(metrics: UserMetrics): number {
    return this.strategy.calculateDailyTarget(metrics);
  }

  executeTargets(metrics: UserMetrics): DailyNutritionTargets {
    return this.strategy.calculateDailyTargets(metrics);
  }
}

// ==========================================
// ПАТТЕРН ADAPTER: унификация данных из Strava / Hevy
// ==========================================
export interface UnifiedExerciseData {
  exercise_name: string;
  sets: number;
  reps: number;
  weight_kg?: number;
}

export interface UnifiedWorkoutData {
  title: string;
  type: 'STRENGTH' | 'RUNNING' | 'CARDIO';
  duration_minutes: number;
  calories_burned: number;
  distance_km?: number;
  source: 'STRAVA' | 'HEVY';
  exercises?: UnifiedExerciseData[];
}

export interface WorkoutProviderAdapter {
  adapt(rawExternalData: Record<string, unknown>, weightKg?: number): UnifiedWorkoutData;
}

// Адаптер для формата API Strava (время в секундах, дистанция в метрах)
export class StravaAdapter implements WorkoutProviderAdapter {
  adapt(raw: {
    name?: string;
    sport_type?: string;
    elapsed_time?: number;
    distance?: number;
    kilojoules?: number;
    calories?: number;
  }, weightKg = DEFAULT_WORKOUT_WEIGHT): UnifiedWorkoutData {
    const elapsedTime = Number(raw.elapsed_time) || 1800;
    const distance = Number(raw.distance) || 0;
    const reportedCalories = raw.calories;
    const sport = typeof raw.sport_type === 'string' ? raw.sport_type.toUpperCase() : 'RUN';
    const workoutType: UnifiedWorkoutData['type'] =
      sport === 'RIDE' || sport === 'SWIM' || sport === 'CARDIO' || sport === 'WORKOUT'
        ? 'CARDIO'
        : 'RUNNING';

    return {
      title: raw.name || 'Trening Strava',
      type: workoutType,
      duration_minutes: Math.max(1, Math.round(elapsedTime / 60)),
      // Strava kilojoules are mechanical work, not metabolic energy.
      calories_burned: reportedCalories != null && Number.isFinite(reportedCalories)
        ? Math.round(reportedCalories)
        : estimateWorkoutEnergy({ type: workoutType, minutes: Math.max(1, Math.round(elapsedTime / 60)), weightKg, distanceKm: raw.distance == null ? null : distance / 1000 }),
      distance_km: Number((distance / 1000).toFixed(2)),
      source: 'STRAVA',
    };
  }
}

interface RawHevyExercise {
  exercise_name?: string;
  title?: string;
  sets?: number;
  reps?: number;
  weight_kg?: number;
}

// Адаптер для формата API Hevy (силовые тренировки с упражнениями)
export class HevyAdapter implements WorkoutProviderAdapter {
  adapt(raw: {
    title?: string;
    duration_sec?: number;
    estimated_kcal?: number;
    exercises?: RawHevyExercise[];
  }, weightKg = DEFAULT_WORKOUT_WEIGHT): UnifiedWorkoutData {
    const durationSec = Number(raw.duration_sec) || 3600;
    const estimatedKcal = Number(raw.estimated_kcal);
    const exercises: UnifiedExerciseData[] = Array.isArray(raw.exercises)
      ? raw.exercises
          .filter((ex) => Boolean((ex.exercise_name || ex.title)?.trim()))
          .map((ex) => ({
            exercise_name: String(ex.exercise_name || ex.title).trim(),
            sets: Math.max(1, Math.round(Number(ex.sets) || 3)),
            reps: Math.max(1, Math.round(Number(ex.reps) || 10)),
            weight_kg: Math.max(0, Number(ex.weight_kg) || 0),
          }))
      : [];

    return {
      title: raw.title || 'Trening siłowy Hevy',
      type: 'STRENGTH',
      duration_minutes: Math.max(1, Math.round(durationSec / 60)),
      calories_burned: raw.estimated_kcal != null && Number.isFinite(estimatedKcal) && estimatedKcal >= 0 ? Math.round(estimatedKcal) : estimateWorkoutEnergy({ type: 'STRENGTH', minutes: Math.max(1, Math.round(durationSec / 60)), weightKg }),
      source: 'HEVY',
      ...(exercises.length > 0 ? { exercises } : {}),
    };
  }
}

export interface UnifiedMealData {
  product: {
    name: string;
    kcal_per_100g: number;
    protein_per_100g: number;
    fat_per_100g: number;
    carbs_per_100g: number;
    external_source: 'FITATU';
  };
  grams: number;
  meal_type: string;
}

// Адаптер для формата API Fitatu (импорт продуктов и приёмов пищи)
export class FitatuAdapter {
  adapt(raw: {
    product_name?: string;
    name?: string;
    energy_kcal_100g?: number;
    kcal_per_100g?: number;
    protein_100g?: number;
    protein_per_100g?: number;
    fat_100g?: number;
    fat_per_100g?: number;
    carbs_100g?: number;
    carbs_per_100g?: number;
    portion_grams?: number;
    grams?: number;
    meal_category?: string;
    meal_type?: string;
  }): UnifiedMealData {
    const name = (raw.product_name || raw.name || 'Fitatu Product').trim();
    const kcal = Math.max(0, Number(raw.energy_kcal_100g ?? raw.kcal_per_100g) || 0);
    const protein = Math.max(0, Number(raw.protein_100g ?? raw.protein_per_100g) || 0);
    const fat = Math.max(0, Number(raw.fat_100g ?? raw.fat_per_100g) || 0);
    const carbs = Math.max(0, Number(raw.carbs_100g ?? raw.carbs_per_100g) || 0);
    const grams = Math.max(1, Number(raw.portion_grams ?? raw.grams) || 100);
    const mealType = (raw.meal_category || raw.meal_type || 'Перекус').trim();

    return {
      product: {
        name,
        kcal_per_100g: Number(kcal.toFixed(2)),
        protein_per_100g: Number(protein.toFixed(2)),
        fat_per_100g: Number(fat.toFixed(2)),
        carbs_per_100g: Number(carbs.toFixed(2)),
        external_source: 'FITATU',
      },
      grams: Number(grams.toFixed(2)),
      meal_type: mealType,
    };
  }
}
