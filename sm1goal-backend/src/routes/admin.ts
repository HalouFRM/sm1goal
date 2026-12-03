import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authMiddleware } from '../middleware/auth';
import { requireRole } from '../middleware/requireRole';
import { HttpError } from '../middleware/errorHandler';

const router = Router();
router.use(authMiddleware, requireRole('ADMIN'));
const userSelect = { id: true, email: true, full_name: true, role: true, isBlocked: true, created_at: true } as const;
function userDto(user: { id: string; email: string; full_name: string; role: string; isBlocked: boolean; created_at: Date }) {
  return { id: user.id, email: user.email, name: user.full_name, role: user.role, isBlocked: user.isBlocked, createdAt: user.created_at };
}
router.get('/users', async (_req, res, next) => {
  try { res.json((await prisma.users.findMany({ select: userSelect, orderBy: { created_at: 'desc' } })).map(userDto)); }
  catch (err) { next(err); }
});
router.patch('/users/:id/role', async (req, res, next) => {
  try {
    const id = z.uuid().parse(req.params.id);
    const { role } = z.object({ role: z.enum(['USER', 'ADMIN']) }).parse(req.body);
    if (id === req.userId && role !== 'ADMIN') throw new HttpError(403, 'Нельзя снять роль администратора с самого себя');
    res.json(userDto(await prisma.users.update({ where: { id }, data: { role, updated_at: new Date() }, select: userSelect })));
  } catch (err) { next(err); }
});
router.patch('/users/:id/block', async (req, res, next) => {
  try {
    const id = z.uuid().parse(req.params.id);
    const { isBlocked } = z.object({ isBlocked: z.boolean() }).parse(req.body);
    res.json(userDto(await prisma.users.update({ where: { id }, data: { isBlocked, updated_at: new Date() }, select: userSelect })));
  } catch (err) { next(err); }
});
router.get('/products', async (req, res, next) => {
  try {
    const q = z.string().trim().max(200).parse(req.query.q ?? '');
    res.json(await prisma.food_products.findMany({ where: q ? { name: { contains: q, mode: 'insensitive' } } : {}, orderBy: { name: 'asc' } }));
  } catch (err) { next(err); }
});
router.delete('/products/:id', async (req, res, next) => {
  try {
    const id = z.uuid().parse(req.params.id);
    try { await prisma.food_products.delete({ where: { id } }); }
    catch (err) {
      if (typeof err === 'object' && err && 'code' in err && err.code === 'P2003') throw new HttpError(409, 'Продукт используется в дневниках питания');
      throw err;
    }
    res.json({ message: 'Продукт удалён' });
  } catch (err) { next(err); }
});
export default router;
