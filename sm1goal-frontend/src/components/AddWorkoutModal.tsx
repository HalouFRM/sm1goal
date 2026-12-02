import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { apiFetch } from '../api/client';
import { toNum, type Workout, type WorkoutType } from '../types';
import { useToast } from './Toast';

interface AddWorkoutModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => Promise<void>;
  defaultDateIso?: string;
  editingWorkout?: Workout | null;
}

const strengthExercises = [
  'Приседания со штангой', 'Жим лёжа', 'Становая тяга', 'Подтягивания',
  'Жим гантелей', 'Тяга верхнего блока', 'Жим ногами', 'Отжимания',
  'Тяга штанги в наклоне', 'Выпады', 'Подъём на носки', 'Ягодичный мост',
];

interface ExerciseDraft {
  exercise_name: string;
  sets: string;
  reps: string;
  weight_kg: string;
}

function estimateWorkoutKcal(
  workoutType: WorkoutType,
  minutesVal: string,
  distanceVal: string,
  exercises: ExerciseDraft[]
): number {
  const mins = Math.max(1, Number(minutesVal) || 0);
  if (workoutType === 'RUNNING') {
    const km = Math.max(0, Number(distanceVal) || 0);
    return Math.max(50, Math.round(mins * 10 + km * 12));
  }
  if (workoutType === 'CARDIO') {
    return Math.max(50, Math.round(mins * 8));
  }
  const base = mins * 4;
  const fromEx = exercises.reduce((sum, ex) => {
    if (!ex.exercise_name.trim()) return sum;
    const sets = Math.max(1, Number(ex.sets) || 0);
    const reps = Math.max(1, Number(ex.reps) || 0);
    const weight = Math.max(0, Number(ex.weight_kg) || 0);
    return sum + sets * (5 + Math.min(10, (weight * reps) / 250 + reps * 0.15));
  }, 0);
  return Math.max(50, Math.round(base + fromEx));
}

export function AddWorkoutModal({
  open,
  onClose,
  onCreated,
  defaultDateIso,
  editingWorkout,
}: AddWorkoutModalProps) {
  const { showToast } = useToast();
  const isEditing = Boolean(editingWorkout);

  const [title, setTitle] = useState(editingWorkout?.title ?? '');
  const [type, setType] = useState<WorkoutType>(editingWorkout?.type ?? 'STRENGTH');
  const [duration, setDuration] = useState(
    editingWorkout ? String(editingWorkout.duration_minutes) : '45'
  );
  const [calories, setCalories] = useState(
    editingWorkout?.calories_burned != null ? String(editingWorkout.calories_burned) : '350'
  );
  const [manualCalories, setManualCalories] = useState(false);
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
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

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
    if (submitLock.current) return;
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
        duration_minutes: Number(duration) || 30,
        calories_burned: calories ? Number(calories) : undefined,
        distance_km: type === 'RUNNING' && distance ? Number(distance) : null,
        ...(!isEditing && defaultDateIso ? { workout_date: defaultDateIso } : {}),
        exercises: isEditing ? validExercises : validExercises.length > 0 ? validExercises : undefined,
      };

      if (editingWorkout) {
        await apiFetch(`/workouts/${editingWorkout.id}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
        showToast('success', 'Тренировка обновлена');
      } else {
        await apiFetch('/workouts', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        showToast('success', 'Тренировка добавлена');
      }

      onClose();
      try {
        await onCreated();
      } catch {
        showToast('error', 'Запись сохранена. Не удалось обновить список — обновите страницу.');
      }
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Ошибка сохранения тренировки'
      );
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative z-50 max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white">
            {isEditing ? 'Редактирование тренировки' : 'Новая тренировка'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs text-slate-400">Название</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например: Грудь и трицепс"
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Тип</label>
              <select
                value={type}
                onChange={(e) => {
                  const nextType = e.target.value as WorkoutType;
                  setType(nextType);
                  recalcIfAuto(nextType, duration, distance, exercises);
                }}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="STRENGTH">Силовая</option>
                <option value="RUNNING">Бег</option>
                <option value="CARDIO">Кардио</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Минуты</label>
              <input
                type="number"
                min={1}
                value={duration}
                onChange={(e) => {
                  setDuration(e.target.value);
                  recalcIfAuto(type, e.target.value, distance, exercises);
                }}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-slate-400">
                <span>Ккал</span>
                <button
                  type="button"
                  onClick={() => {
                    setManualCalories(false);
                    setCalories(String(estimateWorkoutKcal(type, duration, distance, exercises)));
                  }}
                  className={`rounded px-1.5 py-0.5 text-[11px] font-medium transition ${
                    manualCalories
                      ? 'bg-slate-800 text-emerald-400 hover:bg-slate-700'
                      : 'bg-emerald-500/15 text-emerald-300'
                  }`}
                  title="Пересчитать калории автоматически"
                >
                  Авто
                </button>
              </div>
              <input
                type="number"
                min={0}
                value={calories}
                onChange={(e) => {
                  setManualCalories(true);
                  setCalories(e.target.value);
                }}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {type === 'RUNNING' && (
            <div>
              <label className="mb-1 block text-xs text-slate-400">Дистанция (км)</label>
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
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}

          {type === 'STRENGTH' && (
            <div className="space-y-2.5">
              <datalist id="strength-exercises">
                {strengthExercises.map((name) => <option key={name} value={name} />)}
              </datalist>
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-300">Упражнения</label>
                <button
                  type="button"
                  onClick={addExercise}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-emerald-400 hover:bg-slate-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Упражнение
                </button>
              </div>

              {exercises.map((ex, idx) => (
                <div key={idx} className="grid grid-cols-12 items-center gap-2">
                  <input
                    type="text"
                    list="strength-exercises"
                        value={ex.exercise_name}
                    onChange={(e) => updateExercise(idx, 'exercise_name', e.target.value)}
                    placeholder="Жим лёжа"
                    className="col-span-5 rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    value={ex.sets}
                    onChange={(e) => updateExercise(idx, 'sets', e.target.value)}
                    placeholder="Подх."
                    title="Подходы"
                    className="col-span-2 rounded-xl border border-slate-800 bg-slate-950 px-2 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    value={ex.reps}
                    onChange={(e) => updateExercise(idx, 'reps', e.target.value)}
                    placeholder="Повт."
                    title="Повторения"
                    className="col-span-2 rounded-xl border border-slate-800 bg-slate-950 px-2 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={ex.weight_kg}
                    onChange={(e) => updateExercise(idx, 'weight_kg', e.target.value)}
                    placeholder="Кг"
                    title="Вес (кг)"
                    className="col-span-2 rounded-xl border border-slate-800 bg-slate-950 px-2 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeExercise(idx)}
                    className="col-span-1 flex justify-center text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {submitting ? 'Сохранение...' : isEditing ? 'Сохранить изменения' : 'Сохранить тренировку'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
