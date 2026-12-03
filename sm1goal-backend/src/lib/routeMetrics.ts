import { z } from 'zod';
import { routePointsSchema } from '../validation/schemas';
import { HttpError } from '../middleware/errorHandler';

type RoutePoint = z.infer<typeof routePointsSchema>[number];
export function calculateRouteMetrics(points: RoutePoint[]) {
  let meters = 0;
  for (let i = 1; i < points.length; i++) {
    const previous = points[i - 1];
    const point = points[i];
    if (point.timestamp <= previous.timestamp) throw new HttpError(400, 'Punkty trasy muszą mieć rosnący czas.');
    const radians = Math.PI / 180;
    const latitudeDelta = (point.latitude - previous.latitude) * radians;
    const longitudeDelta = (point.longitude - previous.longitude) * radians;
    const a = Math.sin(latitudeDelta / 2) ** 2 + Math.cos(previous.latitude * radians)
      * Math.cos(point.latitude * radians) * Math.sin(longitudeDelta / 2) ** 2;
    meters += 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  }
  const seconds = points.length > 1 ? (points[points.length - 1].timestamp - points[0].timestamp) / 1000 : 0;
  return {
    distance_km: meters / 1000,
    duration_seconds: seconds,
    pace_seconds_per_km: meters > 0 ? Math.round(seconds / (meters / 1000)) : null,
  };
}
