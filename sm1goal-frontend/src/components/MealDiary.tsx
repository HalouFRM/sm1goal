import { pl, mealLabels } from '../i18n/pl';

import { formatDateTime, toNum, type Meal } from '../types';

interface MealDiaryProps {
  meals: Meal[];
  onDelete: (id: string) => void;
  onAdd: () => void;
  onEdit: (meal: Meal) => void;
}

export function MealDiary({ meals, onDelete, onAdd, onEdit }: MealDiaryProps) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
            {pl.dziennikZywieniowy}
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-white">
            {pl.posilki}{meals.length})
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

      {meals.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
          {pl.brakPosilkowWybierzDodajAbyZapisacPierwszyPosilek}
        </div>
      ) : (
        <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto pr-1">
          {meals.map((meal) => {
            const factor = toNum(meal.grams) / 100;
            const kcal = Math.round(toNum(meal.food_products.kcal_per_100g) * factor);
            const protein = Math.round(toNum(meal.food_products.protein_per_100g) * factor);
            const fat = Math.round(toNum(meal.food_products.fat_per_100g) * factor);
            const carbs = Math.round(toNum(meal.food_products.carbs_per_100g) * factor);

            return (
              <div
                key={meal.id}
                className="meal-entry flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5"
              >
                <div className="meal-entry-info">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
                      {mealLabels[meal.meal_type] ?? meal.meal_type}
                    </span>
                    <p className="font-semibold text-white">{meal.food_products.name}</p>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {toNum(meal.grams)} {pl.gB} {protein}{pl.gT} {fat}{pl.gW} {carbs} {pl.grams} ·{' '}
                    {formatDateTime(meal.consumed_at)}
                  </p>
                </div>

                <div className="meal-entry-actions flex items-center gap-2">
                  <p className="shrink-0 text-sm font-bold text-sky-400">{kcal} {pl.kcal}</p>
                  <button
                    type="button"
                    onClick={() => onEdit(meal)}
                    className="rounded-lg p-1.5 text-slate-400"
                    title={pl.edytujWpis}
                  >
                    <span>{pl.edit}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(meal.id)}
                    className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-400"
                    title={pl.usunWpis}
                  >
                    <span>{pl.remove}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
