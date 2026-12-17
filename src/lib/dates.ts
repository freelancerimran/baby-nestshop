// All reporting uses Bangladesh time (UTC+6, no DST).
const OFFSET = 6 * 3600 * 1000;

export const dhakaParts = (d: Date) => {
  const x = new Date(d.getTime() + OFFSET);
  return { y: x.getUTCFullYear(), m: x.getUTCMonth(), d: x.getUTCDate(), dow: x.getUTCDay() };
};
export const fromDhaka = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d) - OFFSET);
export const dayKey = (d: Date) => {
  const p = dhakaParts(d);
  return `${p.y}-${String(p.m + 1).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
};

export type Preset = 'today' | 'week' | 'month' | 'lastmonth' | 'quarter' | 'last7' | 'last30' | 'custom';
export const PRESETS: { value: Preset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'lastmonth', label: 'Last month' },
  { value: 'quarter', label: 'This quarter' },
  { value: 'last7', label: 'Last 7 days' },
  { value: 'last30', label: 'Last 30 days' },
  { value: 'custom', label: 'Custom range' },
];

/** Returns [from, to) in UTC instants. */
export function resolveRange(preset: string | undefined, fromStr?: string, toStr?: string) {
  const now = new Date();
  const p = dhakaParts(now);
  const today = fromDhaka(p.y, p.m, p.d);
  const day = 86400000;
  let from = today;
  let to = new Date(today.getTime() + day);
  let key = (PRESETS.find((x) => x.value === preset)?.value ?? 'month') as Preset;

  switch (key) {
    case 'today': break;
    case 'week': { const back = (p.dow + 6) % 7; from = new Date(today.getTime() - back * day); to = new Date(from.getTime() + 7 * day); break; }
    case 'month': from = fromDhaka(p.y, p.m, 1); to = fromDhaka(p.y, p.m + 1, 1); break;
    case 'lastmonth': from = fromDhaka(p.y, p.m - 1, 1); to = fromDhaka(p.y, p.m, 1); break;
    case 'quarter': { const q = Math.floor(p.m / 3) * 3; from = fromDhaka(p.y, q, 1); to = fromDhaka(p.y, q + 3, 1); break; }
    case 'last7': from = new Date(today.getTime() - 6 * day); break;
    case 'last30': from = new Date(today.getTime() - 29 * day); break;
    case 'custom': {
      const f = /^\d{4}-\d{2}-\d{2}$/.test(fromStr || '') ? fromStr! : '';
      const t = /^\d{4}-\d{2}-\d{2}$/.test(toStr || '') ? toStr! : '';
      if (f && t) {
        const [fy, fm, fd] = f.split('-').map(Number);
        const [ty, tm, td] = t.split('-').map(Number);
        from = fromDhaka(fy, fm - 1, fd);
        to = new Date(fromDhaka(ty, tm - 1, td).getTime() + day);
        if (to <= from) to = new Date(from.getTime() + day);
      } else {
        key = 'month';
        from = fromDhaka(p.y, p.m, 1); to = fromDhaka(p.y, p.m + 1, 1);
      }
      break;
    }
  }
  return { preset: key, from, to };
}

export const inputDate = (d: Date) => dayKey(d);
