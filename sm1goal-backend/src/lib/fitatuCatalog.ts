import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { z } from 'zod';
import prisma from './prisma';
import { HttpError } from '../middleware/errorHandler';

const product = z.object({
  external_catalog_id: z.string().regex(/^FITATU:\d+$/),
  name: z.string().trim().min(1).max(200),
  kcal_per_100g: z.number().min(0).max(9999.99),
  protein_per_100g: z.number().min(0).max(999.99),
  fat_per_100g: z.number().min(0).max(999.99),
  carbs_per_100g: z.number().min(0).max(999.99),
});

const unavailable = 'Nie udało się pobrać danych z zewnętrznej bazy. Możesz wprowadzić dane ręcznie.';
const inFlight = new Map<string, Promise<Awaited<ReturnType<typeof fetchCatalog>>>>();
const refreshed = new Map<string, number>();
let queue: Promise<unknown> = Promise.resolve();
let pending = 0;

export function isCatalogFresh(query: string): boolean {
  return Date.now() - (refreshed.get(query.trim().toLowerCase()) ?? 0) < 15 * 60 * 1000;
}

export async function searchFitatuCatalog(query: string) {
  const key = query.trim().toLowerCase();
  const existing = inFlight.get(key);
  if (existing) return existing;
  if (pending >= 4) throw new HttpError(429, 'Zbyt wiele zapytań. Spróbuj ponownie za chwilę.');
  pending++;
  const task = queue.then(() => fetchCatalog(query));
  queue = task.catch(() => {});
  inFlight.set(key, task);
  try {
    const result = await task;
    if (refreshed.size >= 500) refreshed.delete(refreshed.keys().next().value!);
    refreshed.set(key, Date.now());
    return result;
  } finally {
    pending--;
    inFlight.delete(key);
  }
}

async function fetchCatalog(query: string) {
  if (process.env.FITATU_CATALOG_ENABLED !== 'true') {
    throw new HttpError(503, unavailable);
  }

  const search = new Promise<string>((resolveSearch, rejectSearch) => {
    const child = execFile(
      process.env.FITATU_PYTHON || 'python3',
      [resolve(__dirname, '../../integrations/fitatu_search.py')],
      { timeout: 12000, maxBuffer: 128 * 1024 },
      (error, stdout) => error ? rejectSearch(error) : resolveSearch(stdout)
    );
    child.stdin?.on('error', rejectSearch);
    child.stdin?.end(JSON.stringify({ query }));
  });

  let externalProducts: z.infer<typeof product>[];
  try {
    const rows = z.array(z.unknown()).max(5).parse(JSON.parse(await search));
    externalProducts = rows.flatMap((row) => {
      const parsed = product.safeParse(row);
      return parsed.success ? [parsed.data] : [];
    });
    if (rows.length && !externalProducts.length) throw new Error('Unsupported Fitatu response');
  } catch {
    throw new HttpError(503, unavailable);
  }

  return prisma.$transaction(externalProducts.map((data) => prisma.food_products.upsert({
    where: { external_catalog_id: data.external_catalog_id },
    update: {},
    create: { ...data, external_source: 'FITATU' },
  })));
}
