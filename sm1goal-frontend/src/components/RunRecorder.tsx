import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../api/client';
import { pl } from '../i18n/pl';
import type { RoutePoint, RouteMetrics } from '../types';
import { RoutePreview } from './RoutePreview';

type Props = { points: RoutePoint[]; onChange: (points: RoutePoint[], metrics?: RouteMetrics) => void; onRecording: (active: boolean) => void };
export function RunRecorder({ points, onChange, onRecording }: Props) {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState('');
  const [metrics, setMetrics] = useState<RouteMetrics | null>(null);
  const [calculating, setCalculating] = useState(false);
  const watch = useRef<number | null>(null);
  const buffer = useRef<RoutePoint[]>(points);
  const current = useRef({ onChange, onRecording });
  useEffect(() => { current.current = { onChange, onRecording }; });
  useEffect(() => () => {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    current.current.onRecording(false);
  }, []);
  const calculate = async (route: RoutePoint[]) => {
    if (route.length < 2) return;
    setCalculating(true);
    try {
      const result = await apiFetch<RouteMetrics>('/workouts/route-metrics', { method: 'POST', body: JSON.stringify({ points: route }) });
      setMetrics(result); current.current.onChange(route, result); setError('');
    } catch (error) { setError(error instanceof Error ? error.message : pl.runMetricsError); }
    finally { setCalculating(false); }
  };
  const stop = () => {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null; setRecording(false); onRecording(false);
    void calculate(buffer.current);
  };
  const start = () => {
    if (!navigator.geolocation) { setError(pl.runUnavailable); return; }
    setError(''); setMetrics(null); buffer.current = []; onChange([]); setRecording(true); onRecording(true);
    watch.current = navigator.geolocation.watchPosition((position) => {
      if (position.coords.accuracy > 50) { setError(pl.runAccuracy); return; }
      const previous = buffer.current.at(-1);
      if (previous && position.timestamp <= previous.timestamp) return;
      if (buffer.current.length >= 5000) { stop(); setError(pl.runTooLong); return; }
      const next = { latitude: position.coords.latitude, longitude: position.coords.longitude, timestamp: Math.round(position.timestamp) };
      buffer.current = [...buffer.current, next]; current.current.onChange(buffer.current); setError('');
    }, (failure) => {
      if (failure.code === failure.PERMISSION_DENIED) stop();
      setError(failure.code === failure.PERMISSION_DENIED ? pl.runUnavailable : pl.runAccuracy);
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  };
  return <section className="space-y-3 border-y border-slate-800 py-4"><h4 className="text-sm font-semibold">{pl.runGps}</h4><p className="text-xs text-slate-400">{pl.runPrivacy}</p><button type="button" className="portion-chip" disabled={calculating} onClick={recording ? stop : start}>{recording ? pl.runStop : pl.runStart}</button>{recording && <p role="status" className="text-sm">{points.length ? `${pl.runTracking} ${points.length} ${pl.runPoints}` : pl.runWait}</p>}{error && <p role="status" className="text-sm text-rose-400">{error}</p>}{points.length > 1 && !recording && <button type="button" className="portion-chip" disabled={calculating} onClick={() => void calculate(points)}>{pl.runCalculate}</button>}{metrics && <p className="text-sm">{metrics.distance_km.toFixed(2)} km · {Math.round(metrics.duration_seconds / 60)} min · {pl.runPace}: {metrics.pace_seconds_per_km === null ? '—' : `${Math.floor(metrics.pace_seconds_per_km / 60)}:${String(metrics.pace_seconds_per_km % 60).padStart(2, '0')}`} / km</p>}<RoutePreview points={points} />{!!points.length && !recording && <button type="button" className="text-sm underline" onClick={() => { buffer.current = []; onChange([]); setMetrics(null); }}>{pl.runClear}</button>}</section>;
}
