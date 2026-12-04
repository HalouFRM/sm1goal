import { getStreakDays, streakTimeZone } from '../lib/streak';
import { Router } from 'express';
import prisma from '../lib/prisma';
import { authMiddleware } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { updateProfileSchema } from '../validation/schemas';
import { CalorieCalculatorContext } from '../patterns';

const router = Router();
router.use(authMiddleware);

function calculateTargetsFromUser(user: {
  goal: string | null;
  weight_kg: unknown;
  height_cm: number | null;
  age: number | null;
  gender: string | null;
}) {
  const calculator = new CalorieCalculatorContext(user.goal);
  return calculator.executeTargets({
    weightKg: Number(user.weight_kg || 75),
    heightCm: user.height_cm || 175,
    age: user.age || 25,
    gender: user.gender || 'MALE',
  });
}

router.get('/me', async (req, res, next) => {
  try {
    const timeZone = streakTimeZone.parse(req.query.timeZone);
    const user = await prisma.users.findUnique({ where: { id: req.userId! } });

    if (!user) {
      throw new HttpError(404, 'Nie znaleziono użytkownika');
    }

    const { password_hash: _, ...userWithoutPassword } = user;
    const streakDays = await getStreakDays(user.id, timeZone);
    res.json({ ...userWithoutPassword, streakDays });
  } catch (err) {
    next(err);
  }
});

router.get('/me/export', async (req, res, next) => {
  try {
    const user = await prisma.users.findUnique({
      where: { id: req.userId! },
      include: {
        workouts: {
          include: { workout_exercises: true },
          orderBy: { workout_date: 'desc' },
        },
        meals: {
          include: { food_products: true },
          orderBy: { consumed_at: 'desc' },
        },
      },
    });

    if (!user) throw new HttpError(404, 'Nie znaleziono użytkownika');

    const { password_hash: _, ...data } = user;
    res.set('Cache-Control', 'no-store');
    res.attachment('sm1goal-export.json').json(data);
  } catch (err) {
    next(err);
  }
});

router.put('/me', async (req, res, next) => {
  try {
    const data = updateProfileSchema.parse(req.body);
    const hasMetricsChange =
      data.weight_kg !== undefined ||
      data.height_cm !== undefined ||
      data.age !== undefined ||
      data.gender !== undefined ||
      data.goal !== undefined;
    const hasExplicitTargets =
      data.daily_calorie_target !== undefined ||
      data.daily_protein_target !== undefined ||
      data.daily_fat_target !== undefined ||
      data.daily_carbs_target !== undefined;

    const updated = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${req.userId!}::uuid FOR UPDATE`;
      let autoTargets:
        | {
            daily_calorie_target: number;
            daily_protein_target: number;
            daily_fat_target: number;
            daily_carbs_target: number;
          }
        | undefined;

      if (hasMetricsChange && !hasExplicitTargets) {
        const existing = await tx.users.findUnique({ where: { id: req.userId! } });
        if (!existing) {
          throw new HttpError(404, 'Nie znaleziono użytkownika');
        }
        const targets = calculateTargetsFromUser({
          goal: data.goal !== undefined ? data.goal : existing.goal,
          weight_kg: data.weight_kg !== undefined ? data.weight_kg : existing.weight_kg,
          height_cm: data.height_cm !== undefined ? data.height_cm : existing.height_cm,
          age: data.age !== undefined ? data.age : existing.age,
          gender: data.gender !== undefined ? data.gender : existing.gender,
        });
        autoTargets = {
          daily_calorie_target: targets.calories,
          daily_protein_target: targets.protein,
          daily_fat_target: targets.fat,
          daily_carbs_target: targets.carbs,
        };
      }

      return tx.users.update({
        where: { id: req.userId! },
        data: {
          ...data,
          ...autoTargets,
          updated_at: new Date(),
        },
    });

    });

    const { password_hash: _, ...userWithoutPassword } = updated;
    res.json(userWithoutPassword);
  } catch (err) {
    next(err);
  }
});

router.delete('/me', async (req, res, next) => {
  try {
    await prisma.users.delete({
      where: { id: req.userId! },
    });
    res.json({ message: 'Konto i powiązane dane zostały usunięte' });
  } catch (err) {
    next(err);
  }
});

router.post('/me/recalculate-target', async (req, res, next) => {
  try {
    const updated = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${req.userId!}::uuid FOR UPDATE`;
      const user = await tx.users.findUnique({ where: { id: req.userId! } });
      if (!user) {
        throw new HttpError(404, 'Nie znaleziono użytkownika');
      }

      const targets = calculateTargetsFromUser(user);

      return tx.users.update({
        where: { id: user.id },
        data: {
          daily_calorie_target: targets.calories,
          daily_protein_target: targets.protein,
          daily_fat_target: targets.fat,
          daily_carbs_target: targets.carbs,
          updated_at: new Date(),
        },
    });

    });

    const { password_hash: _, ...userWithoutPassword } = updated;
    res.json({ message: 'Zapotrzebowanie zaktualizowane', user: userWithoutPassword });
  } catch (err) {
    next(err);
  }
});

export default router;
