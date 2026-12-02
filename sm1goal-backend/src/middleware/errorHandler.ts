import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error('[API Error]', err);

  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  if (err instanceof ZodError) {
    const message = err.issues
      .map((issue) => (issue.path.length > 0 ? `${issue.path.join('.')}: ${issue.message}` : issue.message))
      .join('; ');
    res.status(400).json({ error: message || 'Ошибка валидации данных' });
    return;
  }

  if (err instanceof TokenExpiredError) {
    res.status(401).json({ error: 'Срок действия токена истёк' });
    return;
  }

  if (err instanceof JsonWebTokenError) {
    res.status(401).json({ error: 'Недействительный токен авторизации' });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2025') {
      res.status(404).json({ error: 'Запись не найдена' });
      return;
    }
    if (err.code === 'P2002') {
      res.status(409).json({ error: 'Запись с такими данными уже существует' });
      return;
    }
    if (err.code === 'P2003') {
      res.status(400).json({ error: 'Некорректная ссылка на связанную запись' });
      return;
    }
  }

  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
}
