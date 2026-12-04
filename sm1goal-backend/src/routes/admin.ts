import { createProductSchema } from '../validation/schemas';
import { pagination } from '../lib/pagination';
import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authMiddleware } from '../middleware/auth';
import { requireAdmin } from '../middleware/requireRole';
import { HttpError } from '../middleware/errorHandler';

const router = Router();
router.use(authMiddleware, requireAdmin);
const userSelect = { id: true, email: true, full_name: true, role: true, isBlocked: true, created_at: true } as const;
function userDto(user: { id: string; email: string; full_name: string; role: string; isBlocked: boolean; created_at: Date }) {
  return { id: user.id, email: user.email, name: user.full_name, role: user.role, isBlocked: user.isBlocked, createdAt: user.created_at };
}
router.get('/overview', async (_req, res, next) => {
  const started = performance.now();
  try {
    const [totalUsers, activeUsers, blockedUsers, adminCount, totalWorkouts, totalMeals, totalProducts, recent] = await prisma.$transaction([
      prisma.users.count(), prisma.users.count({ where: { isBlocked: false } }),
      prisma.users.count({ where: { isBlocked: true } }), prisma.users.count({ where: { role: 'ADMIN' } }),
      prisma.workouts.count(), prisma.meals.count(), prisma.food_products.count(),
      prisma.users.findMany({ take: 5, orderBy: [{ created_at: 'desc' }, { id: 'asc' }], select: userSelect }),
    ], { isolationLevel: 'RepeatableRead' });
    res.json({ totalUsers, activeUsers, blockedUsers, adminCount, totalWorkouts, totalMeals, totalProducts,
      recentUsers: recent.map(user => ({ ...userDto(user), isActive: !user.isBlocked })),
      systemStatus: { database: 'ok', responseTimeMs: Math.round(performance.now() - started) },
    });
  } catch (err) { next(err); }
});
router.get('/users', async (req, res, next) => {
  try {
    const { q, role, status } = z.object({ q: z.string().trim().max(200).default(''), role: z.enum(['USER', 'ADMIN']).optional(), status: z.enum(['active', 'blocked']).optional() }).parse(req.query);
    res.json((await prisma.users.findMany({ ...pagination(req.query), where: {
      ...(q ? { OR: [{ email: { contains: q, mode: 'insensitive' as const } }, { full_name: { contains: q, mode: 'insensitive' as const } }] } : {}),
      ...(role ? { role } : {}), ...(status ? { isBlocked: status === 'blocked' } : {}),
    }, select: userSelect, orderBy: [{ created_at: 'desc' }, { id: 'asc' }] })).map(userDto));
  } catch (err) { next(err); }
});
router.patch('/users/:id/role', async (req, res, next) => {
  try {
    const id = z.uuid().parse(req.params.id);
    const { role } = z.object({ role: z.enum(['USER', 'ADMIN']) }).parse(req.body);
    if (id === req.userId && role !== 'ADMIN') throw new HttpError(403, 'Nie można odebrać sobie roli administratora');
    res.json(userDto(await prisma.users.update({ where: { id }, data: { role, updated_at: new Date() }, select: userSelect })));
  } catch (err) { next(err); }
});
router.patch('/users/:id/block', async (req, res, next) => {
  try {
    const id = z.uuid().parse(req.params.id);
    const { isBlocked } = z.object({ isBlocked: z.boolean() }).parse(req.body);
    if (id === req.userId && isBlocked) throw new HttpError(403, 'Nie można zablokować własnego konta administratora');
    res.json(userDto(await prisma.users.update({ where: { id }, data: { isBlocked, updated_at: new Date() }, select: userSelect })));
  } catch (err) { next(err); }
});
router.get('/products', async (req, res, next) => {
  try {
    const q = z.string().trim().max(200).parse(req.query.q ?? '');
    res.json(await prisma.food_products.findMany({ ...pagination(req.query), where: q ? { name: { contains: q, mode: 'insensitive' } } : {}, orderBy: [{ name: 'asc' }, { id: 'asc' }] }));
  } catch (err) { next(err); }
});
router.post('/products', async (req, res, next) => {
  try { res.status(201).json(await prisma.food_products.create({ data: createProductSchema.parse(req.body) })); }
  catch (err) { next(err); }
});
router.patch('/products/:id', async (req, res, next) => {
  try {
    const id = z.uuid().parse(req.params.id);
    const data = createProductSchema.partial().refine(value => Object.keys(value).length > 0, 'Podaj dane produktu').parse(req.body);
    res.json(await prisma.food_products.update({ where: { id }, data }));
  } catch (err) {
    if (typeof err === 'object' && err && 'code' in err && err.code === 'P2003') return next(new HttpError(409, 'Produkt jest używany w dziennikach żywieniowych'));
    next(err);
  }
});
router.delete('/products/:id', async (req, res, next) => {
  try {
    const id = z.uuid().parse(req.params.id);
    try { await prisma.food_products.delete({ where: { id } }); }
    catch (err) {
      if (typeof err === 'object' && err && 'code' in err && err.code === 'P2003') throw new HttpError(409, 'Produkt jest używany w dziennikach żywieniowych');
      throw err;
    }
    res.json({ message: 'Produkt usunięty' });
  } catch (err) { next(err); }
});
export default router;
