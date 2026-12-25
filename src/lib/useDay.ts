import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

// Ekran gece boyu açık kalırsa ya da uygulama ertesi gün öne gelirse gün yenilenir (`dayOf`: o anın gün metni).
export function useDay(dayOf: () => string): string {
  const [day, setDay] = useState(dayOf);
  useEffect(() => {
    const check = () => setDay(dayOf());
    const timer = setInterval(check, 60_000);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [dayOf]);
  return day;
}
