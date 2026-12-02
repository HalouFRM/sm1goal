import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { ProfileCard } from '../components/ProfileCard';
import { CalorieBalance } from '../components/CalorieBalance';
import { MacrosChart } from '../components/MacrosChart';
import { WorkoutSyncForm } from '../components/WorkoutSyncForm';
import { WorkoutList } from '../components/WorkoutList';
import { MealDiary } from '../components/MealDiary';
import { ProductCatalog } from '../components/ProductCatalog';
import { AddWorkoutModal } from '../components/AddWorkoutModal';
import { AddMealModal } from '../components/AddMealModal';
import { ExternalConnectionsCard } from '../components/ExternalConnectionsCard';
import {
  toNum,
  type ExternalConnection,
  type FoodProduct,
  type Meal,
  type UserProfile,
  type Workout,
} from '../types';

export function getLocalDateStr(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return getLocalDateStr(new Date(y, m - 1, d + days));
}

function buildDateQuery(selectedDate: string): string {
  if (selectedDate === 'all') return '';
  const start = new Date(`${selectedDate}T00:00:00`);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return `?${new URLSearchParams({ from: start.toISOString(), to: end.toISOString() })}`;
}

export function DashboardPage() {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();

  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateStr());
  const [products, setProducts] = useState<FoodProduct[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>(user?.workouts ?? []);
  const [meals, setMeals] = useState<Meal[]>(user?.meals ?? []);
  const [connections, setConnections] = useState<ExternalConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [refreshCount, setRefreshCount] = useState(0);

  const [recalculating, setRecalculating] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [showAddWorkout, setShowAddWorkout] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState<Workout | null>(null);
  const [showAddMeal, setShowAddMeal] = useState(false);
  const [editingMeal, setEditingMeal] = useState<Meal | null>(null);

  const dateQuery = useMemo(() => buildDateQuery(selectedDate), [selectedDate]);

  const currentDateQuery = useRef<string | null>(dateQuery);
  currentDateQuery.current = dateQuery;
  const workoutRequest = useRef(0);
  const mealRequest = useRef(0);

  useEffect(() => {
    currentDateQuery.current = dateQuery;
    return () => { currentDateQuery.current = null; };
  }, [dateQuery]);

  const defaultDateIso = useMemo(() => {
    if (selectedDate === 'all' || selectedDate === getLocalDateStr()) return undefined;
    return new Date(`${selectedDate}T12:00:00`).toISOString();
  }, [selectedDate]);

  const refreshWorkouts = useCallback(async () => {
    if (dateQuery !== currentDateQuery.current) return;
    const requestId = ++workoutRequest.current;
    const data = await apiFetch<Workout[]>(`/workouts${dateQuery}`);
    if (dateQuery === currentDateQuery.current && requestId === workoutRequest.current) setWorkouts(data);
  }, [dateQuery]);

  const refreshMeals = useCallback(async () => {
    if (dateQuery !== currentDateQuery.current) return;
    const requestId = ++mealRequest.current;
    const data = await apiFetch<Meal[]>(`/meals${dateQuery}`);
    if (dateQuery === currentDateQuery.current && requestId === mealRequest.current) setMeals(data);
  }, [dateQuery]);

  const refreshProducts = useCallback(async () => {
    const data = await apiFetch<FoodProduct[]>('/products');
    setProducts(data);
  }, []);

  const refreshConnections = useCallback(async () => {
    const data = await apiFetch<ExternalConnection[]>('/connections');
    setConnections(data);
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    Promise.all([
      apiFetch<Workout[]>(`/workouts${dateQuery}`, { signal: controller.signal }),
      apiFetch<Meal[]>(`/meals${dateQuery}`, { signal: controller.signal }),
      apiFetch<FoodProduct[]>('/products'),
      apiFetch<ExternalConnection[]>('/connections'),
    ])
      .then(([w, m, p, c]) => {
        if (!active) return;
        setWorkouts(w);
        setMeals(m);
        setProducts(p);
        setConnections(c);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Ошибка загрузки данных');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [dateQuery, refreshCount]);

  useEffect(() => {
    if (!loading && !loadError && window.location.hash) {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    }
  }, [loading, loadError]);

  const nutritionStats = useMemo(() => {
    const totals = meals.reduce(
      (acc, meal) => {
        const factor = toNum(meal.grams) / 100;
        acc.kcal += toNum(meal.food_products.kcal_per_100g) * factor;
        acc.protein += toNum(meal.food_products.protein_per_100g) * factor;
        acc.fat += toNum(meal.food_products.fat_per_100g) * factor;
        acc.carbs += toNum(meal.food_products.carbs_per_100g) * factor;
        return acc;
      },
      { kcal: 0, protein: 0, fat: 0, carbs: 0 }
    );

    const burned = workouts.reduce((sum, w) => sum + toNum(w.calories_burned), 0);

    return {
      kcal: Math.round(totals.kcal),
      protein: Math.round(totals.protein),
      fat: Math.round(totals.fat),
      carbs: Math.round(totals.carbs),
      burned: Math.round(burned),
    };
  }, [meals, workouts]);

  const handleRecalculate = useCallback(async () => {
    setRecalculating(true);
    try {
      const res = await apiFetch<{ message: string; user: UserProfile }>(
        '/users/me/recalculate-target',
        { method: 'POST' }
      );
      updateUser(res.user);
      showToast(
        'success',
        `Норма обновлена: ${res.user.daily_calorie_target} ккал (Б ${res.user.daily_protein_target}г / Ж ${res.user.daily_fat_target}г / У ${res.user.daily_carbs_target}г)`
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Ошибка пересчёта калорий');
    } finally {
      setRecalculating(false);
    }
  }, [updateUser, showToast]);

  const handleSyncWorkout = useCallback(
    async (provider: 'STRAVA' | 'HEVY', payload: Record<string, unknown>) => {
      setSyncing(true);
      try {
        const res = await apiFetch<{ message: string; workout: Workout }>('/workouts/sync', {
          method: 'POST',
          body: JSON.stringify({
            provider,
            payload,
            ...(defaultDateIso ? { workout_date: defaultDateIso } : {}),
          }),
        });
        await Promise.all([refreshWorkouts(), refreshConnections()]);
        showToast('success', `Тренировка «${res.workout.title}» импортирована (${provider})`);
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Ошибка синхронизации');
      } finally {
        setSyncing(false);
      }
    },
    [defaultDateIso, refreshConnections, refreshWorkouts, showToast]
  );

  const handleDeleteWorkout = useCallback(
    async (id: string) => {
      if (!window.confirm('Удалить эту тренировку?')) return;
      try {
        await apiFetch(`/workouts/${id}`, { method: 'DELETE' });
        await refreshWorkouts();
        showToast('success', 'Тренировка удалена');
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Ошибка удаления тренировки');
      }
    },
    [refreshWorkouts, showToast]
  );

  const handleDeleteMeal = useCallback(
    async (id: string) => {
      if (!window.confirm('Удалить этот приём пищи?')) return;
      try {
        await apiFetch(`/meals/${id}`, { method: 'DELETE' });
        await refreshMeals();
        showToast('success', 'Приём пищи удалён');
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Ошибка удаления записи');
      }
    },
    [refreshMeals, showToast]
  );

  if (!user) return null;

  if (loading) {
    return (
      <div className="grid gap-6 md:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-48 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"
          />
        ))}
      </div>
    );
  }

  if (loadError) {
    return (
      <div role="alert" className="rounded-xl border border-slate-700 p-4">
        <p>{loadError}</p>
        <button type="button" className="mt-2 text-emerald-300" onClick={() => setRefreshCount((n) => n + 1)}>
          Повторить загрузку
        </button>
      </div>
    );
  }

  const todayStr = getLocalDateStr();
  const isAllDates = selectedDate === 'all';

  return (
    <>
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Calendar className="h-4 w-4 text-emerald-400" />
          <span className="text-sm font-medium text-slate-200">
            {isAllDates
              ? 'Показаны записи за всё время'
              : selectedDate === todayStr
                ? 'Статистика за сегодня'
                : `Статистика за ${selectedDate}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedDate(shiftDateStr(isAllDates ? todayStr : selectedDate, -1))}
            className="rounded-xl border border-slate-800 bg-slate-950 p-2 text-slate-300 transition hover:border-slate-700 hover:text-white"
            title="Предыдущий день"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <input
            type="date"
            aria-label="Выбор даты"
            value={isAllDates ? todayStr : selectedDate}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
            className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
          />

          <button
            type="button"
            onClick={() => setSelectedDate(shiftDateStr(isAllDates ? todayStr : selectedDate, 1))}
            className="rounded-xl border border-slate-800 bg-slate-950 p-2 text-slate-300 transition hover:border-slate-700 hover:text-white"
            title="Следующий день"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setSelectedDate(todayStr)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              selectedDate === todayStr
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                : 'border border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
            }`}
          >
            Сегодня
          </button>

          <button
            type="button"
            onClick={() => setSelectedDate('all')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              isAllDates
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                : 'border border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
            }`}
          >
            Всё время
          </button>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-3">
        <ProfileCard
          user={user}
          onRecalculate={() => void handleRecalculate()}
          recalculating={recalculating}
        />
        {isAllDates ? (
          <div className="rounded-2xl border border-slate-800 p-5 lg:col-span-2">
            <h2 className="font-semibold">Итого за всё время</h2>
            <p className="mt-3">Питание — {nutritionStats.kcal} ккал</p>
            <p>Белки {nutritionStats.protein} г · Жиры {nutritionStats.fat} г · Углеводы {nutritionStats.carbs} г</p>
            <p>Расход на тренировки — {nutritionStats.burned} ккал</p>
          </div>
        ) : (
          <>
        <CalorieBalance
          consumed={nutritionStats.kcal}
          burned={nutritionStats.burned}
          target={user.daily_calorie_target ?? 2000}
        />
        <MacrosChart
          protein={nutritionStats.protein}
          fat={nutritionStats.fat}
          carbs={nutritionStats.carbs}
          proteinTarget={user.daily_protein_target ?? 150}
          fatTarget={user.daily_fat_target ?? 65}
          carbsTarget={user.daily_carbs_target ?? 200}
        />          </>
        )}
      </section>

      <section id="workouts" className="scroll-mt-24 grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <WorkoutSyncForm onSync={handleSyncWorkout} syncing={syncing} />
        </div>
        <div className="lg:col-span-3">
          <WorkoutList
            workouts={workouts}
            onDelete={(id) => void handleDeleteWorkout(id)}
            onEdit={(w) => setEditingWorkout(w)}
            onAdd={() => setShowAddWorkout(true)}
          />
        </div>
      </section>

      <section id="nutrition" className="scroll-mt-24 grid gap-6 lg:grid-cols-2">
        <MealDiary
          meals={meals}
          onDelete={(id) => void handleDeleteMeal(id)}
          onAdd={() => setShowAddMeal(true)}
          onEdit={setEditingMeal}
        />
        <ProductCatalog products={products} onProductCreated={refreshProducts} />
      </section>

      <ExternalConnectionsCard
        connections={connections}
        onRefreshConnections={refreshConnections}
        onFitatuMealSynced={async () => {
          await Promise.all([refreshMeals(), refreshProducts(), refreshConnections()]);
        }}
        defaultDateIso={defaultDateIso}
      />

      <AddWorkoutModal
        key={editingWorkout?.id ?? (showAddWorkout ? 'new' : 'closed')}
        open={showAddWorkout || Boolean(editingWorkout)}
        onClose={() => {
          setShowAddWorkout(false);
          setEditingWorkout(null);
        }}
        onCreated={refreshWorkouts}
        defaultDateIso={defaultDateIso}
        editingWorkout={editingWorkout}
      />

      <AddMealModal
        key={editingMeal?.id ?? (showAddMeal ? 'new' : 'closed')}
        open={showAddMeal || Boolean(editingMeal)}
        editingMeal={editingMeal}
        onClose={() => {
          setShowAddMeal(false);
          setEditingMeal(null);
        }}
        onCreated={async () => {
          await Promise.all([refreshMeals(), refreshProducts()]);
        }}
        products={products}
        defaultDateIso={defaultDateIso}
      />
    </>
  );
}
