/** Pure shared estimator: imported directly by the frontend and compiled into backend dist.
 * Gross exercise energy (including resting expenditure), never added to the food target.
 * https://pacompendium.com/conditioning-exercise/ (02056: 3.0, 02054: 3.5, 02050: 6.0; cardio 02048: 5.0)
 * https://pacompendium.com/running/ and /unite-conversions/
 * Estimates assume level terrain, selected strength intensity and moderate cardio; not measured expenditure.
 */
export const MAX_WORKOUT_MINUTES = 1440;
export const MAX_WORKOUT_KCAL = 100000;
export const DEFAULT_WORKOUT_WEIGHT = 75;
export type WorkoutIntensity = 'LIGHT' | 'MODERATE' | 'HIGH';
export const STRENGTH_MET: Record<WorkoutIntensity, number> = { LIGHT: 3, MODERATE: 3.5, HIGH: 6 };
export type EnergyWorkoutType = 'STRENGTH' | 'RUNNING' | 'CARDIO';

export function estimateWorkoutEnergy(input: { type: EnergyWorkoutType; minutes: number; weightKg?: number | null; distanceKm?: number | null; intensity?: WorkoutIntensity }): number {
  const { type, minutes, distanceKm } = input;
  if (!Number.isFinite(minutes) || minutes <= 0) return 0;
  const weight = input.weightKg && Number.isFinite(input.weightKg) && input.weightKg > 0 ? input.weightKg : DEFAULT_WORKOUT_WEIGHT;
  let met = type === 'STRENGTH' ? STRENGTH_MET[input.intensity ?? 'MODERATE'] : 5;
  if (type === 'RUNNING') {
    if (distanceKm === 0) return 0;
    if (distanceKm != null && Number.isFinite(distanceKm) && distanceKm > 0) {
      const speed = distanceKm / (minutes / 60);
      // Closest published level-running speed; no additive time + distance double count.
      const speeds = [[5.1, 3.3], [6.6, 6.5], [7.3, 7.8], [8.2, 8.5], [9.1, 9], [9.9, 9.3], [10.8, 10.5], [11.3, 11], [12.1, 11.8], [12.9, 12], [13.8, 12.5], [14.5, 13], [15.2, 14.8], [16.1, 14.8], [17.7, 16.8], [19.3, 18.5], [20.9, 19.8], [22.5, 23]];
      met = speeds.reduce((best, row) => Math.abs(row[0] - speed) < Math.abs(best[0] - speed) ? row : best)[1];
    } else met = 7.5;
  }
  return Math.round(met * 3.5 * weight / 200 * minutes);
}
