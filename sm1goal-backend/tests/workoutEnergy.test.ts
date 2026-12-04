import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateWorkoutEnergy } from '../src/lib/workoutEnergy';
import { createWorkoutSchema } from '../src/validation/schemas';
import { calculateRouteMetrics } from '../src/lib/routeMetrics';
import { StravaAdapter, HevyAdapter } from '../src/patterns';

test('MET energy uses body weight and duration, without minimum 50 kcal or exercise bonuses', () => {
  assert.equal(estimateWorkoutEnergy({ type: 'STRENGTH', minutes: 45, weightKg: 75 }), 207);
  assert.equal(estimateWorkoutEnergy({ type: 'STRENGTH', minutes: 45, weightKg: 150 }), 413);
  assert.equal(estimateWorkoutEnergy({ type: 'CARDIO', minutes: 1, weightKg: 75 }), 7);
  assert.equal(estimateWorkoutEnergy({ type: 'CARDIO', minutes: 0, weightKg: 75 }), 0);
  assert.equal(estimateWorkoutEnergy({ type: 'STRENGTH', minutes: 45 }), 207);
});
test('running uses pace when distance exists and returns zero for a stationary route', () => {
  assert.equal(estimateWorkoutEnergy({ type: 'RUNNING', minutes: 30, weightKg: 80, distanceKm: 5 }), 391);
  assert.equal(estimateWorkoutEnergy({ type: 'RUNNING', minutes: 30, weightKg: 80, distanceKm: 0 }), 0);
  assert.equal(estimateWorkoutEnergy({ type: 'RUNNING', minutes: 30, weightKg: 80 }), 315);
});
test('workout bounds reject implausibly unbounded values, while null can request recalculation', () => {
  const base = { title: 'Trening', type: 'CARDIO', duration_minutes: 45 };
  assert.equal(createWorkoutSchema.parse({ ...base, calories_burned: null }).calories_burned, null);
  assert.throws(() => createWorkoutSchema.parse({ ...base, calories_burned: 2147483647 }));
  assert.throws(() => createWorkoutSchema.parse({ ...base, duration_minutes: 1441 }));
});
test('provider adapters preserve explicit zero, use reported kcal and never convert mechanical work to food calories', () => {
  const strava = new StravaAdapter(); const hevy = new HevyAdapter();
  assert.equal(strava.adapt({ calories: 0 }).calories_burned, 0);
  assert.equal(strava.adapt({ calories: 123, kilojoules: 2000 }).calories_burned, 123);
  assert.equal(strava.adapt({ sport_type: 'RIDE', elapsed_time: 2700, kilojoules: 2000 }, 75).calories_burned, 295);
  assert.equal(hevy.adapt({ duration_sec: 2700 }, 75).calories_burned, 207);
  assert.equal(hevy.adapt({ estimated_kcal: 0 }).calories_burned, 0);
});
test('GPS ignores tiny stationary drift and rejects jumps and excessive duration', () => {
  const start = { latitude: 0, longitude: 0, timestamp: 1000 };
  assert.equal(calculateRouteMetrics([start, { ...start, longitude: 0.00001, timestamp: 2000 }]).distance_km, 0);
  assert.throws(() => calculateRouteMetrics([start, { ...start, longitude: 1, timestamp: 2000 }]));
  assert.throws(() => calculateRouteMetrics([start, { ...start, timestamp: 1000 + 86401000 }]));
});

test('strength intensity changes MET while cardio and running ignore it', () => {
  const base = { type: 'STRENGTH' as const, minutes: 45, weightKg: 80 };
  assert.equal(estimateWorkoutEnergy({ ...base, intensity: 'LIGHT' }), 189);
  assert.equal(estimateWorkoutEnergy({ ...base, intensity: 'MODERATE' }), 221);
  assert.equal(estimateWorkoutEnergy({ ...base, intensity: 'HIGH' }), 378);
  assert.equal(estimateWorkoutEnergy(base), 221);
  assert.equal(estimateWorkoutEnergy({ ...base, type: 'CARDIO', intensity: 'LIGHT' }), estimateWorkoutEnergy({ ...base, type: 'CARDIO', intensity: 'HIGH' }));
  assert.throws(() => createWorkoutSchema.parse({ title: 'Trening', type: 'STRENGTH', duration_minutes: 45, intensity: 'INVALID' }));
});
