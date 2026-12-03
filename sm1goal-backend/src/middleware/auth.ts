import { Request, Response, NextFunction } from 'express';
import type { Role } from '@prisma/client';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma';

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      userRole?: Role;
    }
  }
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Wymagane logowanie' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Wymagane logowanie' });
    return;
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    next(new Error('JWT_SECRET is not configured'));
    return;
  }

  try {
    const decoded = jwt.verify(token, secret) as { userId?: string };
    if (!decoded.userId) {
      res.status(401).json({ error: 'Nieprawidłowy token' });
      return;
    }
    const user = await prisma.users.findUnique({
      where: { id: decoded.userId },
      select: { id: true, role: true, isBlocked: true },
    });
    if (!user) {
      res.status(401).json({ error: 'Sesja jest nieważna' });
      return;
    }
    if (user.isBlocked) {
      res.status(403).json({ error: 'Konto jest zablokowane' });
      return;
    }
    req.userRole = user.role;
    req.userId = user.id;
    next();
  } catch (err) {
    next(err);
  }
}
