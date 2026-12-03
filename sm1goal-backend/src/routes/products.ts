import { pagination } from '../lib/pagination';
import { Router } from 'express';
import { z } from 'zod';
import { searchFitatuCatalog, isCatalogFresh } from '../lib/fitatuCatalog';
import prisma from '../lib/prisma';
import { authMiddleware } from '../middleware/auth';
import { createProductSchema } from '../validation/schemas';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const products = await prisma.food_products.findMany({
      ...pagination(req.query),
      where: q ? { name: { contains: q, mode: 'insensitive' } } : undefined,
      orderBy: { name: 'asc' },
    });
    res.json(products);
  } catch (err) {
    next(err);
  }
});

router.get('/fitatu', authMiddleware, async (req, res, next) => {
  try {
    const q = z.string().trim().min(2).max(100).parse(req.query.q);
    const cached = await prisma.food_products.findMany({
      where: {
        external_catalog_id: { not: null },
        name: { contains: q, mode: 'insensitive' },
      },
      orderBy: { name: 'asc' },
      take: 10,
    });
    if (cached.length) {
      if (!isCatalogFresh(q)) void searchFitatuCatalog(q).catch(() => {});
      res.set('X-Catalog-Source', 'cache');
      res.json(cached);
      return;
    }
    res.json(await searchFitatuCatalog(q));
  } catch (err) {
    next(err);
  }
});

router.post('/', authMiddleware, async (req, res, next) => {
  try {
    const data = createProductSchema.parse(req.body);
    const product = await prisma.food_products.create({
      data,
    });
    res.status(201).json(product);
  } catch (err) {
    next(err);
  }
});

export default router;
