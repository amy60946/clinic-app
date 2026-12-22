// Davranış trendi grafiklerinin geometrisi (ortak sozlesme/rapor.md §2.5): tek şekil listesi; ekranda react-native-svg
// (screens/client/report/ChartView.tsx), baskıda SVG metni (trendHtml.ts) çizer. Renk yalnız kayıt türünde; her zaman
// şekil ve adla birlikte. Saf işlevler.
import type { BehaviorCard, LogKind, RoutineLine, WeekCol, DailySeries } from './trendCore.ts';
import { half, roundHalfUp, shortDate } from './trendText.ts';
import { dayLabel, dayTicks, dailyAlt } from './daily.ts';

// Çizginin yanındaki 10,5 pt yazıya sığan harf sayısı (ortalama harf ~5,4 px, 6 px pay); yazı grafiğin sağ boşluğuna da uzanabilir
const fitChars = (px: number) => Math.max(8, Math.floor((px - 6) / 5.4));

export type Shape =
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number; stroke: string; w: number; dash?: string }
  | { t: 'path'; d: string; stroke: string; w: number; fill?: string; dash?: string }
  | { t: 'rect'; x: number; y: number; w: number; h: number; fill: string }
  | { t: 'circle'; cx: number; cy: number; r: number; fill: string; stroke?: string; sw?: number }
  | { t: 'poly'; points: string; fill: string; stroke?: string; sw?: number }
  | { t: 'text'; x: number; y: number; s: string; size: number; fill: string; anchor?: 'start' | 'middle' | 'end'; weight?: '400' | '700' };
export type Chart = { w: number; h: number; shapes: Shape[]; alt: string };

export const KIND: Record<LogKind, { color: string; soft: string; mark: string; name: string }> = {
  frequency: { color: '#0072B2', soft: '#D6E8F4', mark: '●', name: 'Sıklık' },
  abc: { color: '#B86E00', soft: '#F3D9AE', mark: '◆', name: 'ABC' },
  duration: { color: '#A8508A', soft: '#F1DCE9', mark: '■', name: 'Süre' },
};
export const INK = '#16113A';
export const NEUTRAL = '#4A4670';
const GRID = '#E1E0EB';
const BAND = '#ECEBF2';
const MED = '#9A98AE';
export const HEAT = ['#F1F1F6', '#E1E0EB', '#C9C7DA', '#A9A6C2'];
export const TAG_BG = { good: '#E6F4EA', bad: '#F6EBD9', same: '#EEEDF3' };
export const TAG_FG = { good: '#2F7D4A', bad: '#7A5600', same: '#4A4670' };

const PAD_L = 34, PAD_R = 46, PAD_T = 26;
// Haftalık grafiklerin x ekseni (rapor.md §14): üstte hafta numarası (metin "8. hafta" der), altta o haftanın pazartesi tarihi.
// Çocuğu tanımayan okur dönemi takvimde bulur. Sığmayan numara ve tarihler seyrelir; ilk ve son hafta hep yazılır.
function weekAxis(s: Shape[], weeks: WeekCol[], x: (k: number) => number, y: number) {
  const n = weeks.length, step = n > 1 ? x(1) - x(0) : 999;
  const every = (px: number) => Math.max(1, Math.ceil(px / step));
  const eN = every(18), eD = every(46);
  s.push({ t: 'text', x: 0, y, s: 'Hafta', size: 10, fill: NEUTRAL, anchor: 'start' });
  for (let k = 0; k < n; k++) {
    const last = k === n - 1;
    if (last || (k % eN === 0 && n - 1 - k >= eN)) s.push({ t: 'text', x: x(k), y, s: String(k + 1), size: 11, fill: NEUTRAL, anchor: 'middle' });
    if (last || (k % eD === 0 && n - 1 - k >= eD)) s.push({ t: 'text', x: x(k), y: y + 14, s: shortDate(weeks[k].start), size: 10, fill: NEUTRAL, anchor: 'middle' });
  }
}
export const PRINT_W = 640;   // baskıdaki genişlik; ekranda ölçülen genişlikle çizilir
const niceMax = (m: number) => { if (m <= 4) return 4; const p = 10 ** Math.floor(Math.log10(m)); const n = m / p; return ([1, 2, 3, 4, 6, 8].find((v) => n <= v) ?? 10) * p; };
const yTicks = (max: number) => [0, max / 2, max];

function marker(kind: LogKind, x: number, y: number, hollow: boolean): Shape {
  const c = KIND[kind].color;
  const fill = hollow ? '#FFFFFF' : c;
  if (kind === 'abc') return { t: 'poly', points: `${x},${y - 5} ${x + 5},${y} ${x},${y + 5} ${x - 5},${y}`, fill, stroke: c, sw: 1.6 };
  // içi boş kare kenar çizgisiyle (dolgusu beyaz dikdörtgen zeminde görünmüyordu: eksik kayıt haftası, günlükte bugün)
  if (kind === 'duration') return hollow ? { t: 'poly', points: `${x - 4},${y - 4} ${x + 4},${y - 4} ${x + 4},${y + 4} ${x - 4},${y + 4}`, fill, stroke: c, sw: 1.6 } : { t: 'rect', x: x - 4, y: y - 4, w: 8, h: 8, fill: c };
  return { t: 'circle', cx: x, cy: y, r: 4.2, fill, stroke: c, sw: 1.6 };
}

// Hedef davranışın haftalık çizgisi: ızgara (3), başlangıç aralığı bandı (yalnız uzman), dönem ortancaları, seans ▲,
// eksik kayıt haftası içi boş, son değer etiketli
export function behaviorChart(c: BehaviorCard, weeks: WeekCol[], view: 'u' | 'a', W = PRINT_W): Chart {
  const H = 206, base = H - 46, PAD_T = 42;   // üstte eksen başlığı, altında evre adları
  const n = weeks.length;
  const vals = c.values.map((v) => (v === null ? null : v));
  const goal = view === 'u' && c.target ? c.target.value : null;   // sayısal hedef (rapor.md §15): aileye çizilmez
  const top = niceMax(Math.max(1, ...vals.filter((v): v is number => v !== null), ...(c.band && view === 'u' ? [c.band[1]] : []), ...(goal !== null ? [goal] : [])) * 1.1);
  const x = (k: number) => PAD_L + (n <= 1 ? 0 : (k * (W - PAD_L - PAD_R)) / (n - 1));
  const y = (v: number) => PAD_T + (base - PAD_T) * (1 - v / top);
  const s: Shape[] = [];
  for (const t of yTicks(top)) {
    s.push({ t: 'line', x1: PAD_L, y1: y(t), x2: W - PAD_R + 8, y2: y(t), stroke: GRID, w: 1 });
    s.push({ t: 'text', x: PAD_L - 6, y: y(t) + 4, s: half(t), size: 11, fill: NEUTRAL, anchor: 'end' });
  }
  s.push({ t: 'text', x: 0, y: 10, s: c.main === 'duration' ? 'Olay başına süre, haftalık ortanca (dakika)' : 'Haftalık olay sayısı', size: 10.5, fill: NEUTRAL, anchor: 'start' });
  if (c.band && view === 'u') s.push({ t: 'rect', x: PAD_L, y: y(c.band[1]), w: W - PAD_L - PAD_R, h: Math.max(1.5, y(c.band[0]) - y(c.band[1])), fill: BAND });
  if (goal !== null) {
    const gy = y(goal);
    s.push({ t: 'line', x1: PAD_L, y1: gy, x2: W - PAD_R + 8, y2: gy, stroke: INK, w: 1.2, dash: '2 3' });
    s.push({ t: 'text', x: x(0), y: gy - 4 < PAD_T + 8 ? gy + 12 : gy - 4, s: `Hedef ${String(goal).replace('.', ',')}`, size: 10.5, fill: INK, anchor: 'start', weight: '700' });
  }
  if (c.periods.length) {
    // Aşama 2: müdahale işaretleriyle bölünen dönemlerin ortancaları
    for (const p of c.periods) s.push({ t: 'line', x1: x(p.from), y1: y(p.m), x2: x(p.to), y2: y(p.m), stroke: MED, w: 2, dash: '6 4' });
  } else if (c.medians && c.split !== null) {
    s.push({ t: 'line', x1: x(0), y1: y(c.medians[0]), x2: x(c.split), y2: y(c.medians[0]), stroke: MED, w: 2, dash: '6 4' });
    s.push({ t: 'line', x1: x(c.split + 1), y1: y(c.medians[1]), x2: x(n - 1), y2: y(c.medians[1]), stroke: MED, w: 2, dash: '6 4' });
  }
  // Müdahale başlangıcı: işaretin haftasından önce kesikli dikey çizgi, üstünde uzmanın verdiği ad (en çok 3; dar grafikte kısaltılır)
  const shown = c.phases.slice(-3);
  // Evre adı: ilk işaretten önceki bölüm (tek-denekli grafik kuralı: her evre adlandırılır)
  if (shown.length && shown.length === c.phases.length) {
    const px = shown[0].index > 0 ? (x(shown[0].index - 1) + x(shown[0].index)) / 2 : x(0);
    // sağa sığmayan müdahale adı çizginin soluna yazılır: onun kapladığı yer düşülür
    const taken = px > W * 0.6 ? Math.min(shown[0].label.length * 5.9 + 10, px) : 0;
    const room = px - taken - x(0);
    const name = room > 96 ? 'Müdahale öncesi' : room > 36 ? 'Önce' : '';
    if (name) s.push({ t: 'text', x: x(0), y: 25, s: name, size: 10.5, fill: NEUTRAL, anchor: 'start' });
  }
  shown.forEach((p, i) => {
    const px = p.index > 0 ? (x(p.index - 1) + x(p.index)) / 2 : x(0);
    // ad, çizginin yazıldığı yanında kalan yere göre kısalır (10,5 pt yazıda harf başına ~5,9 px); sabit harf sayısıyla değil
    const right = px > W * 0.6;
    const max = fitChars(right ? px - 4 : W - px - 4);
    const label = p.label.length > max ? `${p.label.slice(0, max - 1)}…` : p.label;
    s.push({ t: 'line', x1: px, y1: 17 + (i % 2) * 13, x2: px, y2: base, stroke: INK, w: 1.2, dash: '4 3' });
    s.push({ t: 'text', x: px + (right ? -4 : 4), y: 25 + (i % 2) * 13, s: label, size: 10.5, fill: INK, anchor: right ? 'end' : 'start' });
  });
  const color = KIND[c.main].color;
  // Veri çizgisi evre çizgisini geçmez (Kubina ve ark. 2021): evreler ayrı ayrı okunur
  const starts = new Set(c.phases.map((p) => p.index));
  let d = '';
  vals.forEach((v, k) => { if (v === null) return; d += `${d && vals[k - 1] !== null && !starts.has(k) ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)} `; });
  if (d) s.push({ t: 'path', d: d.trim(), stroke: color, w: 2.2 });
  vals.forEach((v, k) => { if (v !== null) s.push(marker(c.main, x(k), y(v), c.hollow[k])); });
  c.sessions.forEach((on, k) => { if (on) s.push({ t: 'poly', points: `${x(k)},${base + 5} ${x(k) + 5},${base + 13} ${x(k) - 5},${base + 13}`, fill: INK }); });
  s.push({ t: 'line', x1: PAD_L, y1: base, x2: W - PAD_R + 8, y2: base, stroke: NEUTRAL, w: 1 });
  weekAxis(s, weeks, x, H - 18);
  const lastK = vals.map((v, k) => (v === null ? -1 : k)).filter((k) => k >= 0).pop();
  if (lastK !== undefined) s.push({ t: 'text', x: x(lastK) + 8, y: y(vals[lastK] as number) + 4, s: half(vals[lastK] as number), size: 12, fill: INK, anchor: 'start', weight: '700' });
  const unit = c.main === 'duration' ? 'dakika (olay başına ortanca)' : 'olay';
  const marks = shown.length ? ` Müdahale: ${shown.map((p) => `${p.index + 1}. hafta "${p.label}"`).join('; ')}.` : '';
  const alt = `${c.title}, haftalık ${unit}: ${vals.map((v, k) => `${k + 1}. hafta ${v === null ? 'kayıt yok' : half(v)}${c.hollow[k] && v !== null ? ' (eksik kayıt)' : ''}`).join('; ')}.${marks}`;
  return { w: W, h: H, shapes: s, alt };
}

/* ---------- Kısa dönem görünümü: günlük (§2.5, 14 Aralık 2026) ----------
   Aralık en çok 14 gün. Haftalık ögeler (dönem ortancası, eksik kayıt haftası, başlangıç aralığı bandı) çizilmez; müdahale
   başlangıcı yalnız aralığın içindeyse; seans ▲ o günün altında; bugün içi boş nokta (gün bitmedi). Yeni cümle ya da yön rengi yok. */

// x ekseni: ilk gün, pazartesiler, bugün; ortadaki yazılar komşusuna 58 px'ten yakınsa yazılmaz
function dayAxis(s: Shape[], days: string[], x: (k: number) => number, y: number) {
  const ticks = dayTicks(days);
  const last = ticks[ticks.length - 1];
  const kept: number[] = [];
  for (const k of ticks) {
    if (k !== 0 && k !== last && (x(k) - x(kept[kept.length - 1] ?? 0) < 58 || x(last) - x(k) < 58)) continue;
    kept.push(k);
  }
  kept.forEach((k) => s.push({ t: 'text', x: x(k), y, s: dayLabel(days[k]), size: 11, fill: NEUTRAL, anchor: k === 0 ? 'start' : k === last ? 'end' : 'middle' }));
}

export function dailyBehaviorChart(c: Pick<BehaviorCard, 'title' | 'main'>, dly: DailySeries, today: string, W = PRINT_W): Chart {
  const H = 178, base = H - 34;
  const { days, values: vals } = dly;
  const n = days.length;
  let top = niceMax(Math.max(1, ...vals.filter((v): v is number => v !== null)) * 1.1);
  if (c.main !== 'duration' && top % 2) top += 1;   // olay sayısında ara çizgi tam sayı olsun (5 → 6: 0 · 3 · 6)
  const x = (k: number) => PAD_L + (n <= 1 ? 0 : (k * (W - PAD_L - PAD_R)) / (n - 1));
  const y = (v: number) => PAD_T + (base - PAD_T) * (1 - v / top);
  const s: Shape[] = [];
  for (const t of yTicks(top)) {
    s.push({ t: 'line', x1: PAD_L, y1: y(t), x2: W - PAD_R + 8, y2: y(t), stroke: GRID, w: 1 });
    s.push({ t: 'text', x: PAD_L - 6, y: y(t) + 4, s: half(t), size: 11, fill: NEUTRAL, anchor: 'end' });
  }
  s.push({ t: 'text', x: 2, y: 10, s: c.main === 'duration' ? 'Günlük dk' : 'Günlük olay', size: 10, fill: NEUTRAL, anchor: 'start' });
  dly.marks.slice(-3).forEach((m, i) => {
    const px = m.index > 0 ? (x(m.index - 1) + x(m.index)) / 2 : x(0);
    const right = px > W * 0.6;
    const max = fitChars(right ? px - 4 : W - px - 4);
    const label = m.label.length > max ? `${m.label.slice(0, max - 1)}…` : m.label;
    s.push({ t: 'line', x1: px, y1: 4 + (i % 2) * 13 + 14, x2: px, y2: base, stroke: INK, w: 1.2, dash: '4 3' });
    s.push({ t: 'text', x: px + (right ? -4 : 4), y: 26 + (i % 2) * 13, s: label, size: 10.5, fill: INK, anchor: right ? 'end' : 'start' });
  });
  const color = KIND[c.main].color;
  let d = '';
  const cuts = new Set(dly.marks.map((m) => m.index));   // evre çizgisini geçmez
  vals.forEach((v, k) => { if (v === null) return; d += `${d && vals[k - 1] !== null && !cuts.has(k) ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)} `; });
  if (d) s.push({ t: 'path', d: d.trim(), stroke: color, w: 2 });
  vals.forEach((v, k) => { if (v !== null) s.push(marker(c.main, x(k), y(v), days[k] === today)); });
  dly.sessions.forEach((on, k) => { if (on) s.push({ t: 'poly', points: `${x(k)},${base + 5} ${x(k) + 5},${base + 13} ${x(k) - 5},${base + 13}`, fill: INK }); });
  s.push({ t: 'line', x1: PAD_L, y1: base, x2: W - PAD_R + 8, y2: base, stroke: NEUTRAL, w: 1 });
  dayAxis(s, days, x, H - 4);
  // son değer: bugünse gün bitmedi, kalın değil soluk yazılır
  const lastK = vals.map((v, k) => (v === null ? -1 : k)).filter((k) => k >= 0).pop();
  if (lastK !== undefined) {
    const now = days[lastK] === today;
    s.push({ t: 'text', x: x(lastK) + 8, y: y(vals[lastK] as number) + 4, s: half(vals[lastK] as number), size: 12, fill: now ? NEUTRAL : INK, anchor: 'start', weight: now ? '400' : '700' });
  }
  const marks = dly.marks.length ? ` Müdahale: ${dly.marks.map((m) => `${dayLabel(days[m.index])} "${m.label}"`).join('; ')}.` : '';
  const sess = dly.sessions.some(Boolean) ? ` Yapılan seans: ${days.filter((_, k) => dly.sessions[k]).map(dayLabel).join(', ')}.` : '';
  return { w: W, h: H, shapes: s, alt: `${dailyAlt(c.title, c.main === 'duration' ? 'dk' : 'olay', days, vals, today)}${marks}${sess}` };
}

// Rutin başına günlük onay oranı (%0–100): rutinler çizgi deseniyle ayrılır; noktalar küçük, bugün içi boş
// "{adım} eklendi" kesikli dikey çizgi; grafiğin sağ yarısında yazı çizginin soluna. Tek adımda adı yazılır, yanında kalan yere
// sığdığı kadar; sığmıyorsa ya da birden çok adımda sayı ("2 adım eklendi"); adlar Ayrıntı'daki tabloda
function addMarks(s: Shape[], marks: [number, string[]][], W: number, base: number, titleW = 0) {
  marks.forEach(([mx, steps], k) => {
    const right = mx > W * 0.6;
    // sol üstte eksen başlığı varsa (günlük) ilk satırdaki yazı onun üstüne binmesin
    const i = !right && k % 2 === 0 && mx + 4 < titleW ? 1 : k;
    const max = fitChars(right ? mx - 4 : W - mx - 4) - ' eklendi'.length;
    const label = steps.length > 1 || max < 8 ? `${steps.length} adım eklendi` : `${steps[0].length > max ? `${steps[0].slice(0, max - 1)}…` : steps[0]} eklendi`;
    s.push({ t: 'line', x1: mx, y1: 4 + (i % 2) * 13, x2: mx, y2: base, stroke: MED, w: 1.2, dash: '4 4' });
    s.push({ t: 'text', x: mx + (right ? -4 : 4), y: 12 + (i % 2) * 13, s: label, size: 10.5, fill: NEUTRAL, anchor: right ? 'end' : 'start' });
  });
}

export function dailyRoutineChart(lines: (Pick<RoutineLine, 'title' | 'style' | 'daily'> & { addDays?: RoutineLine['addDays'] })[], days: string[], today: string, W = PRINT_W): Chart {
  const H = 196, base = H - 30;
  const TOP = PAD_T + 14;
  const n = days.length;
  const x = (k: number) => PAD_L + (n <= 1 ? 0 : (k * (W - PAD_L - PAD_R)) / (n - 1));
  const y = (v: number) => TOP + (base - TOP) * (1 - v / 100);
  const s: Shape[] = [];
  for (const t of [0, 50, 100]) {
    s.push({ t: 'line', x1: PAD_L, y1: y(t), x2: W - PAD_R + 8, y2: y(t), stroke: GRID, w: 1 });
    s.push({ t: 'text', x: PAD_L - 6, y: y(t) + 4, s: `%${t}`, size: 10, fill: NEUTRAL, anchor: 'end' });
  }
  s.push({ t: 'text', x: 2, y: 12, s: 'Günlük onay %', size: 10, fill: NEUTRAL, anchor: 'start' });
  // aynı gün eklenen adımlar tek işaret; yalnız aralığın içindekiler (haftalıktaki gibi)
  const adds = new Map<number, string[]>();
  for (const l of lines) for (const a of l.addDays ?? []) { const k = days.indexOf(a.day); if (k > 0) adds.set(k, [...(adds.get(k) ?? []), a.step]); }
  addMarks(s, [...adds.entries()].sort((a, b) => a[0] - b[0]).map(([k, steps]) => [x(k), steps]), W, base, 84);
  const ends: { x: number; y: number; s: string; now: boolean }[] = [];
  for (const l of lines) {
    const v = l.daily ?? [];
    let d = '';
    v.forEach((r, k) => { if (r === null) return; d += `${d && v[k - 1] !== null ? 'L' : 'M'}${x(k).toFixed(1)} ${y(r).toFixed(1)} `; });
    if (d) s.push({ t: 'path', d: d.trim(), stroke: NEUTRAL, w: 2, dash: DASH[l.style] });
    v.forEach((r, k) => { if (r !== null) s.push({ t: 'circle', cx: x(k), cy: y(r), r: 3, fill: days[k] === today ? '#FFFFFF' : NEUTRAL, stroke: NEUTRAL, sw: 1.4 }); });
    const last = v.map((r, k) => (r === null ? -1 : k)).filter((k) => k >= 0).pop();
    if (last !== undefined) ends.push({ x: x(last) + 8, y: y(v[last] as number) + 4, s: `%${roundHalfUp(v[last] as number)}`, now: days[last] === today });
  }
  ends.sort((a, b) => a.y - b.y).forEach((e, i, xs) => { if (i && e.y - xs[i - 1].y < 13) e.y = xs[i - 1].y + 13; });
  for (const e of ends) s.push({ t: 'text', x: e.x, y: e.y, s: e.s, size: 11.5, fill: e.now ? NEUTRAL : INK, anchor: 'start', weight: e.now ? '400' : '700' });
  s.push({ t: 'line', x1: PAD_L, y1: base, x2: W - PAD_R + 8, y2: base, stroke: NEUTRAL, w: 1 });
  dayAxis(s, days, x, H - 4);
  const alt = lines.map((l) => dailyAlt(l.title, '%', days, l.daily ?? days.map(() => null), today)).join(' ');
  return { w: W, h: H, shapes: s, alt: `Rutin başına günlük onay oranı. ${alt}` };
}

const DASH: Record<RoutineLine['style'], string | undefined> = { solid: undefined, dash: '7 5', dot: '2 4', dashdot: '9 4 2 4' };
// Rutin başına haftalık onay oranı (%0–100): rutinler çizgi deseniyle ayrılır, renkle değil; "{adım} eklendi" kesikli dikey çizgi
export function routineChart(lines: RoutineLine[], weeks: WeekCol[], W = PRINT_W): Chart {
  const H = 212, base = H - 34;
  const TOP = PAD_T + 14;   // "adım eklendi" yazıları %100 çizgisinin üstündeki bantta
  const n = weeks.length;
  const x = (k: number) => PAD_L + (n <= 1 ? 0 : (k * (W - PAD_L - PAD_R)) / (n - 1));
  const y = (v: number) => TOP + (base - TOP) * (1 - v / 100);
  const s: Shape[] = [];
  for (const t of [0, 50, 100]) {
    s.push({ t: 'line', x1: PAD_L, y1: y(t), x2: W - PAD_R + 8, y2: y(t), stroke: GRID, w: 1 });
    s.push({ t: 'text', x: PAD_L - 6, y: y(t) + 4, s: `%${t}`, size: 10, fill: NEUTRAL, anchor: 'end' });
  }
  // aynı haftada eklenen adımlar tek işaret ("2 adım eklendi")
  const adds = new Map<number, string[]>();
  for (const l of lines) for (const a of l.adds) adds.set(a.week, [...(adds.get(a.week) ?? []), a.step]);
  addMarks(s, [...adds.entries()].map(([wk, steps]) => [x(wk), steps]), W, base, 130);
  s.push({ t: 'text', x: 0, y: 10, s: 'Haftalık onay oranı (%)', size: 10.5, fill: NEUTRAL, anchor: 'start' });
  const ends: { x: number; y: number; s: string }[] = [];
  for (const l of lines) {
    let d = '';
    l.rates.forEach((v, k) => { if (v === null) return; d += `${d && l.rates[k - 1] !== null ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)} `; });
    if (d) s.push({ t: 'path', d: d.trim(), stroke: NEUTRAL, w: 2.2, dash: DASH[l.style] });
    const last = l.rates.map((v, k) => (v === null ? -1 : k)).filter((k) => k >= 0).pop();
    if (last !== undefined) ends.push({ x: x(last) + 8, y: y(l.rates[last] as number) + 4, s: `%${roundHalfUp(l.rates[last] as number)}` });
  }
  // son değer etiketleri üst üste binmesin: aralarında en az 13 px
  ends.sort((a, b) => a.y - b.y).forEach((e, i, xs) => { if (i && e.y - xs[i - 1].y < 13) e.y = xs[i - 1].y + 13; });
  for (const e of ends) s.push({ t: 'text', x: e.x, y: e.y, s: e.s, size: 11.5, fill: INK, anchor: 'start', weight: '700' });
  s.push({ t: 'line', x1: PAD_L, y1: base, x2: W - PAD_R + 8, y2: base, stroke: NEUTRAL, w: 1 });
  weekAxis(s, weeks, x, H - 18);
  const alt = `Rutin başına haftalık onay oranı: ${lines.map((l) => `${l.title}: ${l.rates.map((v, k) => `${k + 1}. hafta ${v === null ? 'plan yok' : `%${roundHalfUp(v)}`}`).join(', ')}`).join('. ')}.`;
  return { w: W, h: H, shapes: s, alt };
}
export const routineDash = (style: RoutineLine['style']) => DASH[style];

// SVG metni (baskı ve web raporu)
const escAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function chartSvg(c: Chart): string {
  const body = c.shapes.map((x) => {
    if (x.t === 'line') return `<line x1="${x.x1}" y1="${x.y1}" x2="${x.x2}" y2="${x.y2}" stroke="${x.stroke}" stroke-width="${x.w}"${x.dash ? ` stroke-dasharray="${x.dash}"` : ''}/>`;
    if (x.t === 'path') return `<path d="${x.d}" stroke="${x.stroke}" stroke-width="${x.w}" fill="${x.fill ?? 'none'}" stroke-linejoin="round" stroke-linecap="round"${x.dash ? ` stroke-dasharray="${x.dash}"` : ''}/>`;
    if (x.t === 'rect') return `<rect x="${x.x}" y="${x.y}" width="${x.w}" height="${x.h}" fill="${x.fill}"/>`;
    if (x.t === 'circle') return `<circle cx="${x.cx}" cy="${x.cy}" r="${x.r}" fill="${x.fill}"${x.stroke ? ` stroke="${x.stroke}" stroke-width="${x.sw ?? 1}"` : ''}/>`;
    if (x.t === 'poly') return `<polygon points="${x.points}" fill="${x.fill}"${x.stroke ? ` stroke="${x.stroke}" stroke-width="${x.sw ?? 1}"` : ''}/>`;
    return `<text x="${x.x}" y="${x.y}" font-size="${x.size}" fill="${x.fill}" text-anchor="${x.anchor ?? 'start'}"${x.weight === '700' ? ' font-weight="700"' : ''}>${escAttr(x.s)}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${c.w} ${c.h}" width="100%" role="img" aria-label="${escAttr(c.alt)}" xmlns="http://www.w3.org/2000/svg" style="font-family:inherit;font-variant-numeric:tabular-nums">${body}</svg>`;
}
