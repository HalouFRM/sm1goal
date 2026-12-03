import { authMiddleware } from '../middleware/auth';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma';
import { loginSchema, registerSchema } from '../validation/schemas';
import { HttpError } from '../middleware/errorHandler';

const router = Router();

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }
  return secret;
}

router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const email = data.email.toLowerCase();
    const secret = getJwtSecret();

    const existing = await prisma.users.findUnique({ where: { email } });
    if (existing?.isBlocked) throw new HttpError(403, 'Аккаунт заблокирован');
    if (existing) {
      throw new HttpError(409, 'Пользователь с таким email уже зарегистрирован');
    }

    const password_hash = await bcrypt.hash(data.password, 10);
    const user = await prisma.users.create({
      data: {
        email,
        password_hash,
        full_name: data.full_name,
        role: 'USER',
      },
    });

    if (user.isBlocked) throw new HttpError(403, 'Аккаунт заблокирован');
    const token = jwt.sign({ userId: user.id, role: user.role }, secret, { expiresIn: '7d' });
    const { password_hash: _, ...userWithoutPassword } = user;
    res.status(201).json({ token, user: userWithoutPassword });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const email = data.email.toLowerCase();
    const secret = getJwtSecret();

    const user = await prisma.users.findUnique({ where: { email } });
    if (!user) {
      throw new HttpError(401, 'Неверный email или пароль');
    }

    const valid = await bcrypt.compare(data.password, user.password_hash);
    if (!valid) {
      throw new HttpError(401, 'Неверный email или пароль');
    }

    if (user.isBlocked) throw new HttpError(403, 'Аккаунт заблокирован');
    const token = jwt.sign({ userId: user.id, role: user.role }, secret, { expiresIn: '7d' });
    const { password_hash: _, ...userWithoutPassword } = user;
    res.json({ token, user: userWithoutPassword });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authMiddleware, async (req, res, next) => {
  try {
    const user = await prisma.users.findUnique({ where: { id: req.userId! } });
    if (!user) throw new HttpError(401, 'Сессия недействительна');
    const { password_hash: _, ...safeUser } = user;
    res.json(safeUser);
  } catch (err) { next(err); }
});

export default router;
