import { z } from 'zod';
import { HttpError } from '../middleware/errorHandler';

const dateQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Дата должна быть в формате YYYY-MM-DD')
    .optional(),
  tzOffset: z.coerce.number().int().min(-840).max(840).optional(),
});

export interface DateRange {
  gte: Date;
  lt: Date;
}

/**
 * Преобразует query-параметры `date` (YYYY-MM-DD) и `tzOffset` (смещение браузера в минутах)
 * в диапазон UTC [gte, lt) для фильтрации в Prisma. Если `date` не передана, возвращает undefined.
 */
export function parseDayRange(query: Record<string, unknown>): DateRange | undefined {
  if (query.from !== undefined || query.to !== undefined) {
    const { from, to } = z.object({
      from: z.iso.datetime(),
      to: z.iso.datetime(),
    }).parse(query);
    const gte = new Date(from);
    const lt = new Date(to);
    if (lt <= gte || lt.getTime() - gte.getTime() > 32 * 86400000) {
      throw new HttpError(400, 'Выберите период не более 31 дня');
    }
    return { gte, lt };
  }
  const rawDate = typeof query.date === 'string' && query.date !== 'all' ? query.date : undefined;
  const parsed = dateQuerySchema.parse({
    date: rawDate,
    tzOffset: query.tzOffset,
  });

  if (!parsed.date) return undefined;

  const tzOffset = parsed.tzOffset ?? 0;
  const start = new Date(`${parsed.date}T00:00:00.000Z`);
  start.setUTCMinutes(start.getUTCMinutes() + tzOffset);

  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { gte: start, lt: end };
}
