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
    const { exercises, workout_date, ...workoutFields } = data;
    if (data.route_points?.length) {
      if (data.type !== 'RUNNING') throw new HttpError(400, 'Trasa GPS jest dostępna dla biegania.');
      const metrics = calculateRouteMetrics(data.route_points);
      if (metrics.distance_km > 9999.99) throw new HttpError(400, 'Trasa jest zbyt długa.');
      workoutFields.distance_km = Math.round(metrics.distance_km * 100) / 100;
    }

    const workout = await prisma.workouts.create({
      data: {
        user_id: req.userId!,
        ...workoutFields,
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
    const { workout_date, ...workoutFields } = data;
    const nextType = data.type ?? existing.type;
    if (data.route_points?.length) {
      if (nextType !== 'RUNNING') throw new HttpError(400, 'Trasa GPS jest dostępna dla biegania.');
      const metrics = calculateRouteMetrics(data.route_points);
      if (metrics.distance_km > 9999.99) throw new HttpError(400, 'Trasa jest zbyt długa.');
      workoutFields.distance_km = Math.round(metrics.distance_km * 100) / 100;
    }
    if (nextType !== 'RUNNING') workoutFields.route_points = [];
    const exercises = nextType === 'STRENGTH' ? data.exercises : [];
    delete workoutFields.exercises;
    if (data.type !== undefined && data.type !== existing.type && nextType === 'STRENGTH') {
      workoutFields.distance_km = null;
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (exercises !== undefined) {
        await tx.workout_exercises.deleteMany({ where: { workout_id: id } });
      }

      return tx.workouts.update({
        where: { id },
        data: {
          ...workoutFields,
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
    const adapted = adapter.adapt(payload);
    const { exercises, ...fields } = createWorkoutSchema.parse(adapted);
    const normalized = { ...fields, source: adapted.source };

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
