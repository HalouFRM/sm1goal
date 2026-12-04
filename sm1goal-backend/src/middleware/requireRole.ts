import { Request, Response, NextFunction } from 'express';
import type { Role } from '@prisma/client';

export function requireRole(role: Role) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.userRole !== role) {
      res.status(403).json({ error: 'Brak uprawnień' });
      return;
    }
    next();
  };
}

export const requireAdmin = requireRole('ADMIN');
