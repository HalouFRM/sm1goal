import { estimateWorkoutEnergy, MAX_WORKOUT_MINUTES, MAX_WORKOUT_KCAL } from '../../../sm1goal-backend/src/lib/workoutEnergy';
import { useAuth } from '../context/authState';
import { useScrollLock } from '../lib/useScrollLock';
import { ExerciseSearch } from './ExerciseSearch';
import { RunRecorder } from './RunRecorder';
import type { RoutePoint } from '../types';
import { pl, energyText, intensityText } from '../i18n/pl';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';

import { apiFetch } from '../api/client';
import { toNum, type Workout, type WorkoutType, type WorkoutIntensity } from '../types';
import { useToast } from './toastState';

interface AddWorkoutModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => Promise<void>;
  defaultDateIso?: string;
  editingWorkout?: Workout | null;
}

const strengthExercises = [
  pl.przysiadZeSztanga, pl.wyciskanieLezac, pl.martwyCiag, pl.podciaganie,
  pl.wyciskanieHantli, pl.sciaganieDrazka, pl.wypychanieNaSuwnicy, pl.pompki,
  pl.wioslowanieSztanga, pl.wykroki, pl.wspieciaNaPalce, pl.mostBiodrowy,
];

interface ExerciseDraft {
  exercise_name: string;
  sets: string;
  reps: string;
  weight_kg: string;
}

export function AddWorkoutModal({
  open,
  onClose,
  onCreated,
  defaultDateIso,
  editingWorkout,
}: AddWorkoutModalProps) {
  const { user } = useAuth();
  const [intensity, setIntensity] = useState<WorkoutIntensity>(editingWorkout?.intensity ?? 'MODERATE');
  const estimateWorkoutKcal = (workoutType: WorkoutType, minutes: string, km: string, _exercises: ExerciseDraft[], nextIntensity = intensity) =>
    estimateWorkoutEnergy({ type: workoutType, intensity: nextIntensity, minutes: Number(minutes), distanceKm: km.trim() ? Number(km) : null, weightKg: user?.weight_kg == null ? null : Number(user.weight_kg) });
  const { showToast } = useToast();
  useScrollLock(open);
  const isEditing = Boolean(editingWorkout);

  const [title, setTitle] = useState(editingWorkout?.title ?? '');
  const [type, setType] = useState<WorkoutType>(editingWorkout?.type ?? 'STRENGTH');
  const [duration, setDuration] = useState(
    editingWorkout ? String(editingWorkout.duration_minutes) : '45'
  );
  const [calories, setCalories] = useState(
    editingWorkout?.calories_burned != null ? String(editingWorkout.calories_burned) : String(estimateWorkoutKcal(editingWorkout?.type ?? 'STRENGTH', editingWorkout ? String(editingWorkout.duration_minutes) : '45', editingWorkout?.distance_km == null ? '' : String(editingWorkout.distance_km), []))
  );
  const [manualCalories, setManualCalories] = useState(editingWorkout?.calorie_mode === 'AUTO' ? false : Boolean(editingWorkout?.calories_burned != null));
  const [distance, setDistance] = useState(
    editingWorkout?.distance_km != null && toNum(editingWorkout.distance_km) > 0
      ? String(toNum(editingWorkout.distance_km))
      : ''
  );
  const [exercises, setExercises] = useState<ExerciseDraft[]>(
    editingWorkout?.workout_exercises.map((ex) => ({
      exercise_name: ex.exercise_name,
      sets: String(ex.sets),
      reps: String(ex.reps),
      weight_kg: String(toNum(ex.weight_kg)),
    })) ?? []
  );
  const [routePoints, setRoutePoints] = useState<RoutePoint[]>(editingWorkout?.route_points ?? []);
  const [recording, setRecording] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);

  const requestClose = useCallback(() => {
    if (recording && !window.confirm(pl.runDiscard)) return;
    onClose();
  }, [recording, onClose]);
  useEffect(() => {
    if (!recording) return;
    const preventExit = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', preventExit);
    return () => window.removeEventListener('beforeunload', preventExit);
  }, [recording]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, requestClose]);

  if (!open) return null;

  const recalcIfAuto = (
    nextType: WorkoutType,
    nextDuration: string,
    nextDistance: string,
    nextExercises: ExerciseDraft[]
  ) => {
    if (!manualCalories) {
      setCalories(String(estimateWorkoutKcal(nextType, nextDuration, nextDistance, nextExercises)));
    }
  };

  const addExercise = () => {
    const next = [...exercises, { exercise_name: '', sets: '3', reps: '10', weight_kg: '0' }];
    setExercises(next);
    recalcIfAuto(type, duration, distance, next);
  };

  const removeExercise = (idx: number) => {
    const next = exercises.filter((_, i) => i !== idx);
    setExercises(next);
    recalcIfAuto(type, duration, distance, next);
  };

  const updateExercise = (idx: number, field: keyof ExerciseDraft, value: string) => {
    const next = exercises.map((ex, i) => (i === idx ? { ...ex, [field]: value } : ex));
    setExercises(next);
    recalcIfAuto(type, duration, distance, next);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitLock.current || recording) return;
    submitLock.current = true;
    setSubmitting(true);
    try {
      const validExercises =
        type === 'STRENGTH'
          ? exercises
              .filter((ex) => ex.exercise_name.trim())
              .map((ex) => ({
                exercise_name: ex.exercise_name.trim(),
                sets: Number(ex.sets) || 3,
                reps: Number(ex.reps) || 10,
                weight_kg: Number(ex.weight_kg) || 0,
              }))
          : [];

      const body = {
        title: title.trim(),
        type,
        intensity: type === 'STRENGTH' ? intensity : 'MODERATE',
        duration_minutes: Number(duration) || 30,
        calories_burned: manualCalories && calories.trim() ? Number(calories) : null,
        calorie_mode: manualCalories && calories.trim() ? 'MANUAL' : 'AUTO',
        distance_km: type === 'RUNNING' && distance ? Number(distance) : null,
        ...(!isEditing && defaultDateIso ? { workout_date: defaultDateIso } : {}),
        route_points: type === 'RUNNING' ? routePoints : [],
        exercises: isEditing ? validExercises : validExercises.length > 0 ? validExercises : undefined,
      };

      if (editingWorkout) {
        await apiFetch(`/workouts/${editingWorkout.id}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
        showToast('success', pl.treningZaktualizowany);
      } else {
        await apiFetch('/workouts', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        showToast('success', pl.treningDodany);
      }

      onClose();
      try {
        await onCreated();
      } catch {
        showToast('error', pl.wpisZapisanyNieUdaloSieOdswiezycListyOdswiezStrone);
      }
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : pl.nieUdaloSieZapisacTreningu
      );
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={requestClose}
    >
      <div
        className="modal-panel relative z-50 max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white">
            {isEditing ? pl.edytujTrening : pl.nowyTrening}
          </h3>
          <button
            type="button"
            onClick={requestClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <span>{pl.close}</span>
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs text-slate-400">{pl.nazwa}</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={pl.naPrzykladKlatkaPiersiowaITriceps}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              required
            />
          </div>

          <div className="workout-metrics grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">{pl.rodzaj}</label>
              <select
                value={type}
                onChange={(e) => {
                  const nextType = e.target.value as WorkoutType;
                  setType(nextType);
                  recalcIfAuto(nextType, duration, distance, exercises);
                }}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              >
                <option value="STRENGTH">{pl.silowy}</option>
                <option value="RUNNING">{pl.bieganie}</option>
                <option value="CARDIO">{pl.kardio}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">{pl.minuty}</label>
              <input
                type="number"
                min={1}
                max={MAX_WORKOUT_MINUTES}
                value={duration}
                onChange={(e) => {
                  setDuration(e.target.value);
                  recalcIfAuto(type, e.target.value, distance, exercises);
                }}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-slate-400">
                <span>{pl.kcal}</span>
                <button
                  type="button"
                  onClick={() => {
                    setManualCalories(false);
                    setCalories(String(estimateWorkoutKcal(type, duration, distance, exercises)));
                  }}
                  className={`rounded px-1.5 py-0.5 text-[11px] font-medium transition ${
                    manualCalories
                      ? 'bg-slate-800 text-sky-400 hover:bg-slate-700'
                      : 'bg-sky-500/15 text-sky-300'
                  }`}
                  title={pl.obliczEnergieAutomatycznie}
                >
                  {pl.automatycznie}
                </button>
              </div>
              <input
                type="number"
                min={0}
                max={MAX_WORKOUT_KCAL}
                value={calories}
                onChange={(e) => {
                  setManualCalories(e.target.value.trim() !== '');
                  setCalories(e.target.value);
                }}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          {type === 'STRENGTH' && <div>
            <label htmlFor="workout-intensity" className="mb-1 block text-xs text-slate-400">{intensityText.label}</label>
            <select id="workout-intensity" value={intensity} onChange={event => {
              const next = event.target.value as WorkoutIntensity;
              setIntensity(next);
              if (!manualCalories) setCalories(String(estimateWorkoutKcal(type, duration, distance, exercises, next)));
            }} className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm">
              {(['LIGHT', 'MODERATE', 'HIGH'] as const).map(value => <option key={value} value={value}>{intensityText[value]}</option>)}
            </select>
            <p className="mt-2 text-xs text-slate-400">{intensityText.hint}</p>
            <p className="mt-1 text-xs text-slate-400">{intensityText.descriptions[intensity]}</p>
          </div>}

          <p className="text-xs text-slate-400">{manualCalories ? energyText.manual : energyText.estimate} {user?.weight_kg == null && !manualCalories ? energyText.defaultWeight : ''}</p>

          {type === 'RUNNING' && <RunRecorder points={routePoints} onRecording={setRecording} onChange={(points, metrics) => {
            setRoutePoints(points);
            if (metrics) {
              const nextDuration = String(Math.max(1, Math.round(metrics.duration_seconds / 60)));
              const nextDistance = String(Math.round(metrics.distance_km * 100) / 100);
              setDistance(nextDistance); setDuration(nextDuration);
              recalcIfAuto(type, nextDuration, nextDistance, exercises);
            }
          }} />}
          {type === 'RUNNING' && (
            <div>
              <label className="mb-1 block text-xs text-slate-400">{pl.dystansKm}</label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={distance}
                onChange={(e) => {
                  setDistance(e.target.value);
                  recalcIfAuto(type, duration, e.target.value, exercises);
                }}
                placeholder="5.0"
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
          )}

          {type === 'STRENGTH' && <ExerciseSearch onSelect={(name) => {
            const next = [...exercises, { exercise_name: name, sets: '3', reps: '10', weight_kg: '0' }];
            setExercises(next); recalcIfAuto(type, duration, distance, next);
          }} onPlan={(names) => {
            const next = [...exercises, ...names.map((name) => ({ exercise_name: name, sets: '3', reps: '10', weight_kg: '0' }))];
            setExercises(next); recalcIfAuto(type, duration, distance, next);
          }} />}
          {type === 'STRENGTH' && (
            <div className="space-y-2.5">
              <datalist id="strength-exercises">
                {strengthExercises.map((name) => <option key={name} value={name} />)}
              </datalist>
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-300">{pl.cwiczeniaLabel}</label>
                <button
                  type="button"
                  onClick={addExercise}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-sky-400 hover:bg-slate-700"
                >

                  {pl.cwiczenie}
                </button>
              </div>

              {exercises.map((ex, idx) => (
                <div key={idx} className="exercise-draft grid grid-cols-12 items-center gap-2">
                  <input
                    type="text"
                    list="strength-exercises"
                        value={ex.exercise_name}
                    onChange={(e) => updateExercise(idx, 'exercise_name', e.target.value)}
                    placeholder={pl.wyciskanieLezac}
                    className="col-span-5 rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    value={ex.sets}
                    onChange={(e) => updateExercise(idx, 'sets', e.target.value)}
                    placeholder={pl.serie}
                    title={pl.serie}
                    className="col-span-2 rounded-xl border border-slate-800 bg-slate-950 px-2 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    value={ex.reps}
                    onChange={(e) => updateExercise(idx, 'reps', e.target.value)}
                    placeholder={pl.powt}
                    title={pl.powtorzenia}
                    className="col-span-2 rounded-xl border border-slate-800 bg-slate-950 px-2 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={ex.weight_kg}
                    onChange={(e) => updateExercise(idx, 'weight_kg', e.target.value)}
                    placeholder={pl.kilograms}
                    title={pl.masaCialaKg}
                    className="col-span-2 rounded-xl border border-slate-800 bg-slate-950 px-2 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeExercise(idx)}
                    className="col-span-1 flex justify-center text-slate-500 hover:text-rose-400"
                  >
                    <span>{pl.remove}</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="modal-actions flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={requestClose}
              className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              {pl.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting || recording}
              className="rounded-xl bg-action px-4 py-2 text-sm font-semibold text-[#090A0D] transition hover:bg-white disabled:opacity-60"
            >
              {submitting ? pl.zapisywanie : isEditing ? pl.zapiszZmiany : pl.zapiszTrening}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
