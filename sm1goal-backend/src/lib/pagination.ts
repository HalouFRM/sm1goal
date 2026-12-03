import { z } from 'zod';

export function pagination(query: Record<string, unknown>) {
  const parsed = z.object({ limit: z.coerce.number().int().min(1).max(500).optional(), offset: z.coerce.number().int().min(0).optional() }).parse(query);
  return { ...(parsed.limit !== undefined ? { take: parsed.limit } : {}), ...(parsed.offset !== undefined ? { skip: parsed.offset } : {}) };
}
