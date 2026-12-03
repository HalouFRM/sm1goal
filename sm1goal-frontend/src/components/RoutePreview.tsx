import type { RoutePoint } from '../types';
import { pl } from '../i18n/pl';

export function RoutePreview({ points }: { points: RoutePoint[] }) {
  if (points.length < 2) return null;
  const latitude = points.reduce((sum, p) => sum + p.latitude, 0) / points.length;
  const projected = points.map((p) => ({ x: p.longitude * Math.cos(latitude * Math.PI / 180), y: -p.latitude }));
  const minX = Math.min(...projected.map((p) => p.x));
  const maxX = Math.max(...projected.map((p) => p.x));
  const minY = Math.min(...projected.map((p) => p.y));
  const maxY = Math.max(...projected.map((p) => p.y));
  const scale = 200 / Math.max(maxX - minX, maxY - minY, 0.00001);
  const coordinates = projected.map((p) => `${20 + (p.x - minX) * scale},${20 + (p.y - minY) * scale}`).join(' ');
  return <figure className="mt-3 border-y border-slate-800 py-3"><svg role="img" aria-label={pl.runPreview} viewBox="0 0 240 240" className="h-44 w-full"><polyline points={coordinates} fill="none" stroke="#1D4ED8" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" /></svg><figcaption className="text-xs text-slate-400">{pl.runPreview}</figcaption></figure>;
}
