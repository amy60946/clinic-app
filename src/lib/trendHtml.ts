// Rapor 1 · Davranış trendi ve Rapor 2 · Seans öncesi hazırlık: basılan ve web'de gösterilen statik HTML (ortak
// sozlesme/rapor.md §3–5). Betik yok, her metin kaçışlı: web'de betiksiz iframe sandbox içinde, iPad'de expo-print ile
// basılır. Uzman görünümünde Ayrıntı kutuları yerinde basılmaz, yerinde "Ayrıntı ekte ·
// Ek n" yazar; içerikler sonda "Ekler · Ayrıntılar" başlığıyla yeni sayfada (Y3). Aile görünümünde Ayrıntı, ekler ve R2
// yok (Y8). Saf işlevler; React Native'e bağlı değil.
import { familyShort, stepWhole } from './trendCore.ts';
import type { TrendReport, DailySeries, BehaviorCard, Detail, Tag, LogKind, RoutineSection, RoutineLine, StepRow, TimeSection, StrategySection, KitSection } from './trendCore.ts';
import type { PrepReport, PrepRow } from './prepCore.ts';
import { routineGroups, backLines, type RoutineGroup } from './routineGroups.ts';
import { weekCells } from './g1.ts';
import { BAR, behaviorChart, routineChart, chartSvg, routineDash, KIND, HEAT, TAG_BG, TAG_FG, INK, NEUTRAL } from './trendCharts.ts';
import { longDate, rangeText, roundHalfUp, one, nameCase, DAY_SHORT } from './trendText.ts';
import { behaviorRows, routineRows, stepRows } from './reportStrips.ts';
import { NO_VALUE_DK, stripDayText } from './behaviorStrip.ts';
import type { G1Cell } from './g1.ts';
import { targetRows, statusText, reviewText, TARGET_COLUMNS, TARGET_NOTE } from './reportTargets.ts';
import { actionPlan, numberTables, methodNotes, refsFor, hasComparison, routineComparison } from './reportPlan.ts';

// Günlük görünümde gün sayısı bugünsüz (bugün kesikli çizilir, sayılmaz)
const doneDays = (days: string[], today: string) => days.filter((d) => d !== today).length;

export type TrendHtmlOptions = {
  view: 'u' | 'a';               // uzman ya da aile görünümü
  child: string;                 // çocuğun Moyo'daki adı
  age: string;                   // "9 yaş" (boş olabilir)
  clinician: string;             // uzman adı ve unvanı (yalnız başlıkta)
  prepared: string;              // hazırlanma günü, YYYY-MM-DD
  familyNote?: string;           // uzmanın aileye notu (aile görünümü, "Uzmanınızın notu")
  clinicianNote?: string;        // uzmanın yorumu (yalnız uzman baskısı); boşsa elle yazmak için çizgiler basılır
  prep?: PrepReport | null;      // verilirse (yalnız uzman) R2 yeni sayfada eklenir
  partial?: boolean;             // "Gün" görünümünde yalnız verisi 4 haftadan az konular: zaman, strateji ve veri kiti bölümleri basılmaz
};

export const esc = (s: string | number) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const pctT = (x: number | null) => (x === null ? '—' : `%${roundHalfUp(x)}`);
const clamp = (x: number) => Math.max(0, Math.min(100, x));
const tone = (t: Tag): 'good' | 'bad' | 'same' => (t.good === true ? 'good' : t.good === false ? 'bad' : 'same');
const chip = (t: Tag) => `<span class="etiket" style="background:${TAG_BG[tone(t)]};color:${TAG_FG[tone(t)]}">${esc(t.text)}</span>`;
const paras = (xs: string[]) => xs.map((x) => `<p>${esc(x)}</p>`).join('');
// Uzman görünümünde metin çok; bölümler arası boşluk kalmasın diye uzun kartlar sayfada bölünebilir (satırları bölünmez)
const block = (label: string, xs: string[]) => {
  const items = xs.filter(Boolean);
  if (!items.length) return '';
  return `<div class="blok"><div class="lbl">${esc(label)}</div>${items.length === 1 ? paras(items) : `<ul>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`}</div>`;
};
const kindMarks = (kinds: LogKind[]) =>
  kinds.map((k) => `<span class="tur"><span style="color:${KIND[k].color}">${KIND[k].mark}</span>&nbsp;${esc(KIND[k].name)}</span>`).join('');
// Bölüm başlığı ilk içerikle birlikte (Y5: başlık içeriğinden ayrılmaz)
// iPhone ve iPad baskısı (WebKit) `break-after: avoid`e uymaz, başlık sayfa dibinde yalnız kalıyordu: başlık ve ilk içerik `.keep` kutusunda
const keep = (html: string) => `<div class="keep">${html}</div>`;
const section = (no: string, title: string, first: string, rest = '', extra = '') =>
  `<section class="bol"><div class="keep"><h2>${no ? `<span class="no">${esc(no)}</span> ` : ''}${esc(title)}</h2>${first}</div>${rest}${extra}</section>`;

/* ---------- Lejant simgeleri ---------- */

const SYM = {
  hollow: `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4" fill="#FFFFFF" stroke="${NEUTRAL}" stroke-width="1.6"/></svg>`,
  short: `<svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true"><rect x="1" y="1" width="10" height="13" rx="2" fill="#FFFFFF" stroke="${BAR}"/><path d="M2 8L8 2M2 13L11 4M7 13L11 9" stroke="${BAR}" stroke-width="1.3"/></svg>`,
  zero: `<svg width="8" height="12" viewBox="0 0 8 12" aria-hidden="true"><circle cx="4" cy="8" r="3.2" fill="${BAR}"/></svg>`,
  none: `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><line x1="1" y1="9" x2="11" y2="9" stroke="${BAR}" stroke-width="2"/></svg>`,
  medianInk: `<svg width="24" height="10" viewBox="0 0 24 10" aria-hidden="true"><line x1="1" y1="5" x2="23" y2="5" stroke="${INK}" stroke-width="2" stroke-dasharray="6 4"/></svg>`,
  session: `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><polygon points="6,2 11,10 1,10" fill="${INK}"/></svg>`,
  median: `<svg width="24" height="10" viewBox="0 0 24 10" aria-hidden="true"><line x1="1" y1="5" x2="23" y2="5" stroke="#9A98AE" stroke-width="2"/></svg>`,
  band: `<svg width="18" height="10" viewBox="0 0 18 10" aria-hidden="true"><rect x="0" y="1" width="18" height="8" fill="#ECEBF2"/></svg>`,
  phase: `<svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true"><line x1="5" y1="0" x2="5" y2="12" stroke="${INK}" stroke-width="1.2" stroke-dasharray="4 3"/></svg>`,
  added: `<svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true"><line x1="5" y1="0" x2="5" y2="12" stroke="#9A98AE" stroke-width="1.2" stroke-dasharray="3 3"/></svg>`,
  line: (dash: string | undefined) => `<svg width="30" height="10" viewBox="0 0 30 10" aria-hidden="true"><line x1="1" y1="5" x2="29" y2="5" stroke="${NEUTRAL}" stroke-width="2.2"${dash ? ` stroke-dasharray="${dash}"` : ''}/></svg>`,
};

/* ---------- Ayrıntı ve ekler (Y3) ---------- */

type Ek = { n: number; title: string; details: Detail[] };
const NUMERIC = /^[\s%*+—–\-−0-9.,/()]*$/;

function detailTable(tb: NonNullable<Detail['table']>): string {
  const num = tb.columns.map((_, j) => j > 0 && tb.rows.every((r) => NUMERIC.test(r[j] ?? '')));
  const wide = tb.columns.length > 8;
  const head = `<thead><tr>${tb.columns.map((c, j) => `<th${num[j] ? ' class="n"' : ''}>${esc(c)}</th>`).join('')}</tr></thead>`;   // tablo sayfaya bölünürse başlık yinelenir
  const body = tb.rows.map((r) => `<tr>${tb.columns.map((_, j) => `<td${num[j] ? ' class="n"' : ''}>${esc(r[j] ?? '')}</td>`).join('')}</tr>`).join('');
  return `<table class="ekt${wide ? ' sik' : ''}">${head}<tbody>${body}</tbody></table>${tb.note ? `<p class="dip">${esc(tb.note)}</p>` : ''}`;
}
function detailHtml(d: Detail): string {
  return `<div class="ayr">${d.title ? `<h4>${esc(d.title)}</h4>` : ''}${d.lines.map((l) => `<p>${esc(l)}</p>`).join('')}${d.table ? detailTable(d.table) : ''}</div>`;
}

/* ---------- Bölüm 1 · Hedef davranışlar ---------- */

// noValue: süre türünde değeri olmayan hafta var (olay yazılmış, süresi yazılmamış olabilir)
function behaviorLegend(view: 'u' | 'a', phases: boolean, noValue = false): string {
  const items = view === 'u'
    ? [
      `${SYM.short} taralı: eksik kayıt haftası (ebeveyn 4 günden az işlem yaptı)`,
      `${SYM.zero} 0 olay (içi boş: eksik kayıt haftası)`,
      `${SYM.none} kayıt yok${noValue ? ' (süre grafiğinde: ya da süre yazılmamış)' : ''}`,
      `${SYM.session} yapılan seans`,
      `${SYM.medianInk} dönem ortancası (${phases ? 'müdahale işaretleri arasında; yoksa ilk yarı / son yarı' : 'ilk yarı / son yarı'})`,
      `${SYM.band} başlangıç aralığı (ilk 4 hafta; ilk haftalar boşsa ilk 4 kayıtlı hafta)`,
      ...(phases ? [`${SYM.phase} kesikli dikey çizgi: müdahale başlangıcı; üstünde uzmanın verdiği ad`] : []),
    ]
    : [
      `${SYM.short} taralı: o hafta az kayıt girildi`,
      `${SYM.zero} 0 olay`,
      `${SYM.none} kayıt yok${noValue ? ' (süre grafiğinde: ya da süre yazılmamış)' : ''}`,
      `${SYM.session} uzmanınızla seans yapılan hafta`,
      `${SYM.median} gri çizgi: ${phases ? 'her dönemde tipik bir haftanın değeri' : 'dönemin ilk ve son yarısında tipik bir haftanın değeri'}`,
      ...(phases ? [`${SYM.phase} kesikli dikey çizgi: müdahale başlangıcı; üstünde uzmanınızın verdiği ad`] : []),
    ];
  // Öğeler kendi SVG'lerini taşır; metin kısımları sabit ve kaçış gerektirmez
  return `<div class="lejant">${items.map((x) => `<span>${x}</span>`).join('')}</div>`;
}

function hdMark(v: number | null, duration: boolean, today: boolean): string {
  if (today) return '<rect x="-5" y="11" width="10" height="30" rx="3" fill="none" stroke="#858585" stroke-dasharray="3 2"/>';
  if (v === null) return '<rect x="-3.5" y="36" width="7" height="2" rx="1" fill="#bbb"/>';
  if (v <= 0) return '<circle cy="38.5" r="2.5"/>';
  const plus = (y: number) => `<text y="${y}" font-weight="bold">+</text>`;
  if (duration) {
    const h = Math.max(4, Math.round(Math.min(v, 30) * 32 / 30));
    return (v > 30 ? plus(8) : '') + `<rect x="-5.5" y="${42 - h}" width="11" height="${h}" rx="2"/>`;
  }
  return (v > 4 ? plus(8) : '') + Array.from({ length: Math.max(1, Math.min(4, Math.round(v))) },
    (_, k) => `<rect x="-5.5" y="${34 - 8 * k}" width="11" height="6" rx="2"/>`).join('');
}

function hdHtml(c: BehaviorCard, d: DailySeries, today: string): string {
  const duration = c.main === 'duration';
  const kind = duration ? 'dk' : 'n';
  const rows = behaviorRows(d).map(({ label, days }) => {
    const alt = days.map((day) => stripDayText({ kind, today }, day)).join('; ');
    const width = days.length * 17, big = Math.min(620, Math.round(width * 1.5));   // baskıda okunur boy
    const marks = days.map(({ date, v }, i) =>
      `<g transform="translate(${8.5 + 17 * i} 0)">${hdMark(v, duration, date === today)}<text y="54"${date === today ? ' font-weight="bold"' : ''}>${Number(date.slice(8))}</text></g>`).join('');
    return `${label ? `<p class="dip">${label}</p>` : ''}<svg class="hd1" xmlns="http://www.w3.org/2000/svg" width="${big}" height="${Math.round((57 * big) / width)}" viewBox="0 0 ${width} 57" role="img" aria-label="${esc(c.title + '. ' + alt)}" fill="#646464" font-size="9" text-anchor="middle"><path d="M0 42H${width}" stroke="#ddd"/>${marks}</svg>`;
  }).join('');
  return `<p class="dip">Son ${d.previous.length + doneDays(d.days, today)} gün · günlük</p>${rows}<p class="dip">${duration ? 'Sütun boyu süreyi gösterir. + işareti 30 dakikayı aşan süreleri gösterir.' : 'Her kutu bir olay, + işareti 4’ten fazla olay'} · nokta “Bugün olmadı” · kısa çizgi ${duration ? NO_VALUE_DK : 'kayıt yok'} · kesikli çerçeve bugün, sayılmaz</p>`;
}

function behaviorCardHtml(c: BehaviorCard, t: TrendReport, view: 'u' | 'a', ekRef: (title: string, details: Detail[]) => string): string {
  const head = `<div class="kbas"><div class="kad"><h3>${esc(c.title)}</h3><div class="alt">Hedef davranış (${view === 'u' ? 'uzmanın' : 'uzmanınızın'} tanımı)${kindMarks(c.kinds)}</div></div>${view === 'a' && familyShort(t) ? '' : chip(c.tag)}</div>${view === 'u' ? `<p class="tanim"><b>Tanım:</b> ${c.definition ? esc(c.definition) : 'gözlenebilir tanım yazılmamış; neyin olay sayıldığı açıklamaya eklenmeli.'}</p>` : ''}`;
  const dly = view === 'u' ? c.daily : null;   // aileye haftalık veri gider
  const advice = dly?.advice ? [...c.advice, dly.advice] : c.advice;   // ekrandakiyle aynı (TrendView)
  const fig = dly
    ? `${hdHtml(c, dly, t.today)}${
      view === 'u' ? `<p class="sayim"><b>${dly.count.events} ${c.main === 'duration' ? 'kayıt' : 'olay'}</b> · ${dly.count.recorded} kayıtlı gün${dly.count.empty ? ` · ${dly.count.empty} gün kayıt yok` : ''}${dly.previous.length ? ' · son 14 gün' : ''}</p>` : ''}`
    : `<figure class="grafik">${chartSvg(behaviorChart(c, t.weeks, view))}</figure>`;
  const body = view === 'u'
    ? `${block(c.evaluation.length > 1 ? 'Bulgular' : 'Bulgu', c.evaluation)}${block(advice.length > 1 ? 'Öneriler' : 'Öneri', advice)}${ekRef(`Hedef davranışlar · ${c.title}`, c.details)}`
    : block('Bu dönemde', [c.family]);
  return `<div class="kart tek"><div class="ust">${head}${fig}</div>${body}</div>`;
}

function behaviorsSection(t: TrendReport, view: 'u' | 'a', ekRef: (title: string, details: Detail[]) => string): string {
  if (t.noBehaviors) {
    const line = view === 'u' ? 'Hedef davranış yok; Davranışlar ve Olaylar\'dan ekleyebilirsiniz.' : 'Bu dönemde takip edilen hedef davranış yok.';
    return section('1', 'Hedef davranışlar', `<p class="satir">${esc(line)}</p>`);
  }
  const cards = t.behaviors.map((c) => behaviorCardHtml(c, t, view, ekRef));
  const empties = t.emptyBehaviors.length ? `<div class="blok bos">${t.emptyBehaviors.map((x) => `<p class="satir">${esc(x)}</p>`).join('')}</div>` : '';
  const weekly = t.behaviors.filter((c) => !c.daily);
  const legend = weekly.length ? behaviorLegend(view, weekly.some((c) => c.phases.length > 0), weekly.some((c) => c.main === 'duration' && c.values.some((v) => v === null))) : '';
  if (!cards.length) return section('1', 'Hedef davranışlar', empties);
  return section('1', 'Hedef davranışlar', `${legend}${cards[0]}`, cards.slice(1).join(''), empties);
}

/* ---------- Bölüm 2 · Rutin adımları ---------- */

// Aile baskısı: adım başına ○ → ● (uzman baskısında yerini rutin kartları aldı, rapor.md §16.1)
function dumbbell(steps: StepRow[]): string {
  const head = `<div class="row hd"><div>Adım</div><div class="bar olcek"><span>%0</span><span>%50</span><span>%100</span></div><div class="n">İlk 4 hafta&nbsp;○</div><div class="n">Son 4 hafta&nbsp;●</div></div>`;
  const rows = steps.map((s) => {
    const ok = s.first !== null && s.last !== null;
    const a = ok ? clamp(s.first as number) : 0, b = ok ? clamp(s.last as number) : 0;
    const track = ok
      ? `<div class="iz"><span class="hat"></span><span class="ara" style="left:${Math.min(a, b).toFixed(1)}%;width:${Math.abs(b - a).toFixed(1)}%"></span><span class="o" style="left:${a.toFixed(1)}%"></span><span class="d" style="left:${b.toFixed(1)}%"></span></div>`
      : '<div class="iz"><span class="hat"></span><span class="az">az veri</span></div>';
    return `<div class="row${ok ? '' : ' dim'}"><div class="ad">${esc(s.title)}<small>${esc(s.routine)}</small></div><div class="bar">${track}</div><div class="n">${ok ? pctT(s.first) : '—'}</div><div class="n">${ok ? pctT(s.last) : '—'}</div></div>`;
  }).join('');
  return `<div class="lst" style="--c:minmax(0,1.25fr) minmax(0,1fr) 72px 72px;--m:minmax(0,1fr) 64px 64px">${head}${rows}</div>`;
}

// Kısa aile raporu (§17): adım başına bütün dönemin tek oranı
function stepBars(steps: StepRow[]): string {
  const rows = steps.map((s) => {
    const v = stepWhole(s);
    return `<div class="row${v === null ? ' dim' : ''}"><div class="ad">${esc(s.title)}<small>${esc(s.routine)}</small></div><div class="bar"><div class="iz"><span class="hat"></span>${
      v === null ? '<span class="az">az veri</span>' : `<span class="dol" style="width:${clamp(v).toFixed(1)}%"></span>`}</div></div><div class="n">${v === null ? '—' : pctT(v)}</div></div>`;
  }).join('');
  return `<div class="lst" style="--c:minmax(0,1.25fr) minmax(0,1fr) 72px;--m:minmax(0,1fr) 64px">${rows}</div>`;
}

// G1 mini sütun şeridi, baskı (ekrandaki components/G1.tsx ile aynı işaret; renkler açık görünümün değerleri = PALETTE.x[0]):
// gri zemin = planlı, yeşil dolgu = onay payı, boş zemin = onay yok, tabanda kısa çizgi = planlı değil, kesikli çerçeve = bugün.
const G1C = { track: '#E4E4E7', ok: '#2F7D4A', dash: '#8E8E94', off: '#C9C9CC', num: '#5C5C5C', now: '#171717' };
const G1_SLOT = 17, G1_BAR = 7, G1_H = 13, G1_GAP = 9;
function g1Mark(x: number, y: number, c: Pick<G1Cell, 'v' | 'today'>): string {
  const bx = (x + (G1_SLOT - G1_BAR) / 2).toFixed(1);
  if (c.today) return `<rect x="${(Number(bx) + 0.5).toFixed(1)}" y="${y + 0.5}" width="${G1_BAR - 1}" height="${G1_H - 1}" rx="2" fill="none" stroke="${G1C.dash}" stroke-width="1" stroke-dasharray="2 1.5"/>`;
  if (c.v === null) return `<rect x="${bx}" y="${y + G1_H - 2}" width="${G1_BAR}" height="2" rx="1" fill="${G1C.off}"/>`;
  const h = c.v >= 1 ? G1_H : c.v <= 0 ? 0 : Math.max(2, Math.round(c.v * G1_H * 10) / 10);
  return `<rect x="${bx}" y="${y}" width="${G1_BAR}" height="${G1_H}" rx="2" fill="${G1C.track}"/>${
    h > 0 ? `<rect x="${bx}" y="${(y + G1_H - h).toFixed(1)}" width="${G1_BAR}" height="${h}" rx="${h >= G1_H ? 2 : 1}" fill="${G1C.ok}"/>` : ''}`;
}
function g1Svg(cells: G1Cell[], numbers: boolean, alt: string): string {
  const top = numbers ? 13 : 0, H = top + G1_H + 2;
  let x = 0;
  const parts: string[] = [];
  for (const c of cells) {
    if (c.gap) x += G1_GAP;
    if (numbers && c.num) parts.push(`<text x="${x + G1_SLOT / 2}" y="9" text-anchor="middle" font-size="8.5" font-family="Helvetica,Arial,sans-serif" fill="${c.today ? G1C.now : G1C.num}"${c.today ? ' font-weight="700"' : c.weekend ? ' opacity="0.6"' : ''}>${esc(c.num)}</text>`);
    parts.push(g1Mark(x, top + 1, c));
    x += G1_SLOT;
  }
  return `<svg class="g1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x} ${H}" width="${x}" height="${H}" role="img" aria-label="${esc(alt)}">${parts.join('')}</svg>`;
}
const g1Key = (c: Pick<G1Cell, 'v' | 'today'>, text: string) =>
  `<span><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${G1_SLOT} ${G1_H + 2}" width="${G1_SLOT}" height="${G1_H + 2}" aria-hidden="true">${g1Mark(0, 1, c)}</svg> ${text}</span>`;

function dayCard(l: RoutineLine, R: RoutineSection, t: TrendReport, view: 'u' | 'a'): string {
  const days = t.dailyDays;
  const renderRows = (title: string, rows: ReturnType<typeof routineRows>, numbers: boolean) =>
    rows.map(({ label, cells }) => `${label ? `<div class="alt">${label}</div>` : ''}${
      g1Svg(cells, numbers, `${title}: ${cells.map((c) => c.label).join('; ')}`)}`).join('');
  const strip = renderRows(l.title, routineRows(l, days, t.today), true);
  const count = l.count && !l.count.p ? '<p class="sayim">Kayıt yok</p>' : l.count ? `<p class="sayim"><b>${l.count.a} / ${l.count.p}</b> adım onaylandı · ${l.count.days} planlı gün${l.previous.length ? ' · son 14 gün' : ''}</p>` : '';
  // aile baskısı adla eşleşir (içeriği değişmesin, §16); uzmanda aynı adlı iki rutin karışmaz
  const steps = R.steps.filter((s) => s.marks && (view === 'u' ? s.routineId === l.id
    : s.routine === l.title || (s.routine === 'Rutin dışı' && l.title === 'Rutin dışı adımlar')));
  const rows = steps.map((s) => `<div class="g1r"><div class="ad">${esc(s.title)}</div><div>${
    renderRows(s.title, stepRows(s, days, t.today), !!s.previous.length)}</div><div class="n">${
    s.markCount && s.markCount.p > 0 ? `${s.markCount.a} / ${s.markCount.p}` : '—'}</div></div>`).join('');
  return `<div class="g1k"><h4>${esc(l.title)}</h4><div class="alt">Son ${l.previous.length + doneDays(days, t.today)} gün · ${l.previous.length ? 'günlük' : 'gün gün'}</div>${strip}${count}${
    rows ? `<div class="g1l"><div class="g1r hd"><div>Adım</div><div></div><div class="n">Onaylanan / planlı gün</div></div>${rows}</div>` : ''}</div>`;
}

// Uzman baskısı (rapor.md §16.1): rutin başına kendi renkli grafiği ve yalnız o rutinin adımları; ekrandaki satırların hepsi açık
const PRINT_WEEKS = 12;
function weekCard(g: RoutineGroup, back: RoutineLine[], t: TrendReport): string {
  const from = t.n > 16 ? t.n - PRINT_WEEKS : 0;
  const rows = g.steps.map((s) => {
    const cells = weekCells(s.weekAP.slice(from).map((w, k) => ({ ...w, start: t.weeks[from + k]?.start ?? String(k) })), null, 'gün');
    const ab = s.first !== null && s.last !== null ? `${pctT(s.first)} → <b>${pctT(s.last)}</b>` : '—';
    return `<div class="g1r"><div class="ad">${esc(s.title)}<small>${esc(s.cls ?? 'az veri')}</small></div><div>${
      g1Svg(cells, false, `${s.title}: ${cells.map((c) => c.label).join('; ')}`)}</div><div class="n">${ab}<small>son 4 hafta ${s.approved} / ${s.planned}</small></div></div>`;
  }).join('');
  return `<div class="g1k rg"><div class="rgb"><h4>${esc(g.line.title)} <span>${g.steps.length} adım</span></h4><div class="n">${
    g.ab ? `ilk 4 hafta ${g.ab[0]} → son 4 hafta <b>${g.ab[1]}</b>` : 'karşılaştırma için az veri'}</div></div><figure class="grafik">${
    chartSvg(routineChart(back, t.weeks, undefined, { line: g.line, color: g.color }))}</figure>${
    rows ? `<div class="g1l"><div class="g1r hd"><div>Adım</div><div>${from ? `Son ${PRINT_WEEKS} hafta` : 'Hafta hafta'}</div><div class="n">İlk 4 → son 4 hafta</div></div>${rows}</div>` : ''}</div>`;
}
function routineGroupsSection(R: RoutineSection, t: TrendReport, ekRef: (title: string, details: Detail[]) => string): string {
  const groups = routineGroups(R), back = backLines(groups), weekly = groups.some((g) => !g.line.dayAP);
  const legend = `<div class="lejant">${weekly ? `<span>renkli kalın çizgi: o rutin</span><span>ince gri: öteki rutinler</span>${groups.some((g) => g.line.adds.length) ? `<span>${SYM.added} adım eklendi</span>` : ''}` : ''}${
    g1Key({ v: 1 }, 'planlı günlerin hepsi onaylandı')}${g1Key({ v: 0.5 }, 'yarısı')}${g1Key({ v: 0 }, 'onay yok')}${g1Key({ v: null }, 'planlı gün ya da kayıt yok')}</div>`;
  const cards = groups.map((g) => (g.line.dayAP ? dayCard(g.line, R, t, 'u') : weekCard(g, back, t)));
  const foot = weekly ? '<p class="dip"><b>İlk 4 hafta:</b> dönemdeki (dönemde eklendiyse eklendiği) ilk 4 haftada onaylanan günlerin planlı günlere oranı. <b>Son 4 hafta:</b> son 4 haftada aynı oran. <b>Sınıf:</b> yerleşen (son 4 hafta ≥ %80), gelişen (onay oranı en az 10 yüzde puan yükseldi), desteğe ihtiyaç duyan (son 4 hafta &lt; %60 ve en az 10 yüzde puan yükselmedi), gerileyen (son 4 hafta %60–79 ve en az 10 yüzde puan düştü), değişmedi (ötekiler). <b>az veri:</b> adım dönemde 8 haftadan az izlendi ya da uçlardan birinde 10\'dan az planlı gün var; oran ve sınıf yazılmaz. <b>a / b:</b> son 4 haftada onaylanan / planlı gün.</p>' : '';
  const text = `${block(R.evaluation.length > 1 ? 'Bulgular' : 'Bulgu', R.evaluation)}${block(R.advice.length > 1 ? 'Öneriler' : 'Öneri', R.advice)}${
    block(R.stepEvaluation.length > 1 ? 'Adımlar · bulgular' : 'Adımlar · bulgu', R.stepEvaluation)}${block(R.stepAdvice.length > 1 ? 'Adımlar · öneriler' : 'Adımlar · öneri', R.stepAdvice)}`;
  const head = '<div class="kbas"><div class="kad"><h3>Rutinlere göre onay oranı</h3><div class="alt">Onaylanan adım-gün ÷ planlanan adım-gün; bütün grafikler aynı ölçekte</div></div></div>';
  return section('2', 'Rutin adımları', `<div class="kart">${head}${legend}${cards[0] ?? ''}</div>`,
    `${cards.slice(1).map((c) => `<div class="kart">${c}</div>`).join('')}<div class="kart">${text}${foot}</div>`, ekRef('Rutin adımları', R.details));
}

// "Gün" görünümünün bölüm 2'si: rutin başına gün şeridi + sayım, altında adım satırları (ikili işaret, sayı kesirle "a / b")
function routinesDaySection(R: RoutineSection, t: TrendReport, view: 'u' | 'a'): string {
  const days = t.dailyDays, hasToday = days.includes(t.today);
  const legend = `<div class="lejant">${g1Key({ v: 1 }, 'hepsi onaylandı')}${g1Key({ v: 0.5 }, 'bir kısmı')}${g1Key({ v: 0 }, 'planlı, onay yok')}${g1Key({ v: null }, 'planlı değil')}${
    hasToday ? g1Key({ v: null, today: true }, 'bugün (sayılmaz)') : ''}</div>`;
  const cards = (view === 'u' ? routineGroups(R).map((g) => g.line) : R.lines).map((l) => dayCard(l, R, t, view)).join('');
  const text = view === 'u'
    ? `${block(R.evaluation.length > 1 ? 'Bulgular' : 'Bulgu', R.evaluation)}${block(R.advice.length > 1 ? 'Öneriler' : 'Öneri', R.advice)}${
      block(R.stepEvaluation.length > 1 ? 'Adımlar · bulgular' : 'Adımlar · bulgu', R.stepEvaluation)}${block(R.stepAdvice.length > 1 ? 'Adımlar · öneriler' : 'Adımlar · öneri', R.stepAdvice)}`
    : block('Bu dönemde', R.family);
  return section('2', 'Rutin adımları', `<div class="kart"><div class="kbas"><div class="kad"><h3>Rutin başına gün gün onay</h3><div class="alt">Her sütun bir gün: onaylanan adım ÷ planlı adım. Bugün sayılmaz.</div></div></div>${legend}${cards}${text}</div>`);
}

function routinesSection(R: RoutineSection | null, t: TrendReport, view: 'u' | 'a', ekRef: (title: string, details: Detail[]) => string): string {
  if (!R) return section('2', 'Rutin adımları', '<p class="satir">Rutin yok.</p>');
  if (t.mode === 'days' && R.lines.length > 0 && R.lines.every((l) => !!l.dayAP)) return routinesDaySection(R, t, view);
  if (view === 'u') return routineGroupsSection(R, t, ekRef);
  const anyAdd = R.lines.some((l) => l.adds.length);
  const legend = `<div class="lejant">${R.lines.map((l) => `<span>${SYM.line(routineDash(l.style))} ${esc(l.title)}</span>`).join('')}${anyAdd ? `<span>${SYM.added} adım eklendi</span>` : ''}</div>`;
  const chart = R.lines.length ? `${legend}<figure class="grafik">${chartSvg(routineChart(R.lines, t.weeks, undefined, undefined, 'a'))}</figure>` : '';
  const k1 = `<div class="kart"><div class="kbas"><div class="kad"><h3>Haftalık tamamlama oranı</h3><div class="alt">O hafta planlanan adımların yüzde kaçının tamamlandığı</div></div></div>${chart}${block('Bu dönemde', R.family)}</div>`;
  const one = familyShort(t);   // §17: kısa aile raporunda adım başına tek oran
  const foot = one ? `<p class="dip">${t.n} haftada adımın planlandığı günlerin yüzde kaçında onaylandığı.</p>` : '<p class="dip"><b>İlk 4 hafta ○ · Son 4 hafta ●:</b> adımın planlandığı günlerin yüzde kaçında tamamlandığı. <b>az veri:</b> karşılaştırma için planlı gün az.</p>';
  const k2 = R.steps.length
    ? `<div class="kart"><div class="kbas"><div class="kad"><h3>Adım başına</h3><div class="alt">${one ? 'Bütün dönemin onay oranı' : 'İlk 4 hafta ○ → son 4 hafta ●'}, ölçek %0–100</div></div></div>${one ? stepBars(R.steps) : dumbbell(R.steps)}${foot}</div>`
    : '';
  return section('2', 'Rutin adımları', k1, k2, '');
}

/* ---------- Bölüm 3 · Zaman dağılımı ---------- */

const PART_HEAD = ['Sabah', 'Öğle', 'Akşam', 'Gece'];
function heatTable(T: TimeSection): string {
  const head = `<tr><th></th>${PART_HEAD.map((p) => `<th>${p}</th>`).join('')}</tr>`;
  const body = T.grid.map((row, d) => `<tr><th>${DAY_SHORT[d]}</th>${row.map((v, p) => {
    const hot = T.hot[d]?.[p];
    const bg = hot ? INK : HEAT[T.level[d]?.[p] ?? 0];
    return `<td style="background:${bg};color:${hot ? '#FFFFFF' : INK}${hot ? ';font-weight:700' : ''}">${v || ''}</td>`;   // boş hücre boş (Ek'teki "boş hücre" ile aynı)
  }).join('')}</tr>`).join('');
  const sw = (bg: string, label: string, fg = INK) => `<span><i class="sw" style="background:${bg};color:${fg}"></i>${label}</span>`;
  const legend = `<div class="lejant">${sw(HEAT[0], '&lt; 0,5×')}${sw(HEAT[1], '&lt; 1×')}${sw(HEAT[2], '&lt; 1,5×')}${sw(HEAT[3], '≥ 1,5× ortalama')}${sw(INK, 'öne çıkan: ortalamanın en az iki katı ve en az 5 olay')}</div>`;
  const avg = `<p class="dip"><b>Hücre:</b> o gün ve gün bölümünde kaydedilen olay sayısı. <b>Ortalama:</b> ${esc(T.total)} olay ÷ 28 hücre = ${esc(one(T.total / 28))}. Gün bölümleri: sabah 05–11, öğle 11–16, akşam 16–21, gece 21–05.</p>`;
  return `<table class="isi" aria-label="Gün ve gün bölümüne göre olay sayısı">${head}${body}</table>${legend}${avg}`;
}

function timeSection(T: TimeSection | null, t: TrendReport, view: 'u' | 'a', ekRef: (title: string, details: Detail[]) => string): string {
  if (!T || t.noBehaviors) return '';
  if (view === 'a') {
    const line = T.enough ? (T.family ?? T.evaluation[0] ?? '') : (T.line ?? '');
    return line ? section('3', 'Zaman dağılımı', `<div class="kart">${block('Bu dönemde', [line])}</div>`) : '';
  }
  const body = T.enough
    ? `${heatTable(T)}${block(T.evaluation.length > 1 ? 'Bulgular' : 'Bulgu', T.evaluation)}${block(T.advice.length > 1 ? 'Öneriler' : 'Öneri', T.advice)}`
    : `<p class="satir">${esc(T.line ?? '')}</p>`;
  return section('3', 'Zaman dağılımı', `<div class="kart">${body}${ekRef('Zaman dağılımı', T.details)}</div>`);
}

/* ---------- Bölüm 4 · Strateji ve tepki ---------- */

function strategySection(G: StrategySection | null, t: TrendReport, view: 'u' | 'a', child: string, ekRef: (title: string, details: Detail[]) => string): string {
  if (!G || t.noBehaviors) return '';
  if (G.line) return section('4', 'Strateji ve tepki', `<div class="kart"><p class="satir">${esc(G.line)}</p></div>`);
  const cols = view === 'u' ? 'minmax(0,1.25fr) minmax(0,1fr) 78px 44px 112px' : 'minmax(0,1.25fr) minmax(0,1fr) 78px 44px';
  const colsM = view === 'u' ? 'minmax(0,1fr) 70px 40px 96px' : 'minmax(0,1fr) 78px 44px';
  const ref = G.general === null ? null : clamp(G.general);
  const head = `<div class="row hd"><div>Strateji</div><div class="bar olcek"><span>%0</span><span>%50</span><span>%100</span></div><div class="n">Olumlu tepki payı</div><div class="n">Olay</div>${view === 'u' ? '<div></div>' : ''}</div>`;
  const rows = G.rows.map((r) => {
    const fill = r.pct === null ? '' : `<span class="dol" style="width:${clamp(r.pct).toFixed(1)}%"></span>`;
    const track = `<div class="iz"><span class="hat"></span>${fill}${ref === null ? '' : `<span class="ref" style="left:${ref.toFixed(1)}%"></span>`}</div>`;
    const tag = view === 'u' ? `<div class="not-etk">${r.tag === 'above' ? 'genelin üzerinde' : r.tag === 'below' ? 'genelin altında' : ''}</div>` : '';
    return `<div class="row${r.dim || r.pct === null ? ' dim' : ''}"><div class="ad">${esc(r.label)}</div><div class="bar">${track}</div><div class="n">${pctT(r.pct)}${view === 'u' && r.pct !== null ? `<small>${r.positive} / ${r.responded}</small>` : ''}</div><div class="n">${r.events}</div>${tag}</div>`;
  }).join('');
  const who = view === 'u' ? 'çocuğun' : `${nameCase(child, 'gen')}`;
  const foot = `<p class="dip"><b>Olumlu tepki payı:</b> ${esc(who)} tepkisinin 4 (iyi) ya da 5 (çok iyi) işaretlendiği olayların, o satırda tepkisi işaretlenen olaylara oranı${view === 'u' ? '; altında olumlu / tepkisi işaretli olay' : ''}. <b>Olay:</b> stratejinin uygulandığı olay sayısı. <b>Kesikli çizgi:</b> bütün olaylarda olumlu tepki payı${ref === null ? '' : ` (${pctT(G.general)})`}. <b>—:</b> 5 olaydan az, oran yazılmaz.</p>`;
  const list = `<div class="lst" style="--c:${cols};--m:${colsM}">${head}${rows}</div>`;
  const body = view === 'u'
    ? `${block(G.evaluation.length > 1 ? 'Bulgular' : 'Bulgu', G.evaluation)}${block(G.advice.length > 1 ? 'Öneriler' : 'Öneri', G.advice)}${ekRef(`Strateji ve tepki · ${G.behaviorTitle}`, G.details)}`
    : block('Bu dönemde', G.family ? [G.family] : []);
  return section('4', 'Strateji ve tepki', `<div class="kart"><div class="kbas"><div class="kad"><h3>${esc(G.behaviorTitle)}</h3><div class="alt">Ebeveynin uyguladığı strateji ve çocuğun tepkisi</div></div></div>${list}${foot}${body}</div>`);
}

/* ---------- Bölüm 4b · Veri kiti (Aşama 2, yalnız uzman) ---------- */

const md = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
function kitBar(pct: number | null, ref: number | null, soft = false): string {
  const fill = pct === null ? '' : `<span class="dol${soft ? ' yum' : ''}" style="width:${clamp(pct).toFixed(1)}%"></span>`;
  return `<div class="iz"><span class="hat"></span>${fill}${ref === null ? '' : `<span class="ref" style="left:${clamp(ref).toFixed(1)}%"></span>`}</div>`;
}
function kitSection(K: KitSection, ekRef: (title: string, details: Detail[]) => string): string {
  const parts: string[] = [];
  const cols = 'minmax(0,1.25fr) minmax(0,1fr) 78px 44px', colsM = 'minmax(0,1fr) 78px 44px';
  const card = (title: string, sub: string, inner: string) => `<div class="kart"><div class="kbas"><div class="kad"><h3>${esc(title)}</h3><div class="alt">${esc(sub)}</div></div></div>${inner}</div>`;
  const bodyOf = (p: { evaluation: string[]; advice: string[]; details: Detail[] }, ek: string) =>
    `${block(p.evaluation.length > 1 ? 'Bulgular' : 'Bulgu', p.evaluation)}${block(p.advice.length > 1 ? 'Öneriler' : 'Öneri', p.advice)}${ekRef(ek, p.details)}`;
  const T = K.triggers;
  if (T) {
    const inner = T.line ? `<p class="satir">${esc(T.line)}</p>` : `<div class="lst" style="--c:${cols};--m:${colsM}"><div class="row hd"><div>Tetikleyici</div><div class="bar olcek"><span>%0</span><span>%50</span><span>%100</span></div><div class="n">Olayların payı</div><div class="n">Olay</div></div>${
      T.rows.map((r) => `<div class="row${r.dim ? ' dim' : ''}"><div class="ad">${esc(r.label)}</div><div class="bar">${kitBar(r.pct, null)}</div><div class="n">${pctT(r.pct)}</div><div class="n">${r.events}</div></div>`).join('')}</div><p class="dip">${md(T.foot)}</p>${bodyOf(T, `Veri kiti · tetikleyici · ${K.behaviorTitle}`)}`;
    parts.push(card('Tetikleyici: davranıştan hemen önce ne oldu?', K.behaviorTitle, inner));
  }
  const C = K.consequence;
  if (C) {
    const inner = C.line ? `<p class="satir">${esc(C.line)}</p>` : `<div class="lst" style="--c:${cols};--m:${colsM}"><div class="row hd"><div>Sonuç</div><div class="bar olcek"><span>%0</span><span>%50</span><span>%100</span></div><div class="n">Öncesi</div><div class="n">Sonrası</div></div>${
      C.rows.map((r) => `<div class="row${r.dim ? ' dim' : ''}"><div class="ad">${esc(r.label)}</div><div class="bar">${kitBar(r.a, null, true)}${kitBar(r.b, null)}</div><div class="n">${pctT(r.a)}</div><div class="n">${pctT(r.b)}</div></div>`).join('')}</div><p class="dip">Açık çubuk: müdahaleden önce (${C.na} olay); koyu çubuk: sonra (${C.nb} olay). ${md(C.foot)}</p>${bodyOf(C, `Veri kiti · sonuç · ${K.behaviorTitle}`)}`;
    parts.push(card('Sonuç: davranıştan hemen sonra ne oldu?', `${K.behaviorTitle} · müdahale: ${C.phase || '—'} · yalnız uzman`, inner));
  }
  const S = K.states;
  if (S) {
    const ref = S.general;
    const colsS = 'minmax(0,1.25fr) minmax(0,1fr) 78px 44px 112px', colsSM = 'minmax(0,1fr) 70px 40px 96px';
    const rows = S.groups.map((g) => `<div class="row grp-r"><div class="ad"><b>${esc(g.label)} · bütün olaylar</b></div><div class="bar">${kitBar(g.pct, ref)}</div><div class="n">${pctT(g.pct)}</div><div class="n">${g.events}</div><div></div></div>${
      g.rows.map((r) => `<div class="row${r.rest ? ' dim' : ''}"><div class="ad girinti">${esc(r.label)}</div><div class="bar">${r.rest ? '' : kitBar(r.pct, ref)}</div><div class="n">${pctT(r.pct)}</div><div class="n">${r.events}</div><div class="not-etk">${r.tag === 'above' ? 'genelin üzerinde' : r.tag === 'below' ? 'genelin altında' : ''}</div></div>`).join('')}`).join('');
    const inner = S.line ? `<p class="satir">${esc(S.line)}</p>` : `<p class="satir">${esc(S.caption)}</p><div class="lst" style="--c:${colsS};--m:${colsSM}"><div class="row hd"><div>Durum · strateji</div><div class="bar olcek"><span>%0</span><span>%50</span><span>%100</span></div><div class="n">Olumlu tepki payı</div><div class="n">Olay</div><div></div></div>${rows}</div>${
      S.others.length ? `<p class="satir">Öteki durumlar (${esc(S.others.join(', '))}) hiçbir stratejide 5 olaya ulaşmadı; sayıları Ayrıntı tablosunda.</p>` : ''}<p class="dip">${md(S.foot)}</p>${bodyOf(S, `Veri kiti · durum başına strateji · ${K.behaviorTitle}`)}`;
    parts.push(card('Hangi durumda hangi strateji?', K.behaviorTitle, inner));
  }
  if (!parts.length) return '';
  return section('4b', 'Veri kiti: hangi tetikleyici, hangi strateji?', parts[0], parts.slice(1).join(''));
}

/* ---------- R2 · Seans öncesi hazırlık ---------- */

function prepTable(p: PrepReport, foot: string): string {
  const cols = '26px minmax(0,1fr) 84px 84px 204px', colsM = '26px minmax(0,1fr) 70px 70px';
  const row = (r: PrepRow) => `<div class="row"><div class="n">${r.n ?? ''}</div><div class="ad">${esc(r.label)}</div><div class="n">${esc(r.now)}</div><div class="n">${esc(r.prev)}</div><div class="yon">${chip(r.tag)}</div></div>`;
  const grp = (title: string) => `<div class="row grp"><div>${esc(title)}</div></div>`;
  const head = `<div class="row hd"><div class="n">#</div><div>Ölçüm</div><div class="n">Son ${p.days} gün</div><div class="n">Önceki ${p.days} gün</div><div class="yon">Yön</div></div>`;
  const body = `${p.rows.length ? `${grp('Bakılacak konular')}${p.rows.map(row).join('')}` : ''}${p.others.length ? `${grp('Öteki hedef davranışlar ve rutinler')}${p.others.map(row).join('')}` : ''}`;
  return `<div class="lst durum" style="--c:${cols};--m:${colsM}">${head}${body}</div>${foot ? `<p class="dip">${esc(foot)}</p>` : ''}`;
}

function prepBody(p: PrepReport, kicker: string): string {
  // Başlık (§4.1): "Seans › Hazırlık · {tarih, saat} · dönem: …"; dönem cümlesi notun başında, dipnotta tekrarlanmaz
  const m = p.note.match(/^Dönem: ([\s\S]+?)\.\s+([\s\S]*)$/);
  const per = m ? m[1] : `son ${p.days} gün, önceki ${p.days} günle`;
  const foot = m ? m[2] : p.note;
  const head = `<header class="bas"><div class="kicker">${esc(kicker)}</div><h1>Seans öncesi hazırlık</h1><p class="meta">Seans › ${esc(p.title)} · dönem: ${esc(per)}</p><p class="meta">${esc(rangeText(p.start, p.end))} · karşılaştırma ${esc(rangeText(p.prevStart, p.prevEnd))}</p></header>`;
  // Üç sabit blok (§4.2–4.4): Bak · Sor · Hatırla; ardından tam durum tablosu ve sayımlar
  const cls = (g: boolean | null) => (g === true ? ' class="iyi"' : g === false ? ' class="kotu"' : '');
  const bak = section('', `Bak · son ${p.days} gün`, p.look.length
    ? `<table class="bak"><tbody>${p.look.map((l) => `<tr><td>${l.topic ? `<b>${esc(l.name)}</b>` : esc(l.name)}</td><td class="n">${esc(l.value)}</td><td${cls(l.good)}>${esc(l.change)}</td></tr>`).join('')}</tbody></table>`
    : `<p>${p.empty ? 'Son seanstan bu yana kayıt yok.' : 'Bu dönemde öne çıkan konu yok.'}</p>`);
  const sor = section('', 'Sor · bu seansta', p.ask.length
    ? `<ol class="sor">${p.ask.map((x) => `<li>${esc(x.text)}<div class="alt">Seanstan sonra: ${esc(x.after)}</div></li>`).join('')}</ol>`
    : `<p>${p.empty ? 'Kayıt olmadığı için soru yok.' : 'Bu dönemde öne çıkan konu yok.'}</p>`);
  const table = p.rows.length || p.others.length ? section('', 'Durum tablosu', prepTable(p, foot)) : '';
  const rem = section('', 'Hatırla', p.reminders.length
    ? `<ul class="hat-l">${p.reminders.map((r) => `<li>${esc(r.text)}${r.private ? ' <span class="ozel">yalnız sen</span>' : ''}</li>`).join('')}</ul>`
    : '<p>Hatırlatıcı yok.</p>');
  const det = p.details.length ? section('', 'Sayımlar', `<div class="ayr kutu">${paras(p.details)}</div>`) : '';
  return `<div class="r2">${head}${bak}${sor}${rem}${table}${det}<footer class="altb">${esc(p.footer)}</footer></div>`;
}

export function buildPrepHtml(p: PrepReport, child?: string): string {
  return prepBody(p, `Rapor 2${child ? ` · ${child}` : ''} · yalnız uzman`);
}

export function buildPrepDocument(p: PrepReport, title: string, child?: string): string {
  return doc(title, buildPrepHtml(p, child));
}

/* ---------- Belge ---------- */

const CSS = `
@page{size:A4;margin:14mm 13mm 16mm}
:root{color-scheme:light}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
html,body{background:#FFFFFF}
body{margin:0;color:#0F1B3D;font:10pt/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;font-variant-numeric:tabular-nums;-webkit-text-size-adjust:100%}
@media screen{body{max-width:820px;margin:0 auto;padding:24px 20px 40px}}
h1{font-size:18pt;line-height:1.2;margin:0 0 4px;letter-spacing:-.2px}
h2{font-size:13pt;margin:20px 0 8px;padding-bottom:4px;border-bottom:1px solid #E8EAEF}
h2 .no{display:inline-block;min-width:18px;color:#5A6274;font-weight:600}
h3{font-size:11pt;margin:0;line-height:1.3}
h4{font-size:10pt;margin:8px 0 3px}
p{margin:0 0 4px}
ul{margin:0 0 4px;padding-left:18px}
li{margin:0 0 3px}
.kicker{font-size:8.5pt;color:#5A6274;letter-spacing:.3px;margin-bottom:3px}
.meta{color:#5A6274;margin:0 0 2px}
.meta b{color:#0F1B3D}
.bas{margin-bottom:10px}
.lbl{font-weight:700;font-size:9pt;margin:7px 0 2px;color:#0F1B3D}
.tanim{font-size:9pt;color:#2F3850;margin:0 0 6px}
.kart{border:1px solid #E8EAEF;border-radius:10px;padding:10px 12px;margin:0 0 10px;background:#FFFFFF}
.kbas{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:6px}
.kad{min-width:0}
.alt{color:#5A6274;font-size:9pt;margin-top:2px}
.tur{white-space:nowrap;margin-left:10px}
.etiket{display:inline-block;padding:2px 9px;border-radius:999px;font-size:9pt;font-weight:600;white-space:nowrap}
.lst.durum .yon .etiket{white-space:normal;border-radius:10px}
.rozet{display:inline-block;padding:2px 8px;border-radius:6px;background:#EEEDF3;color:#4A4670;font-size:9pt;margin:0 4px 4px 0}
.rozet.uyari{background:#F6EBD9;color:#7A5600}
.ozet{border:1px solid #E8EAEF;border-left:3px solid #0F1B3D;border-radius:8px;padding:8px 12px 6px;margin:0 0 8px}
.ozet .lbl{margin-top:0}
table.bak{width:100%;border-collapse:collapse}
table.bak td{padding:4px 8px 4px 0;border-top:1px solid #E8EAEF;vertical-align:top}
table.bak tr:first-child td{border-top:0}
table.bak td.n{white-space:nowrap;font-weight:700}
table.bak td.iyi{color:#2F7D4A;font-weight:600}
table.bak td.kotu{color:#7A5600;font-weight:600}
ol.sor{margin:0;padding-left:18px}
ul.hat-l{margin:0;padding:7px 10px 7px 26px;background:#FBF6EA;border-radius:6px}
ul.hat-l li{margin:0 0 3px}
ol.sor li{margin:0 0 5px}
.ozet table.dg{width:100%;border-collapse:collapse;margin:2px 0 4px}
.ozet table.dg th{width:74px;text-align:left;vertical-align:top;font-size:8.5pt;color:#5A6172;font-weight:700;padding:3px 8px 3px 0;border-top:1px solid #E8EAEF}
.ozet table.dg td{vertical-align:top;padding:3px 0;border-top:1px solid #E8EAEF}
.ozet table.dg tr:first-child th,.ozet table.dg tr:first-child td{border-top:0}
.ozet table.dg b{font-weight:600;color:#0F1B3D}
.ozet table.dg tr.sn th,.ozet table.dg tr.sn td{background:#EEF1FA;padding:5px 0}
.ozet table.dg tr.sn th{box-shadow:-6px 0 0 #EEF1FA;padding-right:8px}
.ozet table.dg tr.sn td{box-shadow:6px 0 0 #EEF1FA}
.ozet table.dg tr.sn th{color:#0F1B3D}
figure{margin:4px 0 6px}
figure svg{display:block;width:100%;max-width:600px;height:auto}
.lejant{display:flex;flex-wrap:wrap;gap:3px 14px;color:#5A6274;font-size:8.5pt;margin:2px 0 6px}
.lejant span{display:inline-flex;align-items:center;gap:5px}
.sw{display:inline-block;width:14px;height:10px;border-radius:2px;border:1px solid #E1E0EB}
.dip{color:#5A6274;font-size:8.5pt;margin:6px 0 2px}
.dip b{color:#4A4670}
.satir{color:#5A6274;margin:0 0 4px}
.sayim{color:#5A6274;font-size:9.5pt;margin:4px 0 6px}.sayim b{color:#16113A}
svg.hd1,svg.g1{display:block;max-width:100%;height:auto}
.g1k{margin:10px 0 12px;break-inside:avoid;page-break-inside:avoid}.g1k h4{margin:0;font-size:10.5pt}.g1k .alt{margin-bottom:5px}
.g1l{margin-top:6px}
.g1r{display:grid;grid-template-columns:minmax(0,1fr) auto 124px;column-gap:12px;align-items:center;padding:4px 0;border-bottom:1px solid #EEF0F4}
.g1r.hd{font-size:8.5pt;color:#5A6274;font-weight:600;border-bottom:1px solid #D9DCE3}
.g1r .n small{display:block;color:#5A6274;font-size:8pt;font-weight:400;white-space:nowrap}.g1r .ad small{display:block;color:#5A6274;font-size:8.5pt}.rg{margin:2px 0 4px}.rgb{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:4px}.rgb span{font-weight:400;color:#5A6274;font-size:9pt}.rgb .n{white-space:nowrap;font-variant-numeric:tabular-nums}
.g1r .n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.lejant svg{vertical-align:-3px}
.ekref{margin-top:7px;padding-top:5px;border-top:1px dashed #E1E0EB;font-size:9pt;color:#5A6274}
.lst{margin:4px 0 2px}
.lst .row{display:grid;grid-template-columns:var(--c);column-gap:10px;align-items:center;padding:4px 0;border-bottom:1px solid #EEF0F4}
.lst .hd{font-size:8.5pt;color:#5A6274;font-weight:600;align-items:end;border-bottom:1px solid #D9DCE3}
.lst .grp{display:block;font-weight:700;font-size:9pt;padding-top:8px;border-bottom:1px solid #D9DCE3}
.lst .n{text-align:right;white-space:nowrap}
.lst .hd .n{white-space:normal}
.lst .n small{display:block;color:#5A6274;font-size:8pt}
.lst .dim{color:#9AA0AE}
.lst .ad small{display:block;color:#8A91A3;font-size:8.5pt}
.not-etk{font-size:8.5pt;color:#4A4670}
.olcek{display:flex;justify-content:space-between}
.iz{position:relative;height:14px}
.iz .hat{position:absolute;left:0;right:0;top:6px;height:2px;background:#E8EAEF}
.iz .dol{position:absolute;left:0;top:3px;height:8px;border-radius:2px;background:#4A4670}
.iz .dol.yum{background:#C9C7DA}
.lst .grp-r{border-top:1px solid #D9DCE3}
.lst .girinti{padding-left:12px}
.iz .ref{position:absolute;top:0;bottom:0;width:0;border-left:1.5px dashed #16113A}
.iz .ara{position:absolute;top:6px;height:2px;background:#4A4670}
.iz .o,.iz .d{position:absolute;top:2px;width:10px;height:10px;margin-left:-5px;border-radius:50%;border:1.6px solid #4A4670}
.iz .o{background:#FFFFFF}
.iz .d{background:#16113A;border-color:#16113A}
.iz .az{position:absolute;left:0;top:0;font-size:8.5pt;color:#8A91A3;background:#FFFFFF;padding-right:6px;line-height:14px}
table{border-collapse:collapse;width:100%}
th,td{padding:3px 5px;border-bottom:1px solid #EEF0F4;text-align:left;vertical-align:top}
th{font-size:8.5pt;color:#5A6274;font-weight:600}
td.n,th.n{text-align:right;white-space:nowrap}
table.sik{table-layout:fixed}
table.sik th,table.sik td{font-size:8pt;padding:2px 3px}
table.isi{width:auto;margin:2px 0 6px}
table.isi th{text-align:center;border:0;padding:2px 6px}
table.isi tr th:first-child{text-align:left;padding-left:0}
table.isi td{width:64px;text-align:center;padding:4px;border:2px solid #FFFFFF}
.ozel{display:inline-block;padding:0 6px;border-radius:999px;background:#F6EBD9;color:#7A5600;font-size:8.5pt;font-weight:600}
.ref{color:#5A6274;font-size:9pt}
.ayr{margin:0 0 8px}
.ayr p{color:#2F3850}
.kutu{background:#F5F6F8;border-radius:8px;padding:8px 12px}
.yorum .cizgi{height:24px;border-bottom:1px solid #C9CCD6}
.yorum .onay{margin-top:12px}
.not{white-space:pre-wrap}
footer.altb{margin-top:16px;padding:9px 12px;background:#F5F6F8;border-radius:8px;color:#5A6274;font-size:9pt}
.ekler h2{margin-top:0}
.ek{margin:0 0 14px}
.ek h3{margin:0 0 4px;padding-bottom:3px;border-bottom:1px solid #E8EAEF}
.yeni{break-before:page;page-break-before:always}
.kbas,.ust{break-after:avoid;page-break-after:avoid}
.ekref{break-before:avoid;page-break-before:avoid}
table.plan{margin:2px 0 0}
table.plan th,table.plan td{padding:3px 6px;font-size:8.8pt;line-height:1.36}
table.hdf th,table.hdf td{padding:6px;font-size:9pt;text-align:left;vertical-align:top}
table.say th,table.say td{padding:5px 6px;font-size:9pt}
table.plan td b{display:block}
table.plan .no{width:18px;font-weight:700;color:#0F1B3D}
table.plan .dyn{color:#5A6274}
table.say th:not(:first-child),table.say td:not(:first-child){text-align:right}
table.say caption{caption-side:top;text-align:left;font-weight:700;font-size:9.5pt;padding:4px 0 2px}
.say td:not(:first-child){white-space:nowrap}
.kim{border-collapse:collapse;width:auto;margin:4px 0 0}
.kim th{width:92px;padding:1px 8px 1px 0;border:0;font-weight:600;font-size:9pt}
.kim td{padding:1px 0;border:0;font-size:9pt;color:#2F3850}
ol.kay{margin:0;padding-left:0;list-style:none;font-size:8.5pt;color:#2F3850}
.yontem li{font-size:9pt;color:#2F3850}
tr,li,.lst .row,.kbas,.lejant{break-inside:avoid;page-break-inside:avoid}
.keep,.kart,.kart.tek .ust,.ozet,figure,.blok,.yorum,table,.ayr,footer.altb{break-inside:avoid;page-break-inside:avoid}
p{orphans:3;widows:3;break-inside:avoid;page-break-inside:avoid}
h1,h2,h3,h4,.lbl,.lejant{break-after:avoid;page-break-after:avoid}
@media screen and (max-width:560px){
  body{padding:16px 16px 32px}
  .lst .row{grid-template-columns:var(--m)}
  .lst .bar{order:9;grid-column:1/-1;margin-top:3px}
  .lst.durum .yon{order:9;grid-column:2/-1;margin-top:2px}
  .kbas{flex-wrap:wrap}
  table.sik{display:block;overflow-x:auto}
}
`;

// Sayfa altı kimliği (Chrome ve iOS 18+ Safari kenar kutularını basar; desteklemeyen yazıcıda yalnız görünmez): sayfa tek başına
// elden ele geçtiğinde kimin, hangi dönemin raporu olduğu bilinsin. Metin CSS dizgesine girer: harf, rakam ve düz noktalama kalır.
function pageFoot(text: string): string {
  const safe = text.replace(/[^\p{L}\p{N} .,·–-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
  const box = 'font:8pt -apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#5A6274';
  return `@page{@bottom-left{content:"${safe}";${box}}@bottom-right{content:counter(page) " / " counter(pages);${box}}}`;
}

export function doc(title: string, body: string, foot = ''): string {
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(title)}</title><style>${CSS}${foot ? pageFoot(foot) : ''}</style></head><body>${body}</body></html>`;
}

/* ---------- R1 ---------- */

export function buildTrendHtml(t: TrendReport, o: TrendHtmlOptions): string {
  const view = o.view;
  const eks: Ek[] = [];
  // Ayrıntı kutusu basılmaz; yerinde ek numarası, içerik sonda (Y3). Numara rapordaki sırayla verilir.
  const ekRef = (title: string, details: Detail[]) => {
    if (view !== 'u' || !details.length || t.mode === 'days') return '';   // "Gün" görünümünde Ayrıntı yok (ekrandaki gibi)
    const n = eks.length + 1;
    eks.push({ n, title, details });
    return `<div class="ekref">Ayrıntı ekte · Ek ${n}</div>`;
  };

  const who = `<b>${esc(o.child)}</b>${o.age ? ` · ${esc(o.age)}` : ''}`;
  const head = `<header class="bas">${view === 'u' ? '<div class="kicker">Rapor 1 · uzman görünümü</div>' : ''}<h1>${esc(t.title)}</h1>`
    + `<p class="meta">${who} · ${esc(t.period)}</p>`
    + `<p class="meta">Hazırlandı: ${esc(longDate(o.prepared))}${o.clinician ? ` · ${esc(o.clinician)}` : ''}</p>${view === 'u' ? `<table class="kim"><tr><th>Veri kaynağı</th><td>Ebeveynin evde, Leikki uygulamasında tuttuğu kayıtlar; klinik gözlem ve ölçek içermez.</td></tr><tr><th>Karşılaştırma</th><td>${
      !hasComparison(t) && !routineComparison(t) ? 'Yok: kayıt kısa, ilk sayımlar verilir.' : 'Çocuğun kendi önceki haftalarıyla; norm ya da yaş grubu karşılaştırması yok.'}</td></tr></table>` : ''}</header>`;

  // Eylem planı (rapor.md §14): ilk sayfa tek başına yeter; özetin "Seansta" satırının yerine geçer
  const plan = view === 'u' ? actionPlan(t) : [];
  const planHtml = plan.length ? `<section class="bol"><div class="keep"><h2>Eylem planı</h2><table class="plan"><tr><th></th><th style="width:33%">Konu ve dayanak</th><th style="width:37%">Ne yapılacak</th><th>Ne zaman, neye bakılacak</th></tr>${
    plan.map((p, i) => `<tr><td class="no">${i + 1}</td><td><b>${esc(p.topic)}</b><span class="dyn">${esc(p.basis)}</span></td><td>${esc(p.action)}<div class="dyn">${esc(p.who)}</div></td><td><b>${esc(longDate(p.on))}</b>${esc(p.check)}</td></tr>`).join('')}</table></div></section>` : '';
  const tables = view === 'u' ? numberTables(t) : [];
  const numbers = tables.length ? `<section class="bol">${tables.map((x, i) => keep(`${i ? '' : '<h2>Sayısal özet</h2>'}<table class="say"><caption>${esc(x.title)}</caption><tr>${x.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>${
    x.rows.map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table>${x.note ? `<p class="dip">${esc(x.note)}</p>` : ''}`)).join('')}</section>` : '';

  const adequacy = view === 'u'
    ? `<div class="blok yeterlilik"><div class="lbl">Kayıt yeterliliği</div><div>${t.adequacy.badges.map((b) => `<span class="rozet">${esc(b)}</span>`).join('')}${
      t.adequacy.warnings.map((w) => `<span class="rozet uyari">${esc(w)}</span>`).join('')}</div></div>`
    : '';
  const summary = view === 'u'
    ? (t.digest.length ? `<div class="ozet"><div class="lbl">Özet ve öneriler · son ${t.mode === 'days' ? `${doneDays(t.dailyDays, t.today)} gün` : `${t.n} hafta`}</div><table class="dg">${t.digest.filter((r) => r.key !== 'session' || !plan.length).map((r) =>
      `<tr${r.key === 'session' ? ' class="sn"' : ''}><th>${esc(r.label)}</th><td>${r.parts.map((x) => (x.section ? `<b>${esc(x.text)}</b>` : esc(x.text))).join('')}</td></tr>`).join('')}</table></div>` : '')
    : (t.family.length ? `<div class="ozet"><div class="lbl">Kısaca</div><ul>${t.family.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '');

  const s1 = behaviorsSection(t, view, ekRef);
  const s2 = routinesSection(t.routines, t, view, ekRef);
  const s3 = o.partial || (view === 'a' && familyShort(t) && !t.time?.family) ? '' : timeSection(t.time, t, view, ekRef);
  const s4 = o.partial || (view === 'a' && familyShort(t)) ? '' : strategySection(t.strategy, t, view, o.child, ekRef);
  const s4b = !o.partial && view === 'u' && t.strategy?.kit ? kitSection(t.strategy.kit, ekRef) : '';
  const part = o.partial ? '<p class="sayim"><b>Verisi 4 haftadan az olan konular</b></p>' : '';

  // Sayısal hedefler (rapor.md §15): yalnız uzman; hedef yoksa görünmez
  const goals = view === 'u' ? targetRows(t) : [];
  const goalHtml = goals.length ? `<section class="bol"><div class="keep"><h2>Sayısal hedefler</h2><table class="hdf"><tr>${TARGET_COLUMNS.map((x) => `<th>${esc(x)}</th>`).join('')}</tr>${
    goals.map((g) => `<tr><td><b>${esc(g.topic.title)}</b></td><td>${esc(g.start)}</td><td>${esc(g.now)}</td><td>${esc(g.goal)}</td><td>${esc(reviewText(g))}</td><td><b>${esc(statusText(g))}</b></td></tr>`).join('')
  }</table><p class="dip">${esc(TARGET_NOTE)}</p></div></section>` : '';

  let closing = '';
  if (view === 'u') {
    const own = (o.clinicianNote ?? '').trim();
    closing = `<section class="bol yorum"><h2>Uzman yorumu</h2>${own ? `<p class="not">${esc(Array.from(own).slice(0, 3000).join(''))}</p>` : '<div class="cizgi"></div>'.repeat(5)}<p class="onay">Seans gözlemim kayıtlarla ☐ örtüşüyor ☐ örtüşmüyor</p></section>`;
  } else {
    const note = (o.familyNote ?? '').trim();
    if (note) closing += section('', 'Uzmanınızın notu', `<div class="kart"><p class="not">${esc(Array.from(note).slice(0, 2000).join(''))}</p></div>`);
  }
  const footer = `<footer class="altb">${esc(view === 'u' ? t.footer.u : t.footer.a)}</footer>`;

  const annex = view === 'u' && eks.length
    ? `<section class="ekler yeni"><h2>Ekler · Ayrıntılar</h2><p class="dip">Hafta numaraları: ${esc(t.weeks.map((w, k) => `${k + 1}: ${w.label}`).join(', '))}.</p>${
      eks.map((e) => `<div class="ek">${keep(`<h3>Ek ${e.n} · ${esc(e.title)}</h3>${e.details.slice(0, 1).map(detailHtml).join('')}`)}${e.details.slice(1).map(detailHtml).join('')}</div>`).join('')}</section>`
    : '';
  // Ölçüm, yöntem ve kaynaklar: yalnız uzman baskısında, tek yerde, en sonda (bölüm başına "Yöntem / Dayanak" satırı yok, 2 Aralık 2026)
  const refs = refsFor(t).map(({ n, r }) => `<li>[${n}] ${esc(r)}</li>`);
  const method = view === 'u' ? `<section class="yontem">${
    methodNotes(t).map((b, i) => keep(`${i ? '' : '<h2>Ölçüm, yöntem ve kaynaklar</h2>'}<h4>${esc(b.title)}</h4><ul>${b.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`)).join('')}${keep(`<h4>Kaynaklar</h4><ol class="kay">${refs.slice(0, 2).join('')}</ol>`)}<ol class="kay">${refs.slice(2).join('')}</ol></section>` : '';
  const r2 = view === 'u' && o.prep ? `<div class="yeni">${buildPrepHtml(o.prep, o.child)}</div>` : '';

  return doc(`${t.title} – ${o.child}`, `${head}${part}${adequacy}${summary}${planHtml}${numbers}${s1}${s2}${s3}${s4}${s4b}${goalHtml}${closing}${footer}${annex}${method}${r2}`,
    `${o.child} · ${t.title} · ${t.period}`);
}
