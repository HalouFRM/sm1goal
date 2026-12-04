import { useScrollLock } from '../lib/useScrollLock';
import { pl } from '../i18n/pl';
import { useEffect, useState, type FormEvent } from 'react';

import { apiFetch } from '../api/client';
import { useAuth } from '../context/authState';
import { toNum, type FitnessGoal, type UserProfile } from '../types';
import { useToast } from './toastState';

interface ProfileEditModalProps {
  open: boolean;
  onClose: () => void;
  user: UserProfile;
}

export function ProfileEditModal({ open, onClose, user }: ProfileEditModalProps) {
  const { updateUser, logout } = useAuth();
  const { showToast } = useToast();
  useScrollLock(open);

  const [fullName, setFullName] = useState(user.full_name);
  const [weightKg, setWeightKg] = useState(user.weight_kg ? String(toNum(user.weight_kg)) : '');
  const [heightCm, setHeightCm] = useState(user.height_cm ? String(user.height_cm) : '');
  const [age, setAge] = useState(user.age ? String(user.age) : '');
  const [gender, setGender] = useState<'MALE' | 'FEMALE'>(
    user.gender === 'FEMALE' ? 'FEMALE' : 'MALE'
  );
  const [goal, setGoal] = useState<FitnessGoal>(user.goal ?? 'MAINTAIN');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, user, onClose]);

  if (!open) return null;

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await apiFetch<UserProfile>('/users/me', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: fullName.trim(),
          weight_kg: weightKg ? Number(weightKg) : null,
          height_cm: heightCm ? Number(heightCm) : null,
          age: age ? Number(age) : null,
          gender,
          goal,
        }),
      });
      updateUser(updated);
      showToast('success', pl.profilZaktualizowany);
      onClose();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : pl.nieUdaloSieZapisacProfilu);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    try {
      const data = await apiFetch<unknown>('/users/me/export');
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'sm1goal-export.json';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : pl.nieUdaloSieWyeksportowacDanych);
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm(pl.czyNaPewnoChceszTrwaleUsunacKontoIWszystkieDane)) {
      return;
    }
    setDeleting(true);
    try {
      await apiFetch('/users/me', { method: 'DELETE' });
      showToast('success', pl.kontoUsuniete);
      logout();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : pl.nieUdaloSieUsunacKonta);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="modal-panel relative z-50 max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white">{pl.profile}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <span>{pl.close}</span>
          </button>
        </div>

        <button type="button" onClick={() => void handleExport()} className="mt-3 rounded-lg border border-slate-700 px-3 py-2 text-sm">
          {pl.eksportujProfilTreningiIPosilkiJSON}
        </button>

        <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs text-slate-400">{pl.imieINazwisko}</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">{pl.masaCialaKg}</label>
              <input
                type="number"
                min={20}
                max={400}
                step="0.1"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">{pl.wzrostCm}</label>
              <input
                type="number"
                min={80}
                max={260}
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">{pl.wiek}</label>
              <input
                type="number"
                min={10}
                max={120}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">{pl.plec}</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'MALE' | 'FEMALE')}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              >
                <option value="MALE">{pl.mezczyzna}</option>
                <option value="FEMALE">{pl.kobieta}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">{pl.cel}</label>
            <select
              value={goal}
              onChange={(e) => setGoal(e.target.value as FitnessGoal)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            >
              <option value="LOSE_WEIGHT">{pl.redukcjaMasy400Kcal}</option>
              <option value="MAINTAIN">{pl.utrzymanieMasy}</option>
              <option value="GAIN_MUSCLE">{pl.budowaMasy350Kcal}</option>
            </select>
          </div>

          <div className="modal-actions flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              {pl.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-action px-4 py-2 text-sm font-semibold text-[#090A0D] transition hover:bg-white disabled:opacity-60"
            >
              {saving ? pl.zapisywanie : pl.save}
            </button>
          </div>
        </form>

        <button type="button" className="mt-4 w-full rounded-xl border border-slate-800 px-4 py-3 text-sm" onClick={logout}>{pl.wylogujSie}</button>

        <div className="mt-6 border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={() => void handleDeleteAccount()}
            disabled={deleting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500/20 px-4 py-2.5 text-sm font-semibold text-rose-200 ring-1 ring-rose-500/40 transition hover:bg-rose-500/30 disabled:opacity-60"
          >

            {deleting ? pl.usuwanie : pl.usunKontoRODO}
          </button>
        </div>
      </div>
    </div>
  );
}
