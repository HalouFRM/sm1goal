import { RoutePreview } from './RoutePreview';
import { pl, intensityText } from '../i18n/pl';
import { useState } from 'react';

import { WORKOUT_TYPE_LABELS, formatDateTime, toNum, type Workout } from '../types';

interface WorkoutListProps {
  workouts: Workout[];
  onDelete: (id: string) => void;
  onEdit: (workout: Workout) => void;
  onAdd: () => void;
}

export function WorkoutList({ workouts, onDelete, onEdit, onAdd }: WorkoutListProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
            {pl.aktywnosc}
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-white">
            {pl.treningi}{workouts.length})
          </h2>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1.5 rounded-xl bg-action px-3 py-2 text-xs font-semibold text-[#090A0D] transition hover:bg-white"
        >

          {pl.add}
        </button>
      </div>

      {workouts.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
          {pl.brakTreningowDodajSwojPierwszyTrening}
        </div>
      ) : (
        <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto pr-1">
          {workouts.map((w) => {
            const hasExercises = w.workout_exercises && w.workout_exercises.length > 0;
            const isExpanded = expandedId === w.id;

            return (
              <div
                key={w.id}
                className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5 transition hover:border-slate-700"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-white">{w.title}</p>
                        {w.source && (
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                            {w.source}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                        <span>{WORKOUT_TYPE_LABELS[w.type]}</span>
                        {w.type === 'STRENGTH' && <span>{intensityText[w.intensity ?? 'MODERATE']}</span>}
                        <span className="inline-flex items-center gap-1">

                          {w.duration_minutes} {pl.minutes}
                        </span>
                        {w.distance_km !== null && toNum(w.distance_km) > 0 && (
                          <span className="inline-flex items-center gap-1">

                            {toNum(w.distance_km)} {pl.kilometers}
                          </span>
                        )}
                        <span>{formatDateTime(w.workout_date)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="workout-entry-actions flex flex-wrap items-center gap-2.5">
                    <p className="text-sm font-bold text-amber-400">
                      −{toNum(w.calories_burned)} {pl.kcal}
                    </p>
                    {hasExercises && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : w.id)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
                        title={pl.cwiczeniaLabel}
                      >
                        {isExpanded ? '−' : '+'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEdit(w)}
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-800 hover:text-sky-400"
                      title={pl.edytujTrening}
                    >
                      <span>{pl.edit}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(w.id)}
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-400"
                      title={pl.usunTrening}
                    >
                      <span>{pl.remove}</span>
                    </button>
                  </div>
                </div>

                {!!w.route_points?.length && <RoutePreview points={w.route_points} />}
                {hasExercises && isExpanded && (
                  <div className="mt-3 space-y-1.5 border-t border-slate-800/80 pt-2.5">
                    {w.workout_exercises.map((ex) => (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between text-xs text-slate-300"
                      >
                        <span>{ex.exercise_name}</span>
                        <span className="font-mono text-slate-400">
                          {ex.sets} × {ex.reps}
                          {toNum(ex.weight_kg) > 0 ? ` · ${toNum(ex.weight_kg)}${pl.kg}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
