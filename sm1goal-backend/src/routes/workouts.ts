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

router.post('/', async (req, res, next) => {
  try {
    const data = createWorkoutSchema.parse(req.body);
    const { exercises, workout_date, ...workoutFields } = data;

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
      throw new HttpError(404, 'Тренировка не найдена');
    }
    if (existing.user_id !== req.userId!) {
      throw new HttpError(403, 'Нет прав для редактирования этой тренировки');
    }

    const data = updateWorkoutSchema.parse(req.body);
    const { workout_date, ...workoutFields } = data;
    const nextType = data.type ?? existing.type;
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
      throw new HttpError(404, 'Тренировка не найдена');
    }
    if (existing.user_id !== req.userId!) {
      throw new HttpError(403, 'Нет прав для удаления этой тренировки');
    }

    await prisma.workouts.delete({ where: { id } });
    res.json({ message: 'Тренировка удалена' });
  } catch (err) {
    next(err);
  }
});

router.post('/sync', async (req, res, next) => {
  try {
    const { provider, payload, workout_date } = syncWorkoutSchema.parse(req.body);
    const adapter = provider === 'STRAVA' ? new StravaAdapter() : new HevyAdapter();
    const { exercises, ...normalized } = adapter.adapt(payload);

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
