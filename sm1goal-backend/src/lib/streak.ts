import { z } from 'zod';
import prisma from './prisma';

export const streakTimeZone = z.string().max(100).refine(value => {
  try { new Intl.DateTimeFormat('pl-PL', { timeZone: value }); return true; } catch { return false; }
}, 'Nieprawidłowa strefa czasowa').default('UTC');

/** Work with calendar dates, never 24-hour timestamp gaps (DST days can differ). */
export function countStreak(days: string[], today: string): number {
  const active = new Set(days);
  const cursor = new Date(`${today}T00:00:00Z`);
  if (!active.has(today)) cursor.setUTCDate(cursor.getUTCDate() - 1);
  let count = 0;
  while (active.has(cursor.toISOString().slice(0, 10))) {
    count++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return count;
}

export async function getStreakDays(userId: string, timeZone: string): Promise<number> {
  const rows = await prisma.$queryRaw<{ day: string; today: string }[]>`
    WITH activity AS (
      SELECT (consumed_at AT TIME ZONE ${timeZone})::date AS day FROM meals WHERE user_id = ${userId}::uuid
      UNION
      SELECT (workout_date AT TIME ZONE ${timeZone})::date AS day FROM workouts WHERE user_id = ${userId}::uuid
    )
    SELECT day::text, (CURRENT_TIMESTAMP AT TIME ZONE ${timeZone})::date::text AS today
    FROM activity WHERE day <= (CURRENT_TIMESTAMP AT TIME ZONE ${timeZone})::date
  `;
  return rows.length ? countStreak(rows.map(row => row.day), rows[0].today) : 0;
}
