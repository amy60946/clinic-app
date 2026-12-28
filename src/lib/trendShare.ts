// Rapor 1 · Davranış trendinin aileye giden yanı (ortak sozlesme/rapor.md §3.7, §6): içerik biçimi v1 (grafiksiz, §6.2),
// "Aile için yorum · taslak" kutusunun Aşama 1 taslağı (kural tabanlı, sağlayıcı yok) ve aile yorumunun sayı ve dil
// denetimi. Saf işlevler; sınırlar ve kırpma report.ts'ten (fitContent, sunucunun report_content_check'i).
import { familyShort, stepWhole, type TrendReport } from './trendCore.ts';
import { fitContent, clip, CONTENT_LIMITS, type ReportContent, type ReportSection, type SeriesSection } from './report.ts';
import { KIND, behaviorChart } from './trendCharts.ts';
import { half, roundHalfUp, nameCase } from './trendText.ts';

const FAMILY_NOTE_MAX = 2000;
const pctT = (x: number | null) => (x === null ? '—' : `%${roundHalfUp(x)}`);

// clinic_report_share p_title (§6.2): "Davranış trendi · {dönem}"
export const trendShareTitle = (t: TrendReport) => `${t.title} · ${t.period}`;

/* ---------- İçerik biçimi v1 (§6.2) ---------- */

// v2 (§6.3, bayrak report_content_v2): tablolar yerine grafik bölümleri (series, dumbbell, bars); başlangıç aralığı bandı,
// ısı haritası, veri kiti ve sonuç çözümlemesi aileye gitmez.
export function trendContent(t: TrendReport, o: { child: string; familyNote?: string; aiComment?: string | null; v2?: boolean }): ReportContent {
  const S: ReportSection[] = [];
  const v2 = !!o.v2;
  if (t.family.length) S.push({ type: 'list', title: 'Kısaca', items: t.family.slice(0, 4) });
  const weeks = t.weeks.map((w) => w.start);
  const idx = (xs: boolean[]) => xs.map((x, k) => (x ? k : -1)).filter((k) => k >= 0);

  // Hedef davranışlar: "Bu dönemde" cümlesi + haftalık grafik (v2; Moyo sütunla çizer, kind 'rate' dışındaki seri, rapor.md §16.3) ya da haftalık değer tablosu (v1)
  for (const c of t.behaviors) {
    S.push({ type: 'text', title: c.title, body: c.family });
    if (v2) {
      const ser: SeriesSection = {
        type: 'series', title: `Haftalık kayıt · ${c.kinds.map((k) => KIND[k].name).join(', ')}`,
        unit: c.main === 'duration' ? 'dk' : 'olay', direction: c.downGood ? 'down_good' : 'up_good', weeks,
        lines: [{ name: c.title, kind: c.main, values: c.values.map((v) => (v === null ? null : Math.round(v * 2) / 2)),
          hollow: idx(c.hollow.map((h, k) => h && c.values[k] !== null)) }],
        medians: !!(c.periods.length || c.medians), sessions: idx(c.sessions),
        alt: behaviorChart(c, t.weeks, 'a').alt,
      };
      if (c.phases.length) {
        ser.phases = c.phases.slice(-3).map((p) => ({ index: p.index, label: p.label }));
        ser.caption = 'Kesikli dikey çizgi: müdahale başlangıcı; üstünde uzmanınızın verdiği ad.';
      }
      S.push(ser);
      continue;
    }
    // müdahale haftası etiketinde " · {müdahale adı} başladı" (§6.2); ad zaten "… eklendi / başladı" ise olduğu gibi
    const ph = new Map(c.phases.map((p) => [p.index, /\b(başladı|eklendi)$/i.test(p.label.trim()) ? p.label.trim() : `${p.label.trim()} başladı`]));
    const rows = c.values
      .map((v, k) => (v === null ? null : [`${t.weeks[k].label}${ph.has(k) ? ` · ${ph.get(k)}` : ''}`, half(v)]))
      .filter((r): r is string[] => r !== null);
    if (rows.length) {
      S.push({
        type: 'table', title: `Haftalık kayıt · ${c.kinds.map((k) => KIND[k].name).join(', ')}`,
        columns: ['Hafta', c.main === 'duration' ? 'Süre (dk)' : 'Olay'], rows,
      });
    }
  }
  if (t.emptyBehaviors.length) S.push({ type: 'text', title: 'Kaydı olmayan hedef davranışlar', body: t.emptyBehaviors.join('\n') });

  // Rutin adımları: cümleler, rutin başına haftalık oran, adım başına ilk / son 4 hafta (sınıf adları gitmez)
  const R = t.routines;
  if (!R) S.push({ type: 'text', title: 'Rutin adımları', body: 'Rutin yok.' });
  else {
    if (R.family.length) S.push({ type: 'text', title: 'Rutin adımları', body: R.family.join(' ') });
    if (v2 && R.lines.length) {
      // "{adım} eklendi" evreleri: aynı haftadakiler tek çizgi, en çok 3 (sonuncular)
      const adds = new Map<number, string[]>();
      for (const l of R.lines.slice(0, 4)) for (const a of l.adds) adds.set(a.week, [...(adds.get(a.week) ?? []), a.step]);
      const phases = [...adds.entries()].sort((a, b) => a[0] - b[0]).slice(-3)
        .map(([index, steps]) => ({ index, label: steps.length > 1 ? `${steps.length} adım eklendi` : `${steps[0]} eklendi` }));
      S.push({
        type: 'series', title: 'Haftalık tamamlama oranı', unit: '%', weeks,
        lines: R.lines.slice(0, 4).map((l) => ({ name: l.title, kind: 'rate' as const, style: l.style === 'dashdot' ? 'dash' as const : l.style,
          values: l.rates.map((v) => (v === null ? null : roundHalfUp(v))) })),
        ...(phases.length ? { phases } : {}),
        alt: `Her hafta planlanan adımların ne kadarının tamamlandığı: ${R.lines.slice(0, 4).map((l) => `${l.title} ${l.rates.filter((v) => v !== null).length ? `${l.rates[l.rates.length - 1] === null ? 'planı olan son hafta' : 'son hafta'} %${roundHalfUp(l.rates.filter((v): v is number => v !== null).pop() as number)}` : 'plan yok'}`).join('; ')}.`,
      });
    } else if (R.lines.length) {
      const rows = t.weeks
        .map((w, k) => (R.lines.some((l) => l.rates[k] !== null)
          ? [w.label, ...R.lines.map((l) => (l.rates[k] === null ? '' : String(roundHalfUp(l.rates[k] as number))))]
          : null))
        .filter((r): r is string[] => r !== null);
      if (rows.length) S.push({ type: 'table', title: 'Haftalık tamamlama oranı', columns: ['Hafta', ...R.lines.map((l) => `${l.title} %`)], rows });
    }
    if (R.steps.length && familyShort(t)) {
      // Kısa rapor (§17): karşılaştıracak ikinci dönem yok; adım başına bütün dönemin oranı
      const rows = R.steps.map((s) => ({ label: s.title, v: stepWhole(s) }));
      const note = `${t.n} haftada adımın planlandığı günlerin yüzde kaçında onaylandığı.${rows.some((x) => x.v === null) ? " —: 5'ten az planlı gün, oran yazılmaz." : ''}`;
      if (v2) S.push({ type: 'bars', title: 'Adımlar', columns: ['Tamamlanan'], rows: rows.slice(0, 20).map((x) => ({ label: x.label, pct: x.v === null ? null : roundHalfUp(x.v), values: [pctT(x.v)], dim: x.v === null })), note });
      else S.push({ type: 'table', title: 'Adımlar', columns: ['Adım', 'Tamamlanan'], rows: rows.map((x) => [x.label, pctT(x.v)]) }, { type: 'text', body: note });
    } else if (v2 && R.steps.length) {
      S.push({
        type: 'dumbbell', title: 'Adımlar', columns: ['İlk 4 hafta', 'Son 4 hafta'],
        rows: R.steps.slice(0, 20).map((s) => ({ label: s.title, from: s.first === null ? null : roundHalfUp(s.first), to: s.last === null ? null : roundHalfUp(s.last) })),
        note: 'İlk 4 hafta ve son 4 hafta: adımın planlandığı günlerin yüzde kaçında onaylandığı. Boş: karşılaştırma için planlı gün az.',
      });
    } else if (R.steps.length) {
      S.push({
        type: 'table', title: 'Adımlar', columns: ['Adım', 'İlk 4 hafta', 'Son 4 hafta'],
        rows: R.steps.map((s) => [s.title, s.first === null ? 'az veri' : pctT(s.first), s.last === null ? 'az veri' : pctT(s.last)]),
      });
      S.push({ type: 'text', body: 'İlk 4 hafta ve son 4 hafta: adımın planlandığı günlerin yüzde kaçında onaylandığı. Az veri: karşılaştırma için planlı gün az.' });
    }
  }

  // Zaman: tek cümle
  if (t.time?.family) S.push({ type: 'text', title: 'Zaman dağılımı', body: t.time.family });

  // Strateji: pay ve olay, etiketsiz ("genelin üzerinde / altında" gitmez)
  const G = t.strategy;
  if (G && !G.line && G.rows.length && !familyShort(t)) {
    if (G.family) S.push({ type: 'text', title: 'Strateji ve tepki', body: G.family });
    if (v2) S.push({
      type: 'bars', title: `${G.behaviorTitle} · uyguladığınız stratejiler`, columns: ['Olumlu tepki payı', 'Olay'],
      ...(G.general === null ? {} : { ref: roundHalfUp(G.general), ref_label: 'Bütün olaylar' }),
      rows: G.rows.slice(0, 20).map((r) => ({ label: r.label, pct: r.pct === null ? null : roundHalfUp(r.pct), values: [pctT(r.pct), String(r.events)], dim: r.dim })),
      note: `Olumlu tepki payı: ${nameCase(o.child, 'gen')} tepkisini 4 (iyi) ya da 5 (çok iyi) işaretlediğiniz olayların oranı${G.general === null ? '' : `; kesikli çizgi bütün olaylarda (${pctT(G.general)})`}. —: 5 olaydan az, oran yazılmaz.`,
    });
    else S.push({
      type: 'table', title: `${G.behaviorTitle} · uyguladığınız stratejiler`, columns: ['Strateji', 'Olumlu tepki payı', 'Olay'],
      rows: G.rows.map((r) => [r.label, pctT(r.pct), String(r.events)]),
    });
    if (!v2) S.push({
      type: 'text',
      body: `Olumlu tepki payı: ${nameCase(o.child, 'gen')} tepkisini 4 (iyi) ya da 5 (çok iyi) işaretlediğiniz olayların oranı${G.general === null ? '' : `; bütün olaylarda ${pctT(G.general)}`}. —: 5 olaydan az, oran yazılmaz.`,
    });
  }

  // Uzmanın yazdıkları sondadır; bölüm sınırı aşılırsa onlar değil, önceki bölümlerin sonu kısalır
  const ai = (o.aiComment ?? '').trim();
  const note = (o.familyNote ?? '').trim();
  S.splice(CONTENT_LIMITS.sections - (ai ? 1 : 0) - (note ? 1 : 0));
  if (ai) S.push({ type: 'text', title: 'Uzmanınızın yorumu', body: ai });
  if (note) S.push({ type: 'text', title: 'Uzmanınızın notu', body: clip(note, FAMILY_NOTE_MAX) });

  return fitContent({ v: v2 ? 2 : 1, child: { name: o.child }, period: { start: t.start, end: t.end }, footer: t.footer.a, sections: S });
}

/* ---------- Aile için yorum · taslak (Aşama 1, §3.7) ---------- */

// Cümle sınırı: nokta, ünlem ya da soru işaretinden sonra boşluk ve büyük harf / tırnak ("9. haftadan" bölünmez)
const sentences = (s: string) => s.replace(/([.!?])\s+(?=["“A-ZÇĞİÖŞÜ])/g, '$1\u0000').split('\u0000').map((x) => x.trim()).filter(Boolean);
const lowerFirst = (s: string) => (s ? s.charAt(0).toLocaleLowerCase('tr') + s.slice(1) : s);

// Aile özeti ("Kısaca") + hedef davranışların ve rutinlerin "Bu dönemde" cümleleri; "siz" dili, öneri yok, yeni sayı yok.
// Aynı cümle bir kez yazılır; olumsuz değişim "Kısaca"da zaten yazılıysa tekrarlanmaz.
export function aiDraft(t: TrendReport): string {
  const out: string[] = [];
  const seen = new Set<string>();
  const key = (s: string) => s.toLocaleLowerCase('tr').replace(/[\s.;,:]+/g, ' ').trim();
  const add = (text: string) => {
    for (const s of sentences(text)) {
      const k = key(s);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(s);
    }
  };
  t.family.forEach(add);
  for (const c of t.behaviors) {
    if (c.result === 'bad' && t.family.some((f) => f.startsWith(c.title))) continue;
    add(c.family.startsWith(c.title) ? c.family : `${c.title}: ${lowerFirst(c.family)}`);
  }
  t.routines?.family.forEach(add);
  return out.join(' ');
}

/* ---------- Sayı ve dil denetimi (§3.7) ---------- */

export type FamilyCommentCheck = {
  numbers: { value: string; ok: boolean; suggestion: string | null }[];
  words: string[];
  ok: boolean;
};

// Yasak sözcükler (§2.7): neden-sonuç ve sonuç iddiası, tanı ve kişilik, değer yüklü dil, puan. Metin Türkçe küçük harfe
// çevrilerek aranır; sözcük sınırı harf ya da rakam olmayan karakterdir ("tanım", "tanıyor" yakalanmaz). Hermes'te de
// çalışsın diye \p{L} ve geriye bakış kullanılmaz.
const LET = 'a-z0-9çğıöşüâîûéèäë';
const W = `[${LET}]*`;
const FORBIDDEN: RegExp[] = [
  `işe\\s+yar${W}`, `etkili${W}`, `düzel(?!t)${W}`, `iyileş${W}`, `başar${W}`, `tedavi${W}`, 'sayesinde', 'çünkü',
  `tanı(?:s[ıi]${W}|y[ıa]|d[ae]${W}|n[ıi]n|l[ıa]${W})?`, `dikkat\\s+eksikli${W}`, `dürtüsel${W}`, `endişe\\s+verici${W}`, `puan${W}`,
  // tanı adları, kişilik ve zekâ sözcükleri
  'dehb', 'adhd', 'osb', `otizm${W}`, 'otistik', `hiperaktiv${W}`, `hiperaktif${W}`, `zek[âa]${W}`, 'zeki', `kişilik${W}`,
].map((p) => new RegExp(`(^|[^${LET}])(${p})(?![${LET}])`, 'g'));

const norm = (s: string) => s.replace(/\s+/g, '').replace(/%/g, '').replace(/[-−]/g, '–').replace(/^(\d+)\.(\d+)$/, '$1,$2');
const toNum = (s: string) => Number(s.replace(',', '.'));
const NUM_RE = /(%\s?)?(\d+(?:[.,]\d+)?)(\.?)(?:\s*[–−-]\s*(%\s?)?(\d+(?:[.,]\d+)?)(\.?))?(%?)/g;
const MONTHS = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'];
const MON3 = ['oca', 'şub', 'mar', 'nis', 'may', 'haz', 'tem', 'ağu', 'eyl', 'eki', 'kas', 'ara'];
// Ay adı (ekli olabilir: "eylülde") ya da tam üç harfli kısaltması ("Eyl"); yoksa 0
const monthOf = (word: string) => {
  const w = word.toLocaleLowerCase('tr');
  const i = MONTHS.findIndex((m) => w.startsWith(m));
  return i >= 0 ? i + 1 : MON3.indexOf(w) + 1;
};

// İzinli değerler: modelin sayı listesi + modeldeki her haftalık değer, sayım, oran (ve aile / değerlendirme cümleleri ile
// Ayrıntı tablolarındaki sayılar). Normalleştirilmiş metin: "6–8", "22,5", "43".
function allowed(t: TrendReport): Set<string> {
  const s = new Set<string>();
  const add = (x: string | number | null | undefined) => { if (x !== null && x !== undefined && String(x) !== '') s.add(norm(String(x))); };
  const scan = (text: string | null | undefined) => {
    if (!text) return;
    for (const m of text.matchAll(NUM_RE)) {
      add(m[5] ? `${m[2]}–${m[5]}` : m[2]);
      add(m[2]); if (m[5]) add(m[5]);
    }
  };
  t.numbers.forEach(add);
  add(t.n);
  t.family.forEach(scan);
  for (const c of t.behaviors) {
    c.values.forEach((v) => add(v === null ? null : half(v)));
    c.counts?.forEach(add);
    c.medians?.forEach((v) => add(half(v)));
    c.band?.forEach((v) => add(half(v)));
    add(c.incidents);
    if (c.r4) { add(c.r4.k); add(c.r4.since); }
    scan(c.family); c.evaluation.forEach(scan);
    for (const d of c.details) d.table?.rows.forEach((r) => r.slice(1).forEach(scan));
  }
  const R = t.routines;
  if (R) {
    for (const l of [...R.lines, ...R.hidden]) l.rates.forEach((x) => add(x === null ? null : roundHalfUp(x)));
    for (const c of R.compare) {
      add(c.a === null ? null : roundHalfUp(c.a)); add(c.b === null ? null : roundHalfUp(c.b));
      add(c.diff === null ? null : roundHalfUp(Math.abs(c.diff)));
      if (c.negRun) { add(c.negRun.h1); add(c.negRun.h2); }
    }
    for (const x of R.steps) {
      add(x.first === null ? null : roundHalfUp(x.first)); add(x.last === null ? null : roundHalfUp(x.last));
      [x.approved, x.planned, x.declined, x.rejected, x.pending, x.unmarked, x.undo].forEach(add);
    }
    R.family.forEach(scan); R.evaluation.forEach(scan); R.stepEvaluation.forEach(scan);
    for (const d of R.details) d.table?.rows.forEach((r) => r.slice(1).forEach(scan));
  }
  const T = t.time;
  if (T) {
    T.grid.forEach((row) => row.forEach(add));
    add(T.total);
    if (T.focus) { add(T.focus.k); if (T.total) add(Math.round((T.focus.k / T.total) * 100)); }
    scan(T.family); T.evaluation.forEach(scan);
  }
  const G = t.strategy;
  if (G) {
    for (const r of G.rows) { add(r.events); add(r.responded); add(r.positive); add(r.pct === null ? null : roundHalfUp(r.pct)); }
    add(G.general === null ? null : roundHalfUp(G.general));
    scan(G.family); G.evaluation.forEach(scan);
    for (const d of G.details) d.table?.rows.forEach((r) => r.slice(1).forEach(scan));
  }
  return s;
}

// Pencerenin günleri: "7 Eylül", "7–13 Eyl" gibi tarihler yalnız dönem içindeyse geçerli
function windowDays(t: TrendReport): Set<string> {
  const out = new Set<string>();
  for (const w of t.weeks) {
    for (let i = 0; i < 7; i++) {
      const d = new Date(Date.parse(`${w.start}T00:00:00Z`) + i * 864e5);
      out.add(`${d.getUTCDate()}.${d.getUTCMonth() + 1}`);
      out.add(`y${d.getUTCFullYear()}`);
    }
  }
  return out;
}

export function checkFamilyComment(text: string, t: TrendReport): FamilyCommentCheck {
  const ok = allowed(t);
  const days = windowDays(t);
  const singles = [...ok].filter((x) => !x.includes('–')).map((x) => ({ s: x, v: toNum(x) })).filter((x) => Number.isFinite(x.v));
  const ranges = [...ok].filter((x) => x.includes('–')).map((x) => { const [a, b] = x.split('–'); return { s: x, a: toNum(a), b: toNum(b) }; })
    .filter((x) => Number.isFinite(x.a) && Number.isFinite(x.b));
  const numbers: FamilyCommentCheck['numbers'] = [];

  // 1) Tarihler: gün (ya da gün aralığı) + ay adı (+ yıl)
  const masked = text.replace(/(\d{1,2})(?:\s*[–−-]\s*(\d{1,2}))?\s+([A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû]+)(?:\s+(\d{4}))?/g, (all, d1: string, d2: string | undefined, word: string, year: string | undefined) => {
    const m = monthOf(word);
    if (!m) return all;
    const good = [d1, d2].filter(Boolean).every((d) => days.has(`${Number(d)}.${m}`)) && (!year || days.has(`y${year}`));
    numbers.push({ value: all.trim(), ok: good, suggestion: null });
    return ' '.repeat(all.length);
  });

  // 2) Sayılar ve aralıklar; "{n}. hafta" ve "{n} hafta" pencere içindeyse geçerli
  for (const m of masked.matchAll(NUM_RE)) {
    const end = (m.index ?? 0) + m[0].length;
    const after = masked.slice(end, end + 12).toLocaleLowerCase('tr');
    const pct = !!(m[1] || m[4] || m[7]);
    const value = m[0].replace(/\.$/, '').trim();
    const lo = m[2], hi = m[5];
    if (/^\s*hafta/.test(after) && !pct) {
      const ns = [lo, hi].filter((x): x is string => !!x).map(toNum);
      const good = ns.every((n) => Number.isInteger(n) && n >= 1 && n <= t.n);
      const fix = ns.map((n) => String(Math.min(t.n, Math.max(1, Math.round(n)))));
      numbers.push({ value, ok: good, suggestion: good ? null : fix.join('–') });
      continue;
    }
    const key = norm(hi ? `${lo}–${hi}` : lo);
    if (ok.has(key)) { numbers.push({ value, ok: true, suggestion: null }); continue; }
    let suggestion: string | null = null;
    if (hi) {
      const a = toNum(lo), b = toNum(hi);
      const same = ranges.filter((r) => r.b === b).sort((x, y) => Math.abs(x.a - a) - Math.abs(y.a - a))[0];
      const near = same ?? ranges.slice().sort((x, y) => (Math.abs(x.a - a) + Math.abs(x.b - b)) - (Math.abs(y.a - a) + Math.abs(y.b - b)))[0];
      suggestion = near ? near.s : null;
    } else {
      const v = toNum(lo);
      const near = singles.slice().sort((x, y) => Math.abs(x.v - v) - Math.abs(y.v - v) || x.v - y.v)[0];
      suggestion = near ? near.s : null;
    }
    numbers.push({ value, ok: false, suggestion: suggestion === null ? null : `${pct ? '%' : ''}${suggestion.replace('.', ',')}` });
  }

  // 3) Dil denetimi
  const low = text.toLocaleLowerCase('tr');
  const words: string[] = [];
  for (const re of FORBIDDEN) {
    for (const m of low.matchAll(re)) {
      const w = m[2].replace(/\s+/g, ' ');
      if (!words.includes(w)) words.push(w);
    }
  }

  return { numbers, words, ok: numbers.every((n) => n.ok) && !words.length };
}
