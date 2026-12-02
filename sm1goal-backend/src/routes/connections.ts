import { Router } from 'express';
import prisma from '../lib/prisma';
import { authMiddleware } from '../middleware/auth';
import { externalProviderEnum, upsertConnectionSchema } from '../validation/schemas';

const router = Router();
router.use(authMiddleware);

const SAFE_CONNECTION_SELECT = {
  id: true,
  provider: true,
  is_active: true,
  last_synced_at: true,
} as const;

router.get('/', async (req, res, next) => {
  try {
    const connections = await prisma.external_connections.findMany({
      where: { user_id: req.userId! },
      select: SAFE_CONNECTION_SELECT,
      orderBy: { provider: 'asc' },
    });
    res.json(connections);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const data = upsertConnectionSchema.parse(req.body);
    const connection = await prisma.external_connections.upsert({
      where: {
        user_id_provider: {
          user_id: req.userId!,
          provider: data.provider,
        },
      },
      update: {
        ...(data.access_token !== undefined ? { access_token: data.access_token } : {}),
        is_active: data.is_active ?? true,
      },
      create: {
        user_id: req.userId!,
        provider: data.provider,
        access_token: data.access_token ?? `demo-${data.provider.toLowerCase()}-token`,
        is_active: data.is_active ?? true,
      },
      select: SAFE_CONNECTION_SELECT,
    });
    res.status(201).json(connection);
  } catch (err) {
    next(err);
  }
});

router.delete('/:provider', async (req, res, next) => {
  try {
    const provider = externalProviderEnum.parse(String(req.params.provider).toUpperCase());
    await prisma.external_connections.deleteMany({
      where: {
        user_id: req.userId!,
        provider,
      },
    });
    res.json({ message: `Подключение ${provider} удалено` });
  } catch (err) {
    next(err);
  }
});

export default router;
