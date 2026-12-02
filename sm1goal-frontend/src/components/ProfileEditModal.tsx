import { useEffect, useState, type FormEvent } from 'react';
import { Trash2, X } from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { toNum, type FitnessGoal, type UserProfile } from '../types';
import { useToast } from './Toast';

interface ProfileEditModalProps {
  open: boolean;
  onClose: () => void;
  user: UserProfile;
}

export function ProfileEditModal({ open, onClose, user }: ProfileEditModalProps) {
  const { updateUser, logout } = useAuth();
  const { showToast } = useToast();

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
    setFullName(user.full_name);
    setWeightKg(user.weight_kg ? String(toNum(user.weight_kg)) : '');
    setHeightCm(user.height_cm ? String(user.height_cm) : '');
    setAge(user.age ? String(user.age) : '');
    setGender(user.gender === 'FEMALE' ? 'FEMALE' : 'MALE');
    setGoal(user.goal ?? 'MAINTAIN');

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
      showToast('success', 'Профиль обновлён');
      onClose();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Ошибка обновления профиля');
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
      showToast('error', err instanceof Error ? err.message : 'Ошибка экспорта');
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Вы уверены? Все данные будут удалены безвозвратно (RODO).')) {
      return;
    }
    setDeleting(true);
    try {
      await apiFetch('/users/me', { method: 'DELETE' });
      showToast('success', 'Аккаунт удалён');
      logout();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Ошибка удаления аккаунта');
    } finally {
      setDeleting(false);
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
          <h3 className="text-lg font-bold text-white">Настройки профиля</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <button type="button" onClick={() => void handleExport()} className="mt-3 rounded-lg border border-slate-700 px-3 py-2 text-sm">
          Скачать профиль, тренировки и питание (JSON)
        </button>

        <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs text-slate-400">Имя</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Вес (кг)</label>
              <input
                type="number"
                min={20}
                max={400}
                step="0.1"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Рост (см)</label>
              <input
                type="number"
                min={80}
                max={260}
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Возраст</label>
              <input
                type="number"
                min={10}
                max={120}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Пол</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'MALE' | 'FEMALE')}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="MALE">Мужской</option>
                <option value="FEMALE">Женский</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Фитнес-цель</label>
            <select
              value={goal}
              onChange={(e) => setGoal(e.target.value as FitnessGoal)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="LOSE_WEIGHT">Похудение (−400 ккал)</option>
              <option value="MAINTAIN">Поддержание веса</option>
              <option value="GAIN_MUSCLE">Набор массы (+350 ккал)</option>
            </select>
          </div>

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
              disabled={saving}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {saving ? 'Сохранение...' : 'Сохранить'}
            </button>
          </div>
        </form>

        <div className="mt-6 border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={() => void handleDeleteAccount()}
            disabled={deleting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500/20 px-4 py-2.5 text-sm font-semibold text-rose-200 ring-1 ring-rose-500/40 transition hover:bg-rose-500/30 disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" />
            {deleting ? 'Удаление...' : 'Удалить аккаунт (RODO)'}
          </button>
        </div>
      </div>
    </div>
  );
}
