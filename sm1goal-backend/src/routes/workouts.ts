import { estimateWorkoutEnergy, MAX_WORKOUT_KCAL, type WorkoutIntensity } from '../lib/workoutEnergy';
import { pagination } from '../lib/pagination';
import { calculateRouteMetrics } from '../lib/routeMetrics';
import { routePointsSchema } from '../validation/schemas';
import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authMiddleware } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { createWorkoutSchema, syncWorkoutSchema, updateWorkoutSchema } from '../validation/schemas';
import { parseDayRange } from '../lib/dateRange';
import { HevyAdapter, StravaAdapter } from '../patterns';

async function estimatedCalories(userId: string, type: 'STRENGTH' | 'RUNNING' | 'CARDIO', minutes: number, distanceKm?: number | null, intensity: WorkoutIntensity = 'MODERATE') {
  const user = await prisma.users.findUniqueOrThrow({ where: { id: userId }, select: { weight_kg: true } });
  const calories = estimateWorkoutEnergy({ type, minutes, distanceKm, intensity, weightKg: user.weight_kg == null ? null : Number(user.weight_kg) });
  if (calories > MAX_WORKOUT_KCAL) throw new HttpError(400, 'Sprawdź czas, dystans i masę ciała: oszacowanie energii przekracza dozwolony zakres.');
  return calories;
}
function requiresEstimate(data: { calorie_mode?: string; calories_burned?: number | null }) {
  if (data.calorie_mode === 'MANUAL' && data.calories_burned == null) throw new HttpError(400, 'Podaj ręcznie wydatek energetyczny lub wybierz tryb automatyczny.');
  return data.calorie_mode === 'AUTO' || data.calories_burned == null;
}

const router = Router();
router.use(authMiddleware);

router.get('/', async (req, res, next) => {
  try {
    const dayRange = parseDayRange(req.query);
    const workouts = await prisma.workouts.findMany({
      ...pagination(req.query),
      where: {
        user_id: req.userId!,
        ...(dayRange ? { workout_date: dayRange } : {}),
      },
      include: { workout_exercises: true },
      orderBy: { workout_date: 'desc' },
    });
    res.json(workouts);
  } catch (err) {
    next(err);
  }
});

router.post('/route-metrics', async (req, res, next) => {
  try { res.json(calculateRouteMetrics(routePointsSchema.min(2).parse(req.body.points))); }
  catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const data = createWorkoutSchema.parse(req.body);
    const { exercises, workout_date, calorie_mode: _mode, ...workoutFields } = data;
    if (data.route_points?.length === 1) throw new HttpError(400, 'Trasa wymaga co najmniej dwóch punktów GPS.');
    if (data.route_points?.length) {
      if (data.type !== 'RUNNING') throw new HttpError(400, 'Trasa GPS jest dostępna dla biegania.');
      const metrics = calculateRouteMetrics(data.route_points);
      if (metrics.distance_km > 9999.99) throw new HttpError(400, 'Trasa jest zbyt długa.');
      workoutFields.distance_km = Math.round(metrics.distance_km * 100) / 100;
      workoutFields.duration_minutes = Math.max(1, Math.round(metrics.duration_seconds / 60));
    }

    workoutFields.intensity = data.type === 'STRENGTH' ? data.intensity ?? 'MODERATE' : 'MODERATE';
    workoutFields.calories_burned = requiresEstimate(data)
      ? await estimatedCalories(req.userId!, data.type, workoutFields.duration_minutes, workoutFields.distance_km, workoutFields.intensity)
      : data.calories_burned!;

    const workout = await prisma.workouts.create({
      data: {
        user_id: req.userId!,
        ...workoutFields,
        calories_burned: workoutFields.calories_burned ?? undefined,
        calorie_mode: requiresEstimate(data) ? 'AUTO' : 'MANUAL',
        workout_date: workout_date ? new Date(workout_date) : new Date(),
        ...(exercises && exercises.length > 0
          ? {
              workout_exercises: {
                create: exercises,
              },
            }
          : {}),
      },
      include: { workout_exercises: true },
    });

    res.status(201).json(workout);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = z.uuid().parse(req.params.id);
    const existing = await prisma.workouts.findUnique({ where: { id } });
    if (!existing) {
      throw new HttpError(404, 'Nie znaleziono treningu');
    }
    if (existing.user_id !== req.userId!) {
      throw new HttpError(403, 'Nie masz uprawnień do edycji tego treningu');
    }

    const data = updateWorkoutSchema.parse(req.body);
    const { workout_date, calorie_mode: _mode, ...workoutFields } = data;
    const nextType = data.type ?? existing.type;
    if (data.route_points?.length === 1) throw new HttpError(400, 'Trasa wymaga co najmniej dwóch punktów GPS.');
    if (data.route_points?.length) {
      if (nextType !== 'RUNNING') throw new HttpError(400, 'Trasa GPS jest dostępna dla biegania.');
      const metrics = calculateRouteMetrics(data.route_points);
      if (metrics.distance_km > 9999.99) throw new HttpError(400, 'Trasa jest zbyt długa.');
      workoutFields.distance_km = Math.round(metrics.distance_km * 100) / 100;
      workoutFields.duration_minutes = Math.max(1, Math.round(metrics.duration_seconds / 60));
    }
    if (nextType !== 'RUNNING') { workoutFields.route_points = []; workoutFields.distance_km = null; }
    const exercises = nextType === 'STRENGTH' ? data.exercises : [];
    delete workoutFields.exercises;

    workoutFields.intensity = nextType === 'STRENGTH' ? data.intensity ?? existing.intensity : 'MODERATE';
    const recalculate = data.intensity !== undefined || data.calorie_mode !== undefined || data.calories_burned !== undefined || data.type !== undefined || data.duration_minutes !== undefined || data.distance_km !== undefined || data.route_points !== undefined;
    let calorieMode = existing.calorie_mode;
    if (recalculate) {
      if (data.calorie_mode === 'MANUAL' && data.calories_burned == null) throw new HttpError(400, 'Podaj ręcznie wydatek energetyczny lub wybierz tryb automatyczny.');
      const auto = data.calorie_mode === 'AUTO' || (data.calorie_mode !== 'MANUAL' && (data.calories_burned === null || (data.calories_burned === undefined && existing.calorie_mode === 'AUTO')));
      calorieMode = auto ? 'AUTO' : 'MANUAL';
      workoutFields.calories_burned = auto
        ? await estimatedCalories(req.userId!, nextType, workoutFields.duration_minutes ?? existing.duration_minutes,
          workoutFields.distance_km !== undefined ? workoutFields.distance_km : existing.distance_km == null ? null : Number(existing.distance_km), workoutFields.intensity)
        : data.calories_burned ?? existing.calories_burned;
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (exercises !== undefined) {
        await tx.workout_exercises.deleteMany({ where: { workout_id: id } });
      }

      return tx.workouts.update({
        where: { id },
        data: {
          ...workoutFields,
          calories_burned: workoutFields.calories_burned ?? undefined,
          calorie_mode: calorieMode,
          ...(workout_date ? { workout_date: new Date(workout_date) } : {}),
          ...(exercises && exercises.length > 0
            ? {
                workout_exercises: {
                  create: exercises,
                },
              }
            : {}),
        },
        include: { workout_exercises: true },
      });
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = z.uuid().parse(req.params.id);
    const existing = await prisma.workouts.findUnique({ where: { id } });
    if (!existing) {
      throw new HttpError(404, 'Nie znaleziono treningu');
    }
    if (existing.user_id !== req.userId!) {
      throw new HttpError(403, 'Nie masz uprawnień do usunięcia tego treningu');
    }

    await prisma.workouts.delete({ where: { id } });
    res.json({ message: 'Trening usunięty' });
  } catch (err) {
    next(err);
  }
});

router.post('/sync', async (req, res, next) => {
  try {
    const { provider, payload, workout_date } = syncWorkoutSchema.parse(req.body);
    const adapter = provider === 'STRAVA' ? new StravaAdapter() : new HevyAdapter();
    const user = await prisma.users.findUniqueOrThrow({ where: { id: req.userId! }, select: { weight_kg: true } });
    const adapted = adapter.adapt(payload, user.weight_kg == null ? undefined : Number(user.weight_kg));
    const { exercises, calorie_mode: _mode, ...fields } = createWorkoutSchema.parse(adapted);
    const normalized = { ...fields, calories_burned: fields.calories_burned ?? 0, source: adapted.source };

    const workout = await prisma.$transaction(async (tx) => {
      const created = await tx.workouts.create({
        data: {
          user_id: req.userId!,
          ...normalized,
          ...(workout_date ? { workout_date: new Date(workout_date) } : {}),
          ...(exercises && exercises.length > 0
            ? {
                workout_exercises: {
                  create: exercises,
                },
              }
            : {}),
        },
        include: { workout_exercises: true },
      });

      await tx.external_connections.updateMany({
        where: { user_id: req.userId!, provider, is_active: true },
        data: { last_synced_at: new Date() },
      });

      return created;
    });

    res.status(201).json({ message: `Синхронизировано через ${provider} Adapter`, workout });
  } catch (err) {
    next(err);
  }
});

export default router;
