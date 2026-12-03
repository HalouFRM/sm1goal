import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authMiddleware } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';

const router = Router();
router.use(authMiddleware);
let refreshing: Promise<void> | undefined;
let retryAfter = 0;
const exerciseSchema = z.object({
  id: z.string().min(1).max(200), name: z.string().min(1).max(200),
  category: z.string(), primaryMuscles: z.array(z.string()), equipment: z.string().nullable(),
});
async function refreshCatalog() {
  if (refreshing) return refreshing;
  if (Date.now() < retryAfter) return;
  refreshing = (async () => {
    const response = await fetch('https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json', { signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error('Exercise provider unavailable');
    const rows = z.array(exerciseSchema).min(1).max(5000).parse(await response.json());
    await prisma.$transaction([
      prisma.exercise_catalog.deleteMany(),
      prisma.exercise_catalog.createMany({ data: rows.map((row) => ({
        id: row.id, name: row.name, category: row.category,
        muscles: row.primaryMuscles, equipment: row.equipment,
      })) }),
    ]);
  })();
  try { await refreshing; }
  catch (err) { retryAfter = Date.now() + 60000; throw err; }
  finally { refreshing = undefined; }
}
router.get('/', async (req, res, next) => {
  try {
    const q = z.string().trim().max(100).parse(req.query.q ?? '');
    const muscle = z.string().trim().max(50).parse(req.query.muscle ?? '');
    const newest = await prisma.exercise_catalog.findFirst({ orderBy: { refreshed_at: 'desc' } });
    if (!newest) {
      try { await refreshCatalog(); }
      catch { throw new HttpError(503, 'Wyszukiwarka ćwiczeń jest niedostępna. Wpisz ćwiczenie ręcznie.'); }
    } else if (Date.now() - newest.refreshed_at.getTime() > 86400000) {
      void refreshCatalog().catch(() => {});
    }
    const rows = await prisma.exercise_catalog.findMany({
      where: { ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}), ...(muscle ? { muscles: { has: muscle } } : {}) },
      orderBy: { name: 'asc' }, take: 50,
    });
    res.json(rows);
  } catch (err) { next(err); }
});
export default router;
