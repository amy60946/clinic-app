// Rapor 1 · Davranış trendinin aileye giden yanı (ortak sozlesme/rapor.md §3.7, §6): içerik biçimi v1 (grafiksiz, §6.2),
// Saf işlevler; sınırlar ve kırpma report.ts'ten (fitContent, sunucunun report_content_check'i).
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
export function trendContent(t: TrendReport, o: { child: string; familyNote?: string; v2?: boolean }): ReportContent {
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
  const note = (o.familyNote ?? '').trim();
  S.splice(CONTENT_LIMITS.sections - (note ? 1 : 0));
  if (note) S.push({ type: 'text', title: 'Uzmanınızın notu', body: clip(note, FAMILY_NOTE_MAX) });

  return fitContent({ v: v2 ? 2 : 1, child: { name: o.child }, period: { start: t.start, end: t.end }, footer: t.footer.a, sections: S });
}
