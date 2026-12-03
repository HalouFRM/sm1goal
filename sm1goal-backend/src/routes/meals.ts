import { pagination } from '../lib/pagination';
import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authMiddleware } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { createMealSchema, syncMealSchema } from '../validation/schemas';
import { parseDayRange } from '../lib/dateRange';
import { FitatuAdapter } from '../patterns';

const router = Router();
router.use(authMiddleware);

router.get('/', async (req, res, next) => {
  try {
    const dayRange = parseDayRange(req.query);
    const meals = await prisma.meals.findMany({
      ...pagination(req.query),
      where: {
        user_id: req.userId!,
        ...(dayRange ? { consumed_at: dayRange } : {}),
      },
      include: { food_products: true },
      orderBy: { consumed_at: 'desc' },
    });
    res.json(meals);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const data = createMealSchema.parse(req.body);

    const product = await prisma.food_products.findUnique({
      where: { id: data.product_id },
    });
    if (!product) {
      throw new HttpError(404, 'Nie znaleziono produktu');
    }

    const meal = await prisma.meals.create({
      data: {
        user_id: req.userId!,
        product_id: data.product_id,
        grams: data.grams,
        meal_type: data.meal_type,
        ...(data.consumed_at ? { consumed_at: new Date(data.consumed_at) } : {}),
      },
      include: { food_products: true },
    });

    res.status(201).json(meal);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = z.uuid().parse(req.params.id);
    const existing = await prisma.meals.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, 'Nie znaleziono posiłku');
    if (existing.user_id !== req.userId!) throw new HttpError(403, 'Nie masz uprawnień do edycji tego wpisu');
    const data = createMealSchema.partial().parse(req.body);
    const { consumed_at, ...fields } = data;
    const meal = await prisma.meals.update({
      where: { id: z.uuid().parse(req.params.id), user_id: req.userId! },
      data: {
        ...fields,
        ...(consumed_at ? { consumed_at: new Date(consumed_at) } : {}),
      },
      include: { food_products: true },
    });
    res.json(meal);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = z.uuid().parse(req.params.id);
    const existing = await prisma.meals.findUnique({ where: { id } });
    if (!existing) {
      throw new HttpError(404, 'Nie znaleziono posiłku');
    }
    if (existing.user_id !== req.userId!) {
      throw new HttpError(403, 'Nie masz uprawnień do usunięcia tego wpisu');
    }

    await prisma.meals.delete({ where: { id } });
    res.json({ message: 'Posiłek usunięty' });
  } catch (err) {
    next(err);
  }
});

router.post('/sync', async (req, res, next) => {
  try {
    const { provider, payload, consumed_at } = syncMealSchema.parse(req.body);
    const normalized = new FitatuAdapter().adapt(payload);

    const meal = await prisma.$transaction(async (tx) => {
      let product = await tx.food_products.findFirst({
        where: { name: { equals: normalized.product.name, mode: 'insensitive' } },
      });

      if (!product) {
        product = await tx.food_products.create({
          data: normalized.product,
        });
      }

      const createdMeal = await tx.meals.create({
        data: {
          user_id: req.userId!,
          product_id: product.id,
          grams: normalized.grams,
          meal_type: normalized.meal_type,
          ...(consumed_at ? { consumed_at: new Date(consumed_at) } : {}),
        },
        include: { food_products: true },
      });

      await tx.external_connections.updateMany({
        where: { user_id: req.userId!, provider, is_active: true },
        data: { last_synced_at: new Date() },
      });

      return createdMeal;
    });

    res.status(201).json({ message: `Синхронизировано через ${provider} Adapter`, meal });
  } catch (err) {
    next(err);
  }
});

export default router;
