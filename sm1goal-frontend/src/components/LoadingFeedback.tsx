import { useEffect, useState } from 'react';
import { pl } from '../i18n/pl';

export function LoadingFeedback() {
  const [delayed, setDelayed] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setDelayed(true), 5000);
    return () => window.clearTimeout(timer);
  }, []);
  return delayed ? <p role="status" className="text-sm text-slate-400">{pl.coldStart}</p> : null;
}
