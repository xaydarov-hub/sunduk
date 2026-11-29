import { Language } from '@/types';

/** 145 → "2 soat 25 daq" / "2 ч 25 мин" */
export function formatMinutes(totalMinutes: number, lang: Language): string {
  const hours = lang === 'uz' ? 'soat' : 'ч';
  const min = lang === 'uz' ? 'daq' : 'мин';
  const h = Math.floor(totalMinutes / 60);
  const m = Math.round(totalMinutes % 60);
  if (h > 0 && m > 0) return `${h} ${hours} ${m} ${min}`;
  if (h > 0) return `${h} ${hours}`;
  return `${m} ${min}`;
}
