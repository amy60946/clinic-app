// Davranış trendi grafiklerinin geometrisi (ortak sozlesme/rapor.md §2.5): tek şekil listesi; ekranda react-native-svg
// (screens/client/report/ChartView.tsx), baskıda SVG metni (trendHtml.ts) çizer. Renk yalnız kayıt türünde; her zaman
// şekil ve adla birlikte. Saf işlevler.
import type { BehaviorCard, LogKind, RoutineLine, WeekCol, DailySeries } from './trendCore.ts';
import { half, roundHalfUp, shortDate } from './trendText.ts';
import { dayLabel, dayTicks, dailyAlt } from './daily.ts';
import { NO_VALUE_DK } from './behaviorStrip.ts';

// Çizginin yanındaki 10,5 pt yazıya sığan harf sayısı (ortalama harf ~5,4 px, 6 px pay); yazı grafiğin sağ boşluğuna da uzanabilir
const fitChars = (px: number) => Math.max(8, Math.floor((px - 6) / 5.4));

export type Shape =
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number; stroke: string; w: number; dash?: string }
  | { t: 'path'; d: string; stroke: string; w: number; fill?: string; dash?: string }
  | { t: 'rect'; x: number; y: number; w: number; h: number; fill: string }
  | { t: 'circle'; cx: number; cy: number; r: number; fill: string; stroke?: string; sw?: number }
  | { t: 'poly'; points: string; fill: string; stroke?: string; sw?: number }
  | { t: 'text'; x: number; y: number; s: string; size: number; fill: string; anchor?: 'start' | 'middle' | 'end'; weight?: '400' | '700'; halo?: boolean };   // halo: yazının arkasında kart rengi kontur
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
export const BAR = '#6E6E73';           // haftalık sütun (HD1 ile aynı nötr gri; rapor.md §16.2)
// Rutin renkleri (§16.1): yalnız bölüm 2'de, ad ve kalınlıkla birlikte; iyi / kötü anlamı yok. Dördüncü ve sonrası INK, rutin dışı gri
export const ROUTINE_HUES = ['#4A3AB0', '#1490C8', '#B83280'];
export const ROUTINE_NONE = BAR;
export const ROUTINE_REST = '#C9C9D0';  // arkadaki öteki rutinler
export const HEAT = ['#F1F1F6', '#E1E0EB', '#C9C7DA', '#A9A6C2'];
export const TAG_BG = { good: '#E6F4EA', bad: '#F6EBD9', same: '#EEEDF3' };
export const TAG_FG = { good: '#2F7D4A', bad: '#7A5600', same: '#4A4670' };

const PAD_L = 34, PAD_R = 46, PAD_T = 26;
// Haftalık grafiklerin x ekseni (rapor.md §14): üstte hafta numarası (metin "8. hafta" der), altta o haftanın pazartesi tarihi.
// Çocuğu tanımayan okur dönemi takvimde bulur. Sığmayan numara ve tarihler seyrelir; ilk ve son hafta hep yazılır.
function weekAxis(s: Shape[], weeks: WeekCol[], x: (k: number) => number, y: number, right = Infinity) {   // right: son tarih bu sınıra sığmıyorsa sağa dayanır
  const n = weeks.length, step = n > 1 ? x(1) - x(0) : 999;
  const every = (px: number) => Math.max(1, Math.ceil(px / step));
  const eN = every(18), eD = every(46);
  s.push({ t: 'text', x: 0, y, s: 'Hafta', size: 10, fill: NEUTRAL, anchor: 'start' });
  for (let k = 0; k < n; k++) {
    const last = k === n - 1;
    if (last || (k % eN === 0 && n - 1 - k >= eN)) s.push({ t: 'text', x: x(k), y, s: String(k + 1), size: 11, fill: NEUTRAL, anchor: 'middle' });
    if (last || (k % eD === 0 && n - 1 - k >= eD)) s.push({ t: 'text', x: x(k), y: y + 14, s: shortDate(weeks[k].start), size: 10, fill: NEUTRAL, ...(x(k) + 17 > right ? { x: right, anchor: 'end' as const } : { anchor: 'middle' as const }) });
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

// Eksik kayıt haftasının taraması: sütunun içinde 45° çizgiler (desen dolgusu ekran ve baskıda farklı çalıştığı için elle)
function hatch(x0: number, y0: number, w: number, h: number): string {
  let d = '';
  for (let c = Math.ceil((x0 + y0) / 5) * 5; c < x0 + w + y0 + h; c += 5) {
    const a = Math.max(x0, c - y0 - h), b = Math.min(x0 + w, c - y0);
    if (b - a > 0.5) d += `M${a.toFixed(1)} ${(c - a).toFixed(1)}L${b.toFixed(1)} ${(c - b).toFixed(1)} `;
  }
  return d.trim();
}

// Hedef davranışın haftalık grafiği. Uzman (u): her hafta bir sütun (rapor.md §16.2); aile (a): çizgi (değişmedi).
// Ortak ögeler: ızgara (3), dönem ortancaları, müdahale başlangıcı, seans ▲, eksik kayıt haftası; yalnız uzmanda
// başlangıç aralığı bandı ve sayısal hedef çizgisi
export function behaviorChart(c: BehaviorCard, weeks: WeekCol[], view: 'u' | 'a', W = PRINT_W): Chart {
  const H = 206, base = H - 46, PAD_T = 42;   // üstte eksen başlığı, altında evre adları
  const n = weeks.length;
  const vals = c.values.map((v) => (v === null ? null : v));
  const goal = view === 'u' && c.target ? c.target.value : null;   // sayısal hedef (rapor.md §15): aileye çizilmez
  const top = niceMax(Math.max(1, ...vals.filter((v): v is number => v !== null), ...(c.band && view === 'u' ? [c.band[1]] : []), ...(goal !== null ? [goal] : [])) * 1.1);
  const bars = view === 'u';
  const goalText = goal !== null ? `Hedef ${String(goal).replace('.', ',')}` : '';
  // sütunda sağ boşluk yalnız "Hedef" yazısı için; çizgide son değerin etiketi için
  const right0 = bars ? W - (goalText ? goalText.length * 5.9 + 10 : 8) : W - PAD_R + 8;
  const slot = (right0 - PAD_L) / n;
  const x = (k: number) => (bars ? PAD_L + (k + 0.5) * slot : PAD_L + (n <= 1 ? 0 : (k * (W - PAD_L - PAD_R)) / (n - 1)));
  const edge = bars ? slot / 2 - 2 : 0;   // yatay çizgiler sütunun kenarından kenarına
  const y = (v: number) => PAD_T + (base - PAD_T) * (1 - v / top);
  const s: Shape[] = [];
  for (const t of yTicks(top)) {
    s.push({ t: 'line', x1: PAD_L, y1: y(t), x2: right0, y2: y(t), stroke: GRID, w: 1 });
    s.push({ t: 'text', x: PAD_L - 6, y: y(t) + 4, s: half(t), size: 11, fill: NEUTRAL, anchor: 'end' });
  }
  s.push({ t: 'text', x: 0, y: 10, s: c.main === 'duration' ? (view === 'u' ? 'Olay başına süre, haftalık ortanca (dakika)' : 'Bir olayın tipik süresi (dakika)') : 'Haftalık olay sayısı', size: 10.5, fill: NEUTRAL, anchor: 'start' });
  if (c.band && view === 'u') s.push({ t: 'rect', x: PAD_L, y: y(c.band[1]), w: right0 - PAD_L, h: Math.max(1.5, y(c.band[0]) - y(c.band[1])), fill: BAND });
  const meds = c.periods.length ? c.periods
    : c.medians && c.split !== null ? [{ from: 0, to: c.split, m: c.medians[0] }, { from: c.split + 1, to: n - 1, m: c.medians[1] }] : [];
  if (bars) {
    const bw = Math.min(26, slot * 0.68);
    vals.forEach((v, k) => {
      const l = x(k) - bw / 2;
      if (v === null) s.push({ t: 'path', d: `M${(x(k) - bw / 4).toFixed(1)} ${base - 4}h${(bw / 2).toFixed(1)}`, stroke: BAR, w: 2 });
      else if (v <= 0) s.push({ t: 'circle', cx: x(k), cy: base - 4, r: 3.2, ...(c.hollow[k] ? { fill: '#FFFFFF', stroke: BAR, sw: 1.6 } : { fill: BAR }) });
      else {
        const h = Math.max(3, base - y(v)), r = Math.min(3, bw / 2);
        s.push({ t: 'path', d: `M${l.toFixed(1)} ${base}V${(base - h + r).toFixed(1)}q0 ${-r} ${r} ${-r}h${(bw - 2 * r).toFixed(1)}q${r} 0 ${r} ${r}V${base}Z`, stroke: BAR, w: 1, fill: c.hollow[k] ? '#FFFFFF' : BAR });
        if (c.hollow[k]) s.push({ t: 'path', d: hatch(l + 1, base - h + 1.5, bw - 2, h - 1.5), stroke: BAR, w: 1.3 });
      }
    });
  }
  // Dönem ortancaları: sütunların üstünde okunsun diye altında kart renginde kontur
  for (const p of meds) {
    const l = { t: 'line' as const, x1: x(p.from) - edge, y1: y(p.m), x2: x(p.to) + edge, y2: y(p.m) };
    if (bars) s.push({ ...l, stroke: '#FFFFFF', w: 4 });
    s.push({ ...l, stroke: bars ? INK : MED, w: 2, dash: '6 4' });
  }
  if (goal !== null) {
    const gy = y(goal);
    s.push({ t: 'line', x1: PAD_L, y1: gy, x2: right0, y2: gy, stroke: '#FFFFFF', w: 3 });
    s.push({ t: 'line', x1: PAD_L, y1: gy, x2: right0, y2: gy, stroke: INK, w: 1.4, dash: '2 3' });
    s.push({ t: 'text', x: right0 + 4, y: gy + 4, s: goalText, size: 10.5, fill: INK, anchor: 'start', weight: '700' });
  }
  // Müdahale başlangıcı: işaretin haftasından önce kesikli dikey çizgi, üstünde uzmanın verdiği ad (en çok 3; dar grafikte kısaltılır)
  const shown = c.phases.slice(-3), x0 = bars ? PAD_L : x(0);
  // Evre adı: ilk işaretten önceki bölüm (tek-denekli grafik kuralı: her evre adlandırılır)
  if (shown.length && shown.length === c.phases.length) {
    const px = shown[0].index > 0 ? (x(shown[0].index - 1) + x(shown[0].index)) / 2 : x0;
    // sağa sığmayan müdahale adı çizginin soluna yazılır: onun kapladığı yer düşülür
    const taken = px > W * 0.6 ? Math.min(shown[0].label.length * 5.9 + 10, px) : 0;
    const room = px - taken - x0;
    const name = room > 96 ? 'Müdahale öncesi' : room > 36 ? 'Önce' : '';
    if (name) s.push({ t: 'text', x: x0, y: 25, s: name, size: 10.5, fill: NEUTRAL, anchor: 'start' });
  }
  shown.forEach((p, i) => {
    const px = p.index > 0 ? (x(p.index - 1) + x(p.index)) / 2 : x0;
    // ad, çizginin yazıldığı yanında kalan yere göre kısalır (10,5 pt yazıda harf başına ~5,9 px); sabit harf sayısıyla değil
    const right = px > W * 0.6;
    const max = fitChars(right ? px - 4 : W - px - 4);
    const label = p.label.length > max ? `${p.label.slice(0, max - 1)}…` : p.label;
    s.push({ t: 'line', x1: px, y1: 17 + (i % 2) * 13, x2: px, y2: base, stroke: INK, w: 1.2, dash: '4 3' });
    s.push({ t: 'text', x: px + (right ? -4 : 4), y: 25 + (i % 2) * 13, s: label, size: 10.5, fill: INK, anchor: right ? 'end' : 'start' });
  });
  if (!bars) {
    const color = KIND[c.main].color;
    // Veri çizgisi evre çizgisini geçmez (Kubina ve ark. 2021): evreler ayrı ayrı okunur
    const starts = new Set(c.phases.map((p) => p.index));
    let d = '';
    vals.forEach((v, k) => { if (v === null) return; d += `${d && vals[k - 1] !== null && !starts.has(k) ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)} `; });
    if (d) s.push({ t: 'path', d: d.trim(), stroke: color, w: 2.2 });
    vals.forEach((v, k) => { if (v !== null) s.push(marker(c.main, x(k), y(v), c.hollow[k])); });
  }
  c.sessions.forEach((on, k) => { if (on) s.push({ t: 'poly', points: `${x(k)},${base + 5} ${x(k) + 5},${base + 13} ${x(k) - 5},${base + 13}`, fill: INK }); });
  s.push({ t: 'line', x1: PAD_L, y1: base, x2: right0, y2: base, stroke: NEUTRAL, w: 1 });
  weekAxis(s, weeks, x, H - 18, bars ? W : undefined);
  const lastK = vals.map((v, k) => (v === null ? -1 : k)).filter((k) => k >= 0).pop();
  if (bars) {
    // Değer sütunun üstünde; sığmıyorsa yalnız en yüksek ve son değer. Ortanca ya da hedef çizgisi yazının içinden geçiyorsa yazı çizginin üstüne çıkar
    const label = vals.map((v) => (v === null || v <= 0 ? '' : half(v)));
    const all = slot >= Math.max(...label.map((l) => l.length)) * 6.6 + 2;
    const maxK = vals.reduce((m: number, v, k) => (v !== null && v > (vals[m] ?? 0) ? k : m), 0);
    const put = (k: number, floor = Infinity) => {   // floor: yazı bu çizginin üstünde kalır
      let ty = Math.min(floor, y(vals[k] as number) - 4);
      const cross = [...meds.filter((p) => k >= p.from && k <= p.to).map((p) => y(p.m)), ...(goal !== null ? [y(goal)] : [])].sort((a, z) => z - a);
      for (const cy of cross) if (cy > ty - 12 && cy < ty + 5) ty = cy - 5;
      s.push({ t: 'text', x: x(k), y: ty, s: label[k], size: 11, fill: INK, anchor: 'middle', weight: '700', halo: true });
      return ty;
    };
    if (all) label.forEach((l, k) => { if (l) put(k); });
    else {
      const lastY = lastK !== undefined && label[lastK] ? put(lastK) : null;
      // en yüksek ve son hafta yan yanaysa en yükseğin yazısı, son yazının bittiği yerden bir satır yukarı çıkar
      if (maxK !== lastK && label[maxK]) put(maxK, lastY !== null && (lastK as number) - maxK < 24 / slot ? lastY - 12 : Infinity);
    }
  } else if (lastK !== undefined) s.push({ t: 'text', x: x(lastK) + 8, y: y(vals[lastK] as number) + 4, s: half(vals[lastK] as number), size: 12, fill: INK, anchor: 'start', weight: '700' });
  const unit = c.main === 'duration' ? (view === 'u' ? 'dakika (olay başına ortanca)' : 'bir olayın tipik süresi, dakika') : 'olay';
  const marks = shown.length ? ` Müdahale: ${shown.map((p) => `${p.index + 1}. hafta "${p.label}"`).join('; ')}.` : '';
  const alt = `${c.title}, haftalık ${unit}: ${vals.map((v, k) => `${k + 1}. hafta ${v === null ? (c.main === 'duration' ? NO_VALUE_DK : 'kayıt yok') : half(v)}${c.hollow[k] && v !== null ? ' (eksik kayıt)' : ''}`).join('; ')}.${marks}`;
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

// Tek rutinin grafiğinde (§16.1) "eklendi" yazıları iki satıra yerleşir ve birbirine binmez; yer yoksa kısalır, yine yoksa yalnız çizgi kalır
function addFocusMarks(s: Shape[], marks: [number, string[]][], W: number, base: number, titleW: number) {
  const lines: Extract<Shape, { t: 'line' }>[] = [], boxes: [number, number][] = [];
  const end = [titleW, 0];   // satır başına son yazının bittiği yer
  for (const [mx, steps] of [...marks].sort((a, b) => a[0] - b[0])) {
    const right = mx > W * 0.6;
    const room = end.map((e) => (right ? mx - 4 - e : mx + 4 >= e ? W - mx - 4 : 0));
    const i = room[0] >= room[1] ? 0 : 1, max = fitChars(room[i]) - ' eklendi'.length;
    const many = `${steps.length} adım eklendi`;
    const label = steps.length === 1 && max >= 8 ? `${steps[0].length > max ? `${steps[0].slice(0, max - 1)}…` : steps[0]} eklendi` : many.length <= max + ' eklendi'.length ? many : '';
    lines.push({ t: 'line', x1: mx, y1: label ? 4 + i * 13 : 28, x2: mx, y2: base, stroke: MED, w: 1.2, dash: '4 4' });
    if (!label) continue;
    s.push({ t: 'text', x: mx + (right ? -4 : 4), y: 12 + i * 13, s: label, size: 10.5, fill: NEUTRAL, anchor: right ? 'end' : 'start' });
    const w = label.length * 5.8;
    boxes.push(right ? [mx - 4 - w, mx - 4] : [mx + 4, mx + 4 + w]);
    end[i] = right ? mx + 4 : mx + 8 + w;
  }
  // başka bir yazının içinden geçen çizgi yazıların altından başlar
  for (const l of lines) s.push(boxes.some(([a, b]) => l.x1 > a && l.x1 < b) ? { ...l, y1: 28 } : l);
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
const ratePath = (rates: (number | null)[], x: (k: number) => number, y: (v: number) => number) => {
  let d = '';
  rates.forEach((v, k) => { if (v !== null) d += `${d && rates[k - 1] !== null ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)} `; });
  return d.trim();
};
export type RoutineFocus = { line: RoutineLine; color: string };
// Kapalı satırdaki küçük grafik (rapor.md §16.1): rutinin çizgisi renkli ve kalın, ötekiler arkada soluk; ölçek hepsinde %0–100
export function routineSpark(lines: RoutineLine[], { line, color }: RoutineFocus, W = 96, H = 34): Chart {
  const n = line.rates.length, x = (k: number) => 3 + (n <= 1 ? 0 : (k * (W - 9)) / (n - 1)), y = (v: number) => 5 + (H - 10) * (1 - v / 100);
  const s: Shape[] = [0, 100].map((v) => ({ t: 'line', x1: 3, y1: y(v), x2: W - 3, y2: y(v), stroke: GRID, w: 1 }));
  for (const l of lines) if (l.id !== line.id) { const d = ratePath(l.rates, x, y); if (d) s.push({ t: 'path', d, stroke: ROUTINE_REST, w: 1.1 }); }
  const d = ratePath(line.rates, x, y), last = line.rates.findLastIndex((v) => v !== null);
  if (d) s.push({ t: 'path', d, stroke: color, w: 2.6 });
  if (last >= 0) s.push({ t: 'circle', cx: x(last), cy: y(line.rates[last] as number), r: 3.4, fill: color });
  return { w: W, h: H, shapes: s, alt: '' };
}
// Rutin başına haftalık onay oranı (%0–100); "{adım} eklendi" kesikli dikey çizgi. focus (uzman, §16.1): tek rutin renkli ve kalın,
// ötekiler arkada soluk gri. focus yoksa (aile) rutinler çizgi deseniyle ayrılır, renkle değil.
export function routineChart(lines: RoutineLine[], weeks: WeekCol[], W = PRINT_W, focus?: RoutineFocus, view: 'u' | 'a' = 'u'): Chart {
  const H = focus ? 190 : 212, base = H - 34;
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
  for (const l of focus ? [focus.line] : lines) for (const a of l.adds) adds.set(a.week, [...(adds.get(a.week) ?? []), a.step]);
  (focus ? addFocusMarks : addMarks)(s, [...adds.entries()].map(([wk, steps]) => [x(wk), steps]), W, base, 130);
  s.push({ t: 'text', x: 0, y: 10, s: view === 'u' ? 'Haftalık onay oranı (%)' : 'Haftalık tamamlama oranı (%)', size: 10.5, fill: NEUTRAL, anchor: 'start' });
  const ends: { x: number; y: number; s: string }[] = [];
  const drawn = focus ? [...lines.filter((l) => l.id !== focus.line.id), focus.line] : lines;
  for (const l of drawn) {
    const d = ratePath(l.rates, x, y), on = l === focus?.line;
    if (d) s.push({ t: 'path', d, stroke: !focus ? NEUTRAL : on ? focus.color : ROUTINE_REST, w: !focus ? 2.2 : on ? 3 : 1.2, dash: focus ? undefined : DASH[l.style] });
    if (focus && !on) continue;
    const last = l.rates.map((v, k) => (v === null ? -1 : k)).filter((k) => k >= 0).pop();
    if (last !== undefined) ends.push({ x: x(last) + 8, y: y(l.rates[last] as number) + 4, s: `%${roundHalfUp(l.rates[last] as number)}` });
  }
  // son değer etiketleri üst üste binmesin: aralarında en az 13 px
  ends.sort((a, b) => a.y - b.y).forEach((e, i, xs) => { if (i && e.y - xs[i - 1].y < 13) e.y = xs[i - 1].y + 13; });
  for (const e of ends) s.push({ t: 'text', x: e.x, y: e.y, s: e.s, size: 11.5, fill: INK, anchor: 'start', weight: '700' });
  if (focus) {
    // tek haftalık değer çizgi olmaz, nokta olarak görünür
    focus.line.rates.forEach((v, k) => { if (v !== null && (k === focus.line.rates.findLastIndex((r) => r !== null) || (focus.line.rates[k - 1] ?? null) === null && (focus.line.rates[k + 1] ?? null) === null)) s.push({ t: 'circle', cx: x(k), cy: y(v), r: 4, fill: focus.color }); });
  }
  s.push({ t: 'line', x1: PAD_L, y1: base, x2: W - PAD_R + 8, y2: base, stroke: NEUTRAL, w: 1 });
  weekAxis(s, weeks, x, H - 18);
  const alt = `${focus ? 'Haftalık' : 'Rutin başına haftalık'} ${view === 'u' ? 'onay' : 'tamamlama'} oranı: ${(focus ? [focus.line] : lines).map((l) => `${l.title}: ${l.rates.map((v, k) => `${k + 1}. hafta ${v === null ? 'plan yok' : `%${roundHalfUp(v)}`}`).join(', ')}`).join('. ')}.${focus && drawn.length > 1 ? ' Soluk gri çizgiler öteki rutinler.' : ''}`;
  return { w: W, h: H, shapes: s, alt };
}
export const routineDash = (style: RoutineLine['style']) => DASH[style];

// SVG metni (baskı ve web raporu)
const escAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const textSvg = (x: Extract<Shape, { t: 'text' }>, extra = '') =>
  `<text x="${x.x}" y="${x.y}" font-size="${x.size}" fill="${x.fill}" text-anchor="${x.anchor ?? 'start'}"${x.weight === '700' ? ' font-weight="700"' : ''}${extra}>${escAttr(x.s)}</text>`;
export function chartSvg(c: Chart): string {
  const body = c.shapes.map((x) => {
    if (x.t === 'line') return `<line x1="${x.x1}" y1="${x.y1}" x2="${x.x2}" y2="${x.y2}" stroke="${x.stroke}" stroke-width="${x.w}"${x.dash ? ` stroke-dasharray="${x.dash}"` : ''}/>`;
    if (x.t === 'path') return `<path d="${x.d}" stroke="${x.stroke}" stroke-width="${x.w}" fill="${x.fill ?? 'none'}" stroke-linejoin="round" stroke-linecap="round"${x.dash ? ` stroke-dasharray="${x.dash}"` : ''}/>`;
    if (x.t === 'rect') return `<rect x="${x.x}" y="${x.y}" width="${x.w}" height="${x.h}" fill="${x.fill}"/>`;
    if (x.t === 'circle') return `<circle cx="${x.cx}" cy="${x.cy}" r="${x.r}" fill="${x.fill}"${x.stroke ? ` stroke="${x.stroke}" stroke-width="${x.sw ?? 1}"` : ''}/>`;
    if (x.t === 'poly') return `<polygon points="${x.points}" fill="${x.fill}"${x.stroke ? ` stroke="${x.stroke}" stroke-width="${x.sw ?? 1}"` : ''}/>`;
    if (x.halo) return textSvg({ ...x, fill: '#FFFFFF' }, ' stroke="#FFFFFF" stroke-width="3" stroke-linejoin="round"') + textSvg(x);
    return textSvg(x);
  }).join('');
  return `<svg viewBox="0 0 ${c.w} ${c.h}" width="100%" role="img" aria-label="${escAttr(c.alt)}" xmlns="http://www.w3.org/2000/svg" style="font-family:inherit;font-variant-numeric:tabular-nums">${body}</svg>`;
}
