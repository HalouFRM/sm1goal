import { useEffect } from 'react';

let locks = 0;
let restore = () => {};

/** Keep the document still while a dialog scrolls, including iOS Safari. */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    if (locks++ === 0) {
      const y = window.scrollY;
      const body = document.body;
      const previous = { position: body.style.position, top: body.style.top, width: body.style.width, overflow: body.style.overflow };
      Object.assign(body.style, { position: 'fixed', top: `-${y}px`, width: '100%', overflow: 'hidden' });
      restore = () => { Object.assign(body.style, previous); window.scrollTo(0, y); };
    }
    return () => { if (--locks === 0) restore(); };
  }, [active]);
}
