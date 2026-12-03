import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDayRange } from '../src/lib/dateRange';
import { calculateRouteMetrics } from '../src/lib/routeMetrics';
import { CalorieCalculatorContext } from '../src/patterns';
import { createProductSchema, createWorkoutSchema, updateProfileSchema } from '../src/validation/schemas';

test('impossible dates and incomplete ranges are rejected', () => {
  assert.throws(() => parseDayRange({ date: '2026-02-31' }));
  assert.throws(() => parseDayRange({ from: '2026-01-01T00:00:00Z' }));
  assert.throws(() => parseDayRange({ from: '2026-01-02T00:00:00Z', to: '2026-01-01T00:00:00Z' }));
});
test('explicit UTC boundaries preserve a 23-hour DST day', () => {
  const result = parseDayRange({ from: '2026-03-28T23:00:00Z', to: '2026-03-29T22:00:00Z' });
  assert.equal(result!.lt.getTime() - result!.gte.getTime(), 23 * 3600000);
});
test('nullable fields clear while missing fields remain unspecified', () => {
  assert.deepEqual(updateProfileSchema.parse({ weight_kg: null }), { weight_kg: null });
  assert.equal(createWorkoutSchema.shape.distance_km.parse(null), null);
});
test('product values fit PostgreSQL column constraints', () => {
  const product = { name: 'Test', kcal_per_100g: 100, protein_per_100g: 1, fat_per_100g: 1, carbs_per_100g: 1 };
  assert.throws(() => createProductSchema.parse({ ...product, name: 'x'.repeat(201) }));
  assert.throws(() => createProductSchema.parse({ ...product, fat_per_100g: 1000 }));
  assert.throws(() => createProductSchema.parse({ ...product, kcal_per_100g: -1 }));
});
for (const goal of ['LOSE_WEIGHT', 'MAINTAIN', 'GAIN_MUSCLE']) {
  for (const weightKg of [20, 75, 150, 500]) {
    test(`nutrition energy is coherent: ${goal}, ${weightKg}kg`, () => {
      const result = new CalorieCalculatorContext(goal).executeTargets({ weightKg, heightCm: 50, age: 120, gender: 'FEMALE' });
      assert(result.calories >= 1200);
      assert(result.protein > 0 && result.fat > 0 && result.carbs > 0);
      assert(Math.abs(result.protein * 4 + result.fat * 9 + result.carbs * 4 - result.calories) <= 2);
    });
  }
}
test('GPS distance and pace use time-ordered coordinates', () => {
  const metrics = calculateRouteMetrics([{ latitude: 0, longitude: 0, timestamp: 1000 }, { latitude: 0, longitude: 0.01, timestamp: 301000 }]);
  assert(Math.abs(metrics.distance_km - 1.112) < 0.002);
  assert.equal(metrics.duration_seconds, 300);
  assert.equal(metrics.pace_seconds_per_km, 270);
  assert.throws(() => calculateRouteMetrics([{ latitude: 0, longitude: 0, timestamp: 1000 }, { latitude: 1, longitude: 1, timestamp: 1000 }]));
});
