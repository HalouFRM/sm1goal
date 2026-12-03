import { LoadingFeedback } from '../components/LoadingFeedback';
import { getLocalDateStr } from '../lib/date';
import { pl } from '../i18n/pl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { apiFetch, apiRead } from '../api/client';
import { useAuth } from '../context/authState';
import { useToast } from '../components/toastState';
import { ProfileCard } from '../components/ProfileCard';
import { CalorieBalance } from '../components/CalorieBalance';
import { MacrosChart } from '../components/MacrosChart';
import { WorkoutList } from '../components/WorkoutList';
import { MealDiary } from '../components/MealDiary';
import { ProductCatalog } from '../components/ProductCatalog';
import { AddWorkoutModal } from '../components/AddWorkoutModal';
import { AddMealModal } from '../components/AddMealModal';
import {
  toNum,
  type FoodProduct,
  type Meal,
  type UserProfile,
  type Workout,
} from '../types';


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

export function DashboardPage({ view = 'overview' }: { view?: 'overview' | 'nutrition' | 'workouts' }) {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();

  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateStr());
  const [products, setProducts] = useState<FoodProduct[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>(user?.workouts ?? []);
  const [meals, setMeals] = useState<Meal[]>(user?.meals ?? []);
  const [loadedKey, setLoadedKey] = useState('');
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const [refreshCount, setRefreshCount] = useState(0);

  const [recalculating, setRecalculating] = useState(false);
  const [showAddWorkout, setShowAddWorkout] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState<Workout | null>(null);
  const [showAddMeal, setShowAddMeal] = useState(false);
  const [editingMeal, setEditingMeal] = useState<Meal | null>(null);

  const dateQuery = useMemo(() => buildDateQuery(selectedDate), [selectedDate]);

  const requestKey = `${dateQuery}:${refreshCount}`;
  const loading = loadedKey !== requestKey;
  const loadError = failure?.key === requestKey ? failure.message : '';

  const currentDateQuery = useRef<string | null>(dateQuery);
  const workoutRequest = useRef(0);
  const mealRequest = useRef(0);

  useEffect(() => {
    currentDateQuery.current = dateQuery;
    workoutRequest.current++;
    mealRequest.current++;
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
    const data = await apiFetch<FoodProduct[]>('/products?limit=100');
    setProducts(data);
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const workoutVersion = workoutRequest.current;
    const mealVersion = mealRequest.current;
    Promise.all([
      apiRead<Workout[]>(`/workouts${dateQuery}`, { signal: controller.signal }),
      apiRead<Meal[]>(`/meals${dateQuery}`, { signal: controller.signal }),
      apiRead<FoodProduct[]>('/products?limit=100'),
    ])
      .then(([w, m, p]) => {
        if (!active) return;
        if (workoutVersion === workoutRequest.current) setWorkouts(w);
        if (mealVersion === mealRequest.current) setMeals(m);
        setProducts(p);
      })
      .catch((err) => {
        if (!active) return;
        setFailure({ key: requestKey, message: err instanceof Error ? err.message : pl.nieUdaloSieZaladowacDanych });
      })
      .finally(() => {
        if (active) setLoadedKey(requestKey);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [dateQuery, requestKey]);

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
        `${pl.zaktualizowanoCel}${res.user.daily_calorie_target}${pl.kcalB}${res.user.daily_protein_target}${pl.gTLabel}${res.user.daily_fat_target}${pl.gWLabel}${res.user.daily_carbs_target}${pl.gLabel}`
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : pl.nieUdaloSieObliczycZapotrzebowania);
    } finally {
      setRecalculating(false);
    }
  }, [updateUser, showToast]);

  const handleDeleteWorkout = useCallback(
    async (id: string) => {
      if (!window.confirm(pl.usunacTenTrening)) return;
      try {
        await apiFetch(`/workouts/${id}`, { method: 'DELETE' });
        await refreshWorkouts();
        showToast('success', pl.treningUsuniety);
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : pl.nieUdaloSieUsunacTreningu);
      }
    },
    [refreshWorkouts, showToast]
  );

  const handleDeleteMeal = useCallback(
    async (id: string) => {
      if (!window.confirm(pl.usunacTenPosilek)) return;
      try {
        await apiFetch(`/meals/${id}`, { method: 'DELETE' });
        await refreshMeals();
        showToast('success', pl.posilekUsuniety);
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : pl.nieUdaloSieUsunacWpisu);
      }
    },
    [refreshMeals, showToast]
  );

  if (!user) return null;

  if (loading) {
    return (
      <div className="grid gap-5 md:grid-cols-3">
        <div className="md:col-span-3"><LoadingFeedback /></div>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="h-48 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60"
          />
        ))}
      </div>
    );
  }

  if (loadError) {
    return (
      <div role="alert" className="rounded-xl border border-slate-700 p-4">
        <p>{loadError}</p>
        <button type="button" className="mt-2 text-sky-300" onClick={() => setRefreshCount((n) => n + 1)}>
          {pl.sprobujPonownie}
        </button>
      </div>
    );
  }

  const todayStr = getLocalDateStr();
  const isAllDates = selectedDate === 'all';

  return (
    <>
      <div><p className="eyebrow">{getLocalDateStr()}</p><h1 className="page-title">{view === 'nutrition' ? pl.nutrition : view === 'workouts' ? pl.workouts : pl.twojDzien}</h1></div>
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3">
        <div className="flex items-center gap-2.5">

          <span className="text-sm font-medium text-slate-200">
            {isAllDates
              ? pl.wpisyZCalegoOkresu
              : selectedDate === todayStr
                ? pl.podsumowanieDnia
                : `${pl.podsumowanie}${selectedDate}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedDate(shiftDateStr(isAllDates ? todayStr : selectedDate, -1))}
            className="rounded-xl border border-slate-800 bg-slate-950 p-2 text-slate-300 transition hover:border-slate-700 hover:text-white"
            title={pl.poprzedniDzien}
          >
            <span>‹</span>
          </button>

          <input
            type="date"
            aria-label={pl.wybierzDate}
            value={isAllDates ? todayStr : selectedDate}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
            className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
          />

          <button
            type="button"
            onClick={() => setSelectedDate(shiftDateStr(isAllDates ? todayStr : selectedDate, 1))}
            className="rounded-xl border border-slate-800 bg-slate-950 p-2 text-slate-300 transition hover:border-slate-700 hover:text-white"
            title={pl.nastepnyDzien}
          >
            <span>›</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedDate(todayStr)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              selectedDate === todayStr
                ? 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40'
                : 'border border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
            }`}
          >
            {pl.dzisiaj}
          </button>

          <button
            type="button"
            onClick={() => setSelectedDate('all')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              isAllDates
                ? 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40'
                : 'border border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
            }`}
          >
            {pl.calyOkres}
          </button>
        </div>
      </section>

      {view === 'overview' && <section className="bento-grid">
        <ProfileCard
          user={user}
          onRecalculate={() => void handleRecalculate()}
          recalculating={recalculating}
        />
        {isAllDates ? (
          <div className="rounded-xl border border-slate-800 p-5 lg:col-span-2">
            <h2 className="font-semibold">{pl.sumaCalegoOkresu}</h2>
            <p className="mt-3">{pl.odzywianie} {nutritionStats.kcal} {pl.kcal}</p>
            <p>{pl.protein} {nutritionStats.protein} {pl.gTluszcze} {nutritionStats.fat} {pl.gWeglowodany} {nutritionStats.carbs} {pl.grams}</p>
            <p>{pl.energiaTreningow} {nutritionStats.burned} {pl.kcal}</p>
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
      </section>}

      <div className={view === 'overview' ? 'grid gap-5 lg:grid-cols-2' : 'grid gap-5'}>
      {view !== 'nutrition' && <section id="workouts" className="scroll-mt-24">
          <WorkoutList
            workouts={workouts}
            onDelete={(id) => void handleDeleteWorkout(id)}
            onEdit={(w) => setEditingWorkout(w)}
            onAdd={() => setShowAddWorkout(true)}
          />
      </section>}

      {view !== 'workouts' && <section id="nutrition" className="scroll-mt-24 grid gap-5">
        {view === 'nutrition' && <AddMealModal
          inline open onClose={() => {}}
          products={products} defaultDateIso={defaultDateIso}
          onCreated={async () => { await Promise.all([refreshMeals(), refreshProducts()]); }}
        />}
        <MealDiary
          meals={meals}
          onDelete={(id) => void handleDeleteMeal(id)}
          onAdd={() => setShowAddMeal(true)}
          onEdit={setEditingMeal}
        />
        {view === 'nutrition' && <ProductCatalog products={products} onProductCreated={refreshProducts} />}
      </section>}

      </div>

      <AddWorkoutModal
        key={editingWorkout ? `workout-${editingWorkout.id}` : (showAddWorkout ? 'workout-new' : 'workout-closed')}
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
        key={editingMeal ? `meal-${editingMeal.id}` : (showAddMeal ? 'meal-new' : 'meal-closed')}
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
