import { pl } from '../i18n/pl';
import { useEffect, useState, type FormEvent } from 'react';
import { Footprints, SlidersHorizontal } from 'lucide-react';

type SyncProvider = 'STRAVA' | 'HEVY';

interface HevyExerciseDraft {
  exercise_name: string;
  sets: string;
  reps: string;
  weight_kg: string;
}

interface StravaPreset {
  id: string;
  label: string;
  name: string;
  sportType: 'Run' | 'Ride' | 'Cardio';
  minutes: string;
  distanceKm: string;
  kilojoules: string;
}

interface HevyPreset {
  id: string;
  label: string;
  title: string;
  minutes: string;
  estimatedKcal: string;
  exercises: HevyExerciseDraft[];
}

const STRAVA_PRESETS: StravaPreset[] = [
  {
    id: 'run-5k',
    label: pl.porannyBieg54Km,
    name: pl.porannyBiegWParku,
    sportType: 'Run',
    minutes: '35',
    distanceKm: '5.4',
    kilojoules: '1450',
  },
  {
    id: 'run-intervals',
    label: pl.biegInterwalowy8Km,
    name: pl.interwalyNaStadionie,
    sportType: 'Run',
    minutes: '45',
    distanceKm: '8.0',
    kilojoules: '2100',
  },
  {
    id: 'ride-road',
    label: pl.jazdaRowerem24Km,
    name: pl.jazdaSzosowa,
    sportType: 'Ride',
    minutes: '60',
    distanceKm: '24.0',
    kilojoules: '2300',
  },
  {
    id: 'run-long',
    label: pl.dlugiBieg125Km,
    name: pl.dlugiNiedzielnyBieg,
    sportType: 'Run',
    minutes: '75',
    distanceKm: '12.5',
    kilojoules: '3200',
  },
];

const POPULAR_EXERCISES = [
  pl.przysiadZeSztanga,
  pl.wyciskanieSztangiLezac,
  pl.martwyCiag,
  pl.wioslowanieSztanga,
  pl.wypychanieNaSuwnicy,
  pl.sciaganieDrazka,
  pl.wyciskanieHantliNaLawceSkosnej,
  pl.wyciskanieZolnierskie,
  pl.podciaganie,
  pl.pompkiNaPoreczach,
  pl.uginanieRamionZeSztanga,
  pl.prostowanieRamionNaWyciagu,
  pl.wykrokiZHantlami,
  pl.unoszenieHantliBokiem,
  pl.spieciaBrzucha,
];

const HEVY_PRESETS: HevyPreset[] = [
  {
    id: 'legs-back',
    label: pl.nogiIPlecy4Cwiczenia,
    title: pl.nogiIPlecy,
    minutes: '60',
    estimatedKcal: '420',
    exercises: [
      { exercise_name: pl.przysiadZeSztanga, sets: '4', reps: '10', weight_kg: '80' },
      { exercise_name: pl.wypychanieNaSuwnicy, sets: '3', reps: '12', weight_kg: '120' },
      { exercise_name: pl.wioslowanieSztanga, sets: '4', reps: '10', weight_kg: '60' },
      { exercise_name: pl.podciaganie, sets: '3', reps: '8', weight_kg: '0' },
    ],
  },
  {
    id: 'push',
    label: pl.klatkaPiersiowaITriceps4Cwiczenia,
    title: pl.klatkaPiersiowaBarkiITriceps,
    minutes: '55',
    estimatedKcal: '380',
    exercises: [
      { exercise_name: pl.wyciskanieSztangiLezac, sets: '4', reps: '8', weight_kg: '85' },
      { exercise_name: pl.wyciskanieHantliNaLawceSkosnej, sets: '3', reps: '10', weight_kg: '26' },
      { exercise_name: pl.pompkiNaPoreczach, sets: '3', reps: '12', weight_kg: '0' },
      { exercise_name: pl.prostowanieRamionNaWyciagu, sets: '3', reps: '12', weight_kg: '25' },
    ],
  },
  {
    id: 'pull',
    label: pl.plecyIBiceps4Cwiczenia,
    title: pl.plecyIBiceps,
    minutes: '55',
    estimatedKcal: '390',
    exercises: [
      { exercise_name: pl.martwyCiag, sets: '3', reps: '6', weight_kg: '110' },
      { exercise_name: pl.sciaganieDrazka, sets: '4', reps: '10', weight_kg: '55' },
      { exercise_name: pl.wioslowanieSztanga, sets: '3', reps: '10', weight_kg: '60' },
      { exercise_name: pl.uginanieRamionZeSztanga, sets: '3', reps: '12', weight_kg: '30' },
    ],
  },
  {
    id: 'shoulders-core',
    label: pl.barkiITulow3Cwiczenia,
    title: pl.barkiIBrzuch,
    minutes: '45',
    estimatedKcal: '310',
    exercises: [
      { exercise_name: pl.wyciskanieZolnierskie, sets: '4', reps: '8', weight_kg: '50' },
      { exercise_name: pl.unoszenieHantliBokiem, sets: '4', reps: '15', weight_kg: '12' },
      { exercise_name: pl.spieciaBrzucha, sets: '3', reps: '20', weight_kg: '0' },
    ],
  },
];

interface WorkoutSyncFormProps {
  onSync: (provider: SyncProvider, payload: Record<string, unknown>) => Promise<void>;
  syncing: boolean;
}

function estimateHevyKcal(minutesVal: string, exercises: HevyExerciseDraft[]): number {
  const mins = Math.max(1, Number(minutesVal) || 0);
  const baseFromTime = mins * 4;
  const fromExercises = exercises.reduce((sum, ex) => {
    if (!ex.exercise_name.trim()) return sum;
    const sets = Math.max(1, Number(ex.sets) || 0);
    const reps = Math.max(1, Number(ex.reps) || 0);
    const weight = Math.max(0, Number(ex.weight_kg) || 0);
    // Учитываем количество подходов, повторений и рабочий вес
    const volumePerSet = 5 + Math.min(10, (weight * reps) / 250 + reps * 0.15);
    return sum + sets * volumePerSet;
  }, 0);
  return Math.max(50, Math.round(baseFromTime + fromExercises));
}

function estimateStravaKj(
  minutesVal: string,
  distanceKmVal: string,
  sport: 'Run' | 'Ride' | 'Cardio'
): number {
  const mins = Math.max(1, Number(minutesVal) || 0);
  const km = Math.max(0, Number(distanceKmVal) || 0);
  const kcalPerMin = sport === 'Run' ? 10 : sport === 'Ride' ? 8.5 : 8;
  const estimatedKcal = mins * kcalPerMin + km * (sport === 'Run' ? 12 : 4);
  return Math.max(50, Math.round(estimatedKcal / 0.239));
}

export function WorkoutSyncForm({ onSync, syncing }: WorkoutSyncFormProps) {
  const [syncProvider, setSyncProvider] = useState<SyncProvider>('HEVY');
  const [modalOpen, setModalOpen] = useState(false);

  // Strava state
  const [stravaPresetId, setStravaPresetId] = useState(STRAVA_PRESETS[0].id);
  const [stravaName, setStravaName] = useState(STRAVA_PRESETS[0].name);
  const [stravaSport, setStravaSport] = useState<'Run' | 'Ride' | 'Cardio'>(STRAVA_PRESETS[0].sportType);
  const [stravaMinutes, setStravaMinutes] = useState(STRAVA_PRESETS[0].minutes);
  const [stravaDistanceKm, setStravaDistanceKm] = useState(STRAVA_PRESETS[0].distanceKm);
  const [stravaKilojoules, setStravaKilojoules] = useState(STRAVA_PRESETS[0].kilojoules);
  const [stravaManualKj, setStravaManualKj] = useState(false);

  // Hevy state
  const [hevyPresetId, setHevyPresetId] = useState(HEVY_PRESETS[0].id);
  const [hevyTitle, setHevyTitle] = useState(HEVY_PRESETS[0].title);
  const [hevyMinutes, setHevyMinutes] = useState(HEVY_PRESETS[0].minutes);
  const [hevyEstimatedKcal, setHevyEstimatedKcal] = useState(HEVY_PRESETS[0].estimatedKcal);
  const [hevyManualKcal, setHevyManualKcal] = useState(false);
  const [hevyExercises, setHevyExercises] = useState<HevyExerciseDraft[]>(HEVY_PRESETS[0].exercises);

  useEffect(() => {
    if (!modalOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [modalOpen]);

  const applyStravaPreset = (id: string) => {
    setStravaPresetId(id);
    const preset = STRAVA_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setStravaName(preset.name);
    setStravaSport(preset.sportType);
    setStravaMinutes(preset.minutes);
    setStravaDistanceKm(preset.distanceKm);
    setStravaKilojoules(preset.kilojoules);
    setStravaManualKj(false);
  };

  const updateStravaFields = (
    nextMinutes: string,
    nextDistanceKm: string,
    nextSport: 'Run' | 'Ride' | 'Cardio'
  ) => {
    setStravaMinutes(nextMinutes);
    setStravaDistanceKm(nextDistanceKm);
    setStravaSport(nextSport);
    if (!stravaManualKj) {
      setStravaKilojoules(String(estimateStravaKj(nextMinutes, nextDistanceKm, nextSport)));
    }
  };

  const applyHevyPreset = (id: string) => {
    setHevyPresetId(id);
    const preset = HEVY_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setHevyTitle(preset.title);
    setHevyMinutes(preset.minutes);
    const clonedExercises = preset.exercises.map((ex) => ({ ...ex }));
    setHevyExercises(clonedExercises);
    setHevyManualKcal(false);
    setHevyEstimatedKcal(String(estimateHevyKcal(preset.minutes, clonedExercises)));
  };

  const syncHevyExercises = (nextExercises: HevyExerciseDraft[], nextMinutes = hevyMinutes) => {
    setHevyExercises(nextExercises);
    if (!hevyManualKcal) {
      setHevyEstimatedKcal(String(estimateHevyKcal(nextMinutes, nextExercises)));
    }
  };

  const addExercise = () => {
    syncHevyExercises([
      ...hevyExercises,
      { exercise_name: POPULAR_EXERCISES[0], sets: '3', reps: '10', weight_kg: '40' },
    ]);
  };

  const removeExercise = (idx: number) => {
    syncHevyExercises(hevyExercises.filter((_, i) => i !== idx));
  };

  const updateExercise = (idx: number, field: keyof HevyExerciseDraft, value: string) => {
    syncHevyExercises(
      hevyExercises.map((ex, i) => (i === idx ? { ...ex, [field]: value } : ex))
    );
  };

  const submitSync = async () => {
    const payload =
      syncProvider === 'STRAVA'
        ? {
            name: stravaName.trim() || 'Strava Run',
            sport_type: stravaSport,
            elapsed_time: Math.max(60, Math.round((Number(stravaMinutes) || 30) * 60)),
            distance: Math.max(0, Math.round((Number(stravaDistanceKm) || 0) * 1000)),
            kilojoules: stravaKilojoules ? Number(stravaKilojoules) : undefined,
          }
        : {
            title: hevyTitle.trim() || 'Hevy Strength Session',
            duration_sec: Math.max(60, Math.round((Number(hevyMinutes) || 60) * 60)),
            estimated_kcal: Number(hevyEstimatedKcal) || 300,
            exercises: hevyExercises
              .filter((ex) => ex.exercise_name.trim())
              .map((ex) => ({
                exercise_name: ex.exercise_name.trim(),
                sets: Math.max(1, Number(ex.sets) || 3),
                reps: Math.max(1, Number(ex.reps) || 10),
                weight_kg: Math.max(0, Number(ex.weight_kg) || 0),
              })),
          };

    await onSync(syncProvider, payload);
    setModalOpen(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitSync();
  };

  return (
    <>
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
              {pl.daneDemonstracyjne}
            </p>
            <h2 className="mt-0.5 text-lg font-bold text-white">{pl.demonstracjaStravaHevy}</h2>
          </div>

        </div>

        {/* Переключатель провайдера */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-950 p-1 ring-1 ring-slate-800">
          <button
            type="button"
            onClick={() => setSyncProvider('HEVY')}
            className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition ${
              syncProvider === 'HEVY'
                ? 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >

            {pl.hevyDemonstracja}
          </button>
          <button
            type="button"
            onClick={() => setSyncProvider('STRAVA')}
            className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition ${
              syncProvider === 'STRAVA'
                ? 'bg-orange-500/20 text-orange-300 ring-1 ring-orange-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Footprints className="h-3.5 w-3.5" />
            {pl.stravaDemonstracja}
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3">
          {syncProvider === 'STRAVA' ? (
            <>
              <div>
                <label className="mb-1 block text-xs text-slate-400">{pl.gotowySzablon}</label>
                <select
                  value={stravaPresetId}
                  onChange={(e) => applyStravaPreset(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                >
                  {STRAVA_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">{pl.rodzaj}</label>
                  <select
                    value={stravaSport}
                    onChange={(e) =>
                      updateStravaFields(
                        stravaMinutes,
                        stravaDistanceKm,
                        e.target.value as 'Run' | 'Ride' | 'Cardio'
                      )
                    }
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                  >
                    <option value="Run">{pl.bieganie}</option>
                    <option value="Ride">{pl.rower}</option>
                    <option value="Cardio">{pl.kardio}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">{pl.minuty}</label>
                  <input
                    type="number"
                    min={1}
                    value={stravaMinutes}
                    onChange={(e) =>
                      updateStravaFields(e.target.value, stravaDistanceKm, stravaSport)
                    }
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">{pl.dystansKm}</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={stravaDistanceKm}
                    onChange={(e) =>
                      updateStravaFields(stravaMinutes, e.target.value, stravaSport)
                    }
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>
              <p className="text-xs text-slate-400">
                {pl.szacowaneSpalanie}{' '}
                <span className="font-semibold text-amber-400">
                  −{Math.round((Number(stravaKilojoules) || 0) * 0.239)} {pl.kcal}
                </span>{' '}
                ({stravaKilojoules || 0} {pl.kj}
              </p>
            </>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-xs text-slate-400">{pl.szablonTreningu}</label>
                <select
                  value={hevyPresetId}
                  onChange={(e) => applyHevyPreset(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                >
                  {HEVY_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-300">
                    {pl.cwiczenia}{hevyExercises.length})
                  </span>
                  <span className="text-slate-400">
                    {hevyMinutes} {pl.min}{hevyEstimatedKcal} {pl.kcal}
                  </span>
                </div>
                <div className="max-h-28 space-y-1 overflow-y-auto text-xs text-slate-400">
                  {hevyExercises.map((ex, i) => (
                    <div key={i} className="flex items-center justify-between gap-2">
                      <span className="truncate text-slate-200">{ex.exercise_name}</span>
                      <span className="shrink-0 font-mono text-slate-400">
                        {ex.sets}×{ex.reps} · {ex.weight_kg}{pl.kilograms}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {pl.dostosuj}
            </button>
            <button
              type="submit"
              disabled={syncing}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-[#090A0D] transition hover:bg-white disabled:opacity-60"
            >

              {syncing ? pl.synchronizacjaLabel : `${pl.dodajTreningDemonstracyjny}${syncProvider}`}
            </button>
          </div>
        </form>
      </div>

      {/* Окно детальной настройки импорта (упражнения, подходы, вес / Strava параметры) */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="relative z-50 max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
                  {pl.konfiguracjaImportu} {syncProvider}
                </p>
                <h3 className="mt-0.5 text-lg font-bold text-white">
                  {syncProvider === 'HEVY'
                    ? pl.cwiczeniaSerieIObciazenia
                    : pl.konfiguracjaAktywnosciStrava}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <span>{pl.close}</span>
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
              {syncProvider === 'STRAVA' ? (
                <>
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">{pl.nazwaAktywnosci}</label>
                    <input
                      type="text"
                      value={stravaName}
                      onChange={(e) => setStravaName(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-xs text-slate-400">{pl.rodzaj}</label>
                      <select
                        value={stravaSport}
                        onChange={(e) =>
                          updateStravaFields(
                            stravaMinutes,
                            stravaDistanceKm,
                            e.target.value as 'Run' | 'Ride' | 'Cardio'
                          )
                        }
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                      >
                        <option value="Run">{pl.bieganie}</option>
                        <option value="Ride">{pl.rower}</option>
                        <option value="Cardio">{pl.kardio}</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-slate-400">{pl.czasMin}</label>
                      <input
                        type="number"
                        min={1}
                        value={stravaMinutes}
                        onChange={(e) =>
                          updateStravaFields(e.target.value, stravaDistanceKm, stravaSport)
                        }
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-slate-400">{pl.dystansKm}</label>
                      <input
                        type="number"
                        min={0}
                        step="0.1"
                        value={stravaDistanceKm}
                        onChange={(e) =>
                          updateStravaFields(stravaMinutes, e.target.value, stravaSport)
                        }
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs text-slate-400">
                        <span>{pl.kjOpcjonalnie}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setStravaManualKj(false);
                            setStravaKilojoules(
                              String(estimateStravaKj(stravaMinutes, stravaDistanceKm, stravaSport))
                            );
                          }}
                          className={`rounded px-1.5 py-0.5 text-[11px] font-medium transition ${
                            stravaManualKj
                              ? 'bg-slate-800 text-sky-400 hover:bg-slate-700'
                              : 'bg-sky-500/15 text-sky-300'
                          }`}
                          title={pl.obliczKJAutomatycznie}
                        >
                          {pl.automatycznie}
                        </button>
                      </div>
                      <input
                        type="number"
                        min={0}
                        value={stravaKilojoules}
                        onChange={(e) => {
                          setStravaManualKj(true);
                          setStravaKilojoules(e.target.value);
                        }}
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-1">
                      <label className="mb-1 block text-xs text-slate-400">{pl.szablon}</label>
                      <select
                        value={hevyPresetId}
                        onChange={(e) => applyHevyPreset(e.target.value)}
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                      >
                        {HEVY_PRESETS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs text-slate-400">{pl.nazwaTreningu}</label>
                      <input
                        type="text"
                        value={hevyTitle}
                        onChange={(e) => setHevyTitle(e.target.value)}
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs text-slate-400">{pl.czasTrwaniaMin}</label>
                      <input
                        type="number"
                        min={1}
                        value={hevyMinutes}
                        onChange={(e) => {
                          const nextMins = e.target.value;
                          setHevyMinutes(nextMins);
                          if (!hevyManualKcal) {
                            setHevyEstimatedKcal(
                              String(estimateHevyKcal(nextMins, hevyExercises))
                            );
                          }
                        }}
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                        required
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs text-slate-400">
                        <span>{pl.spaloneKcal}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setHevyManualKcal(false);
                            setHevyEstimatedKcal(
                              String(estimateHevyKcal(hevyMinutes, hevyExercises))
                            );
                          }}
                          className={`rounded px-1.5 py-0.5 text-[11px] font-medium transition ${
                            hevyManualKcal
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
                        min={10}
                        value={hevyEstimatedKcal}
                        onChange={(e) => {
                          setHevyManualKcal(true);
                          setHevyEstimatedKcal(e.target.value);
                        }}
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-300">
                        {pl.cwiczenia}{hevyExercises.length})
                      </span>
                      <button
                        type="button"
                        onClick={addExercise}
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-300 hover:bg-sky-500/25"
                      >

                        {pl.dodajCwiczenie}
                      </button>
                    </div>

                    <datalist id="popular-exercises-list">
                      {POPULAR_EXERCISES.map((name) => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>

                    <div className="space-y-2">
                      {hevyExercises.map((ex, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-12 items-end gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5"
                        >
                          <div className="col-span-12 sm:col-span-5">
                            <label className="mb-1 block text-[11px] text-slate-400">
                              {pl.wybierzLubWpiszCwiczenie}
                            </label>
                            <input
                              type="text"
                              list="popular-exercises-list"
                              value={ex.exercise_name}
                              onChange={(e) => updateExercise(idx, 'exercise_name', e.target.value)}
                              placeholder={pl.naPrzykladWyciskanieSztangi}
                              className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                              required
                            />
                          </div>
                          <div className="col-span-4 sm:col-span-2">
                            <label className="mb-1 block text-[11px] text-slate-400">{pl.serie}</label>
                            <input
                              type="number"
                              min={1}
                              value={ex.sets}
                              onChange={(e) => updateExercise(idx, 'sets', e.target.value)}
                              className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                              required
                            />
                          </div>
                          <div className="col-span-4 sm:col-span-2">
                            <label className="mb-1 block text-[11px] text-slate-400">{pl.powtorzenia}</label>
                            <input
                              type="number"
                              min={1}
                              value={ex.reps}
                              onChange={(e) => updateExercise(idx, 'reps', e.target.value)}
                              className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                              required
                            />
                          </div>
                          <div className="col-span-3 sm:col-span-2">
                            <label className="mb-1 block text-[11px] text-slate-400">{pl.masaCialaKg}</label>
                            <input
                              type="number"
                              min={0}
                              step="0.5"
                              value={ex.weight_kg}
                              onChange={(e) => updateExercise(idx, 'weight_kg', e.target.value)}
                              className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                            />
                          </div>
                          <div className="col-span-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() => removeExercise(idx)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                              title={pl.usunCwiczenie}
                            >
                              <span>{pl.remove}</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
                >
                  {pl.cancel}
                </button>
                <button
                  type="submit"
                  disabled={syncing}
                  className="inline-flex items-center gap-2 rounded-xl bg-action px-4 py-2 text-sm font-semibold text-[#090A0D] transition hover:bg-white disabled:opacity-60"
                >

                  {syncing ? pl.importowanie : `${pl.dodajTreningDemonstracyjny}${syncProvider}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
