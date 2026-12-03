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
  console.error('[API Error]', err instanceof Error ? err.name : 'UnknownError');
  if (typeof err === 'object' && err && 'type' in err && err.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Nieprawidłowy JSON' });
    return;
  }

  if (typeof err === 'object' && err && 'type' in err && err.type === 'entity.too.large') {
    res.status(413).json({ error: 'Żądanie przekracza dozwolony rozmiar.' });
    return;
  }
  if (err instanceof Prisma.PrismaClientInitializationError) {
    res.status(503).json({ error: 'Baza danych jest chwilowo niedostępna. Spróbuj ponownie.' });
    return;
  }

  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  if (err instanceof ZodError) {
    const message = err.issues
      .map((issue) => (issue.path.length > 0 ? `${issue.path.join('.')}: ${issue.message}` : issue.message))
      .join('; ');
    res.status(400).json({ error: message || 'Nieprawidłowe dane' });
    return;
  }

  if (err instanceof TokenExpiredError) {
    res.status(401).json({ error: 'Sesja wygasła' });
    return;
  }

  if (err instanceof JsonWebTokenError) {
    res.status(401).json({ error: 'Nieprawidłowy token авторизации' });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (['P1001', 'P1002', 'P1017', 'P2024', 'P2028'].includes(err.code)) {
      res.status(503).json({ error: 'Baza danych jest chwilowo niedostępna. Spróbuj ponownie.' });
      return;
    }
    if (err.code === 'P2000' || err.code === 'P2020') {
      res.status(400).json({ error: 'Wartość poza dozwolonym zakresem' });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({ error: 'Nie znaleziono wpisu' });
      return;
    }
    if (err.code === 'P2002') {
      res.status(409).json({ error: 'Taki wpis już istnieje' });
      return;
    }
    if (err.code === 'P2003') {
      res.status(400).json({ error: 'Nieprawidłowe odwołanie do wpisu' });
      return;
    }
  }

  res.status(500).json({ error: 'Błąd serwera' });
}
