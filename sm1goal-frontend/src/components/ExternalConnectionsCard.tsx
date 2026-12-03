import { pl } from '../i18n/pl';
import { useEffect, useState, type FormEvent } from 'react';
import { Apple, Dumbbell, Footprints, PlugZap, Unlink } from 'lucide-react';
import { apiFetch } from '../api/client';
import { formatDateTime, type ExternalConnection, type ExternalProvider, type MealType } from '../types';
import { useToast } from './toastState';

interface ExternalConnectionsCardProps {
  connections: ExternalConnection[];
  onRefreshConnections: () => Promise<void>;
  onFitatuMealSynced: () => Promise<void>;
  defaultDateIso?: string;
}

interface FitatuPreset {
  id: string;
  label: string;
  productName: string;
  kcal: string;
  protein: string;
  fat: string;
  carbs: string;
  grams: string;
  mealType: MealType;
}

const FITATU_PRESETS: FitatuPreset[] = [
  {
    id: 'yogurt-berries',
    label: pl.jogurtGreckiZOwocami200G,
    productName: pl.jogurtGrecki2ZOwocami,
    kcal: '78',
    protein: '8.5',
    fat: '2.0',
    carbs: '6.5',
    grams: '200',
    mealType: '\u0417\u0430\u0432\u0442\u0440\u0430\u043a',
  },
  {
    id: 'salmon-quinoa',
    label: pl.lososZKomosa280G,
    productName: pl.lososZKomosaIBrokulami,
    kcal: '168',
    protein: '14.5',
    fat: '7.2',
    carbs: '11.4',
    grams: '280',
    mealType: '\u041e\u0431\u0435\u0434',
  },
  {
    id: 'protein-shake',
    label: pl.koktajlBialkowy300G,
    productName: pl.bialkoSerwatkoweZMlekiem15,
    kcal: '92',
    protein: '11.0',
    fat: '1.8',
    carbs: '7.5',
    grams: '300',
    mealType: '\u041f\u0435\u0440\u0435\u043a\u0443\u0441',
  },
];

const PROVIDERS: Array<{
  id: ExternalProvider;
  name: string;
  description: string;
  accent: string;
  Icon: typeof Footprints;
}> = [
  {
    id: 'STRAVA',
    name: 'Strava',
    description: pl.bieganieRowerIKardio,
    accent: 'bg-orange-500/15 text-orange-400',
    Icon: Footprints,
  },
  {
    id: 'HEVY',
    name: 'Hevy',
    description: pl.treningiSiloweICwiczenia,
    accent: 'bg-sky-500/15 text-sky-400',
    Icon: Dumbbell,
  },
  {
    id: 'FITATU',
    name: 'Fitatu',
    description: pl.importProduktowIPosilkow,
    accent: 'bg-sky-500/15 text-sky-400',
    Icon: Apple,
  },
];

export function ExternalConnectionsCard({
  connections,
  onRefreshConnections,
  onFitatuMealSynced,
  defaultDateIso,
}: ExternalConnectionsCardProps) {
  const { showToast } = useToast();
  const [busyProvider, setBusyProvider] = useState<ExternalProvider | null>(null);
  const [fitatuOpen, setFitatuOpen] = useState(false);

  const [presetId, setPresetId] = useState(FITATU_PRESETS[0].id);
  const [productName, setProductName] = useState(FITATU_PRESETS[0].productName);
  const [kcal, setKcal] = useState(FITATU_PRESETS[0].kcal);
  const [protein, setProtein] = useState(FITATU_PRESETS[0].protein);
  const [fat, setFat] = useState(FITATU_PRESETS[0].fat);
  const [carbs, setCarbs] = useState(FITATU_PRESETS[0].carbs);
  const [grams, setGrams] = useState(FITATU_PRESETS[0].grams);
  const [mealType, setMealType] = useState<MealType>(FITATU_PRESETS[0].mealType);
  const [syncingFitatu, setSyncingFitatu] = useState(false);

  useEffect(() => {
    if (!fitatuOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFitatuOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [fitatuOpen]);

  const applyPreset = (id: string) => {
    setPresetId(id);
    const p = FITATU_PRESETS.find((item) => item.id === id);
    if (!p) return;
    setProductName(p.productName);
    setKcal(p.kcal);
    setProtein(p.protein);
    setFat(p.fat);
    setCarbs(p.carbs);
    setGrams(p.grams);
    setMealType(p.mealType);
  };

  const handleConnect = async (provider: ExternalProvider) => {
    setBusyProvider(provider);
    try {
      await apiFetch('/connections', {
        method: 'POST',
        body: JSON.stringify({ provider, is_active: true }),
      });
      await onRefreshConnections();
      showToast('success', `${provider}${pl.demonstracjaWlaczona}`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : pl.bladPolaczenia);
    } finally {
      setBusyProvider(null);
    }
  };

  const handleDisconnect = async (provider: ExternalProvider) => {
    setBusyProvider(provider);
    try {
      await apiFetch(`/connections/${provider}`, { method: 'DELETE' });
      await onRefreshConnections();
      showToast('success', `${provider}${pl.demonstracjaWylaczona}`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : pl.bladRozlaczenia);
    } finally {
      setBusyProvider(null);
    }
  };

  const handleFitatuSync = async (e: FormEvent) => {
    e.preventDefault();
    setSyncingFitatu(true);
    try {
      await apiFetch('/meals/sync', {
        method: 'POST',
        body: JSON.stringify({
          provider: 'FITATU',
          payload: {
            product_name: productName.trim(),
            energy_kcal_100g: Number(kcal) || 0,
            protein_100g: Number(protein) || 0,
            fat_100g: Number(fat) || 0,
            carbs_100g: Number(carbs) || 0,
            portion_grams: Number(grams) || 100,
            meal_category: mealType,
          },
          ...(defaultDateIso ? { consumed_at: defaultDateIso } : {}),
        }),
      });
      await onFitatuMealSynced();
      showToast('success', `${pl.dodanoDemonstracyjnaPorcjeFitatu}${productName.trim()}`);
      setFitatuOpen(false);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : pl.bladImportuFitatu);
    } finally {
      setSyncingFitatu(false);
    }
  };

  return (
    <>
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">

            <div>
              <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
                {pl.polaczeniaDemonstracyjne}
              </p>
              <h2 className="text-lg font-bold text-white">{pl.demonstracjaStravaHevyFitatu}</h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFitatuOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-300 ring-1 ring-sky-500/30 transition hover:bg-sky-500/25"
          >

            {pl.porcjaDemonstracyjnaFitatu}
          </button>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {PROVIDERS.map(({ id, name, description, accent, Icon }) => {
            const conn = connections.find((c) => c.provider === id);
            const active = Boolean(conn?.is_active);
            const busy = busyProvider === id;

            return (
              <div
                key={id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${accent}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-semibold text-white">{name}</p>
                      <p className="text-xs text-slate-400">{description}</p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      active
                        ? 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {active ? pl.demonstracjaWlaczonaLabel : pl.demonstracjaWylaczonaLabel}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-slate-800/70 pt-2.5 text-xs">
                  <span className="text-slate-500">
                    {conn?.last_synced_at
                      ? `${pl.synchronizacja}${formatDateTime(conn.last_synced_at)}`
                      : pl.jeszczeNieZsynchronizowano}
                  </span>

                  {active ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDisconnect(id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium text-rose-300 transition hover:bg-rose-500/15 disabled:opacity-50"
                    >
                      <Unlink className="h-3.5 w-3.5" />
                      {pl.wylaczDemonstracje}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleConnect(id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 font-medium text-sky-300 transition hover:bg-slate-700 disabled:opacity-50"
                    >
                      <PlugZap className="h-3.5 w-3.5" />
                      {pl.wlaczDemonstracje}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {fitatuOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setFitatuOpen(false)}
        >
          <div
            className="relative z-50 max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
                  {pl.daneDemonstracyjneFitatu}
                </p>
                <h3 className="mt-0.5 text-lg font-bold text-white">
                  {pl.dodawaniePorcjiDemonstracyjnejFitatu}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFitatuOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <span>{pl.close}</span>
              </button>
            </div>

            <form onSubmit={(e) => void handleFitatuSync(e)} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs text-slate-400">{pl.szablonFitatu}</label>
                <select
                  value={presetId}
                  onChange={(e) => applyPreset(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                >
                  {FITATU_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-400">{pl.nazwaProduktu}</label>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">{pl.kcal100G}</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={kcal}
                    onChange={(e) => setKcal(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">{pl.protein}</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={protein}
                    onChange={(e) => setProtein(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">{pl.fat}</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={fat}
                    onChange={(e) => setFat(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">{pl.carbs}</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={carbs}
                    onChange={(e) => setCarbs(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">{pl.porcjaG}</label>
                  <input
                    type="number"
                    min={1}
                    value={grams}
                    onChange={(e) => setGrams(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">{pl.posilek}</label>
                  <select
                    value={mealType}
                    onChange={(e) => setMealType(e.target.value as MealType)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                  >
                    <option value={pl.sniadanie}>{pl.sniadanie}</option>
                    <option value={pl.obiad}>{pl.obiad}</option>
                    <option value={pl.kolacja}>{pl.kolacja}</option>
                    <option value={pl.przekaska}>{pl.przekaska}</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFitatuOpen(false)}
                  className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
                >
                  {pl.cancel}
                </button>
                <button
                  type="submit"
                  disabled={syncingFitatu}
                  className="rounded-xl bg-action px-4 py-2 text-sm font-semibold text-[#090A0D] transition hover:bg-white disabled:opacity-60"
                >
                  {syncingFitatu ? pl.importowanie : pl.dodajPorcjeDemonstracyjna}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
