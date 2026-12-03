import { Router } from 'express';
import { Prisma } from '@prisma/client';
import prisma from '../lib/prisma';
import { authMiddleware } from '../middleware/auth';
import { parseDayRange } from '../lib/dateRange';

const router = Router();
router.use(authMiddleware);
router.get('/', async (req, res, next) => {
  try {
    const range = parseDayRange(req.query);
    const mealDate = range ? Prisma.sql`AND m.consumed_at >= ${range.gte} AND m.consumed_at < ${range.lt}` : Prisma.empty;
    const [nutrition] = await prisma.$queryRaw<Array<{ kcal: number; protein: number; fat: number; carbs: number }>>(Prisma.sql`
      SELECT COALESCE(SUM(p.kcal_per_100g * m.grams / 100), 0)::float8 AS kcal,
             COALESCE(SUM(p.protein_per_100g * m.grams / 100), 0)::float8 AS protein,
             COALESCE(SUM(p.fat_per_100g * m.grams / 100), 0)::float8 AS fat,
             COALESCE(SUM(p.carbs_per_100g * m.grams / 100), 0)::float8 AS carbs
      FROM meals m JOIN food_products p ON p.id = m.product_id
      WHERE m.user_id = ${req.userId!}::uuid ${mealDate}`);
    const activity = await prisma.workouts.aggregate({
      where: { user_id: req.userId!, ...(range ? { workout_date: range } : {}) },
      _count: true, _sum: { calories_burned: true, duration_minutes: true, distance_km: true },
    });
    res.json({ ...nutrition, burned: activity._sum.calories_burned ?? 0, workouts: activity._count, minutes: activity._sum.duration_minutes ?? 0, distance: Number(activity._sum.distance_km ?? 0) });
  } catch (err) { next(err); }
});
export default router;
