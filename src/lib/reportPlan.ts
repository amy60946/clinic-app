// Rapor standardı katmanı (ortak sozlesme/rapor.md §14, 22 Aralık 2026; araştırma docs/arastirma/rapor-literatur-2026-12.md):
// eylem planı, sayısal özet ve baskının sonundaki ölçüm / yöntem / kaynak notları. TrendReport'tan kuralla kurulur; yeni veri
// okumaz, yapay zekâ yok. Yalnız uzman görünümünde. Saf; testi tests/reportPlan.test.mjs.
import { addDays, isoDow } from './metrics.ts';
import { nap, median, type BehaviorCard, type TrendReport } from './trendCore.ts';
import { targetRows } from './reportTargets.ts';
import { andList, cap, cnt, half, longDate, numCase, poss, q, roundHalfUp, routineNom } from './trendText.ts';
import { lowerTr } from './trCase.ts';

/* ---------- NAP güven aralığı ---------- */

// Newcombe (2006) yöntem 5, SingleCaseES calc_NAP ile aynı denklem: θ için kök. Haftaların bağımsız olduğunu varsayar.
export function napCI(A: number[], B: number[], downGood: boolean, z = 1.959964): [number, number] | null {
  const v = nap(A, B, downGood);
  if (v === null) return null;
  const N = v / 100, m = A.length, n = B.length, h = (m + n) / 2 - 1;
  const f = (x: number) => m * n * (N - x) ** 2 * (2 - x) * (1 + x) - z * z * x * (1 - x) * (2 + h + (1 + 2 * h) * x * (1 - x));
  const root = (lo: number, hi: number) => {
    const s = Math.sign(f(lo));
    for (let i = 0; i < 60; i++) { const c = (lo + hi) / 2; if (Math.sign(f(c)) === s) lo = c; else hi = c; }
    return (lo + hi) / 2;
  };
  return [N > 0 ? root(0, N) * 100 : 0, N < 1 ? root(N, 1) * 100 : 100];
}

/* ---------- Ortak ---------- */

const unitOf = (c: BehaviorCard) => (c.main === 'duration' ? 'dk' : 'olay');
// Haftalık ortancanın değişimi iki ucuyla: "Haftalık ortanca 13'ten 4 olaya düştü", "12'den 5 dakikaya kısaldı"
const ortanca = (c: BehaviorCard) => {
  const m0 = median(c.compared!.a), m1 = median(c.compared!.b), dur = c.main === 'duration';
  if (half(m0) === half(m1)) return `Haftalık ortanca ${half(m0)} ${dur ? 'dakikada' : 'olayda'} kaldı`;
  return `Haftalık ortanca ${numCase(half(m0), 'abl')} ${half(m1)} ${dur ? 'dakikaya' : 'olaya'} ${m1 < m0 ? (dur ? 'kısaldı' : 'düştü') : (dur ? 'uzadı' : 'çıktı')}`;
};
const rng = (xs: number[]) => { const lo = Math.min(...xs), hi = Math.max(...xs); return lo === hi ? half(lo) : `${half(lo)}–${half(hi)}`; };
const span = (xs: number[]) => `${half(Math.min(...xs))}–${half(Math.max(...xs))}`;
const pct = (x: number) => `%${roundHalfUp(x)}`;
const strong = (c: BehaviorCard) => c.compared && c.compared.a.length > 0 && c.compared.b.length > 0;
const rName = (title: string) => (title === 'Rutin dışı adımlar' ? title : cap(routineNom(title)));

// Kısa görünümün gün değerleri (raporun dönemi; bugün hariç); null = kayıt yok
export function dayValues(c: BehaviorCard, today: string): (number | null)[] {
  const d = c.daily;
  return d ? [...d.days.map((day, k) => (day === today ? undefined : d.values[k])).filter((v): v is number | null => v !== undefined)] : [];
}

/* ---------- Eylem planı ---------- */

export type PlanRow = {
  kind: 'bad' | 'support' | 'watch' | 'few' | 'record' | 'good';
  topic: string; section: 1 | 2 | 4;
  basis: string;     // dayanak: hangi sayı bunu gerektiriyor
  action: string;    // ne yapılacak
  who: string;       // kim, nerede
  on: string;        // yeniden bakılacak gün (YYYY-MM-DD)
  check: string;     // o gün neye bakılacak, ölçüt
  ref?: string;      // satır tek bir hedef davranışa, rutine ya da adıma aitse kimliği (sayısal hedefin günü buradan bağlanır)
};
export const PLAN_MAX = 6;

// Sayısal hedef varsa o konunun satırı uzmanın gününü ve hedefini taşır (rapor.md §15); günü geçmiş hedefte planın kendi günü kalır, hedef cümlesi durur
export function actionPlan(t: TrendReport): PlanRow[] {
  const goals = targetRows(t).filter((x) => x.status !== 'stale');
  return planRows(t).map((p) => {
    const g = p.ref ? goals.find((x) => x.topic.id === p.ref) : undefined;
    return g ? { ...p, on: g.target.review_on >= t.today ? g.target.review_on : p.on, check: `Hedef: ${lowerTr(g.goal.charAt(0))}${g.goal.slice(1)}. ${p.check}` } : p;
  });
}

function planRows(t: TrendReport): PlanRow[] {
  const in4 = addDays(t.today, 28), in3 = addDays(t.today, 21), in2 = addDays(t.today, 14);
  const bad: PlanRow[] = [], support: PlanRow[] = [], watch: PlanRow[] = [], few: PlanRow[] = [], record: PlanRow[] = [], good: PlanRow[] = [];

  for (const c of t.behaviors) {
    const u = unitOf(c), change = c.downGood ? 'artış' : 'azalma';
    if (c.result === 'bad' && strong(c)) {
      const r4 = c.r4 && c.r4.side === (c.downGood ? 'above' : 'below') ? c.r4 : null;
      const vals = c.values.map((v, k) => (v === null ? -1 : k)).filter((k) => k >= 0);
      const rec4 = vals.length >= 4 && vals[vals.length - 4] !== c.values.length - 4 ? 'kayıtlı ' : '';
      const last4 = c.values.filter((v): v is number => v !== null).slice(-4);
      const since = r4?.since ?? null;
      const from = since ? t.weeks[since - 1]?.start : null;
      bad.push({ kind: 'bad', topic: c.title, ref: c.id, section: 1,
        basis: r4 && c.band ? `Haftalık değer ilk 4 ${c.bandRec ? 'kayıtlı ' : ''}haftada ${rng([...c.band])}, son 4 ${rec4}haftada ${rng(last4)} ${u}.`
          : `${ortanca(c)}.`,
        action: `${from ? `${cap(change)} ${longDate(from)} haftasında başladı: o` : 'O'} dönemde evde neyin değiştiğini aileyle çıkarın.${
          !c.logging ? ' Ebeveyn kaydını açın.' : !c.kinds.includes('abc') ? ' Olayın öncesini ve sonrasını görmek için ABC kaydını açın.' : ' ABC kayıtlarında olayın hemen öncesine birlikte bakın.'}`,
        who: 'Uzman ve aile, seansta', on: in4,
        check: c.band ? `Son 4 hafta başlangıç aralığına (${rng([...c.band])} ${u}) dönmediyse müdahaleyi belirleyin ya da değiştirin.`
          : `Haftalık ortanca ${half(median(c.compared!.a))} ${u} düzeyine dönmediyse müdahaleyi belirleyin ya da değiştirin.` });
    } else if (c.result === 'same') {
      watch.push({ kind: 'watch', topic: c.title, ref: c.id, section: 1,
        basis: `Haftalık ortanca ${half(median(c.compared!.a))} ve ${half(median(c.compared!.b))} ${u}: belirgin değişim yok.`,
        action: `Davranışın tanımını ve evde uygulanan stratejiyi aileyle gözden geçirin; tek bir değişiklik seçin ve rapora müdahale işareti koyun.${c.logging ? '' : ' Ebeveyn kaydını açın.'}`,
        who: 'Uzman ve aile, seansta', on: addDays(t.today, 35), check: 'İşaretten sonra en az 5 haftalık kayıtla öncesi ve sonrası karşılaştırılır.' });
    } else if (c.result === 'good' && strong(c)) {
      const m0 = median(c.compared!.a), m1 = median(c.compared!.b);
      const what = c.r2 ? `Müdahaleyi (${q(c.r2.label)})` : 'Bugünkü yaklaşımı';
      const sure = c.evidence !== 'tentative';
      (sure ? good : watch).push({ kind: sure ? 'good' : 'watch', topic: c.title, ref: c.id, section: 1,
        basis: `${ortanca(c)}${sure ? '' : '; değişim ölçütü henüz karşılanmadı'}.`,
        action: `${what} aynı biçimde sürdürün; ${c.logging ? 'kayıt da aynı biçimde tutulsun' : 'izlemek için ebeveyn kaydını açın'}.`, who: 'Aile, evde', on: sure ? in4 : in3,
        check: sure ? `Haftalık ortanca ${half(m1)} ${u} ya da ${c.downGood ? 'altında' : 'üstünde'} kalıyor mu?`
          : 'Değişim ölçütü karşılandı mı? Karşılanmadıysa seansta yaklaşımı yeniden değerlendirin.' });
    }
  }
  // Verisi az hedef davranışlar: başlangıç ölçümü. İlk karşılaştırma günü = izlemenin başladığı haftadan sonraki 6 tam hafta.
  const fews = t.behaviors.filter((c) => c.result === 'few').map((c) => {
    const dw = isoDow(c.started), open = addDays(c.started, (dw === 1 ? 0 : 8 - dw) + 42);
    // yeni: 6 tam hafta dolmadı · kısa: seçilen dönem 6 haftadan az · boşluk: haftalar var, kayıt yok
    return { c, open, why: open > t.today ? 'new' as const : t.mode === 'weeks' && t.weeks.length < 6 ? 'window' as const : 'gap' as const };
  });
  for (const why of ['new', 'gap', 'window'] as const) {
    const xs = fews.filter((x) => x.why === why);
    if (!xs.length) continue;
    const off = xs.filter((x) => !x.c.logging);
    const open = off.length ? `${andList(off.map((x) => q(x.c.title)))} için ebeveyn kaydını açın. ` : '';
    const base = { kind: 'few' as const, topic: xs.length > 2 ? `${cap(cnt(xs.length))} hedef davranış` : andList(xs.map((x) => x.c.title)), ref: xs.length === 1 ? xs[0].c.id : undefined, section: 1 as const };
    few.push(why === 'window' ? { ...base, basis: `Bu rapor ${t.weeks.length} haftalık; önce ile sonra karşılaştırılmaz.`,
      action: `${open}Değişimi görmek için raporu 8 ya da 12 haftalık dönemle de açın.`, who: 'Uzman', on: in2, check: 'Uzun dönem raporundaki yön seansta konuşuldu mu?' }
      : why === 'new' ? { ...base, basis: 'Önce ile sonrayı karşılaştıracak kadar kayıt yok.',
        action: `${open}Bu dönemi başlangıç ölçümü sayın: aile her gün olayı ya da "Bugün olmadı"yı işaretlesin.`, who: 'Aile, evde',
        on: xs.map((x) => x.open).sort().pop()!, check: '6 tam hafta dolunca ilk karşılaştırma yapılır.' }
      : { ...base, basis: 'İzleme 6 haftayı geçti ama kayıtlı hafta karşılaştırmaya yetmiyor.',
        action: `${open}Kaydın neden aksadığını sorun; aile her gün olayı ya da "Bugün olmadı"yı işaretlesin.`, who: 'Uzman ve aile, seansta', on: in2, check: 'Son iki haftada kayıt var mı?' });
  }

  const R = t.routines;
  for (const s of (R?.steps ?? []).filter((x) => x.cls === 'Desteğe ihtiyaç duyan').sort((x, y) => (x.last as number) - (y.last as number)).slice(0, 2)) {
    support.push({ kind: 'support', topic: `${s.title} adımı`, ref: s.id, section: 2,
      basis: `Onay oranı ilk 4 haftada ${pct(s.first!)}, son 4 haftada ${pct(s.last!)} (${s.approved} / ${s.planned} gün).`,
      action: 'Adımı küçültün (ör. ilk hareketi ayrı adım yapın) ya da saatini değiştirin; aileyle birini seçin.', who: 'Uzman ve aile, seansta', on: in4,
      check: `Son 4 haftada onay %60'ın altındaysa öteki değişikliği deneyin.` });
  }
  if (R && !support.length) {
    // kısa dönem: en çok kaçan adım (en az 3 planlı gün, onay %70'in altında)
    const w = R.steps.filter((x) => x.cls === null).map((x) => ({ id: x.id, title: x.title, ...(x.markCount ?? { a: x.approved, p: x.planned }) }))
      .filter((x) => x.p >= 3 && x.a / x.p < 0.7).sort((x, y) => x.a / x.p - y.a / y.p)[0];
    if (w) support.push({ kind: 'support', topic: `${w.title} adımı`, ref: w.id, section: 2, basis: `Planlı ${w.p} günün ${poss(w.a)} onaylandı; en çok kaçan adım.`,
      action: 'Adımın saatini ve büyüklüğünü aileyle konuşun.', who: 'Uzman ve aile, seansta', on: in2, check: 'Sonraki 14 günde onaylanan gün arttı mı?' });
  }
  const fall = (c: { id: string | null; negRun: { h1: number; h2: number } | null }) => {
    const r = [...R!.lines, ...R!.hidden].find((l) => l.id === c.id)?.rates, x = r?.[c.negRun!.h1 - 1], y = r?.[c.negRun!.h2 - 1];
    return typeof x === 'number' && typeof y === 'number' ? ` (${numCase(pct(x), 'abl')} ${numCase(pct(y), 'dat')})` : '';
  };
  for (const c of (R?.compare ?? []).filter((x) => x.negRun?.toEnd)) {
    support.push({ kind: 'support', topic: rName(c.title), ref: c.id, section: 2, basis: `Onay oranı ${c.negRun!.h1}. haftadan beri düşüyor${fall(c)}.`,
      action: `${c.negRun!.step ? `${q(c.negRun!.step)} eklendikten sonra rutin uzamış olabilir; ` : ''}Rutinin uzunluğunu ve saatini aileyle gözden geçirin.`.replace(/; R/, '; r'),
      who: 'Uzman ve aile, seansta', on: in4, check: 'Son 4 haftanın onay oranı önceki 4 haftanın altında mı?' });
  }
  // rutini zaten sorulan adım yinelenmez (Seansta satırıyla aynı kural)
  for (const s of (R?.steps ?? []).filter((x) => x.cls === 'Gerileyen' && !R!.compare.some((c) => c.id === x.routineId && c.negRun?.toEnd)).slice(0, 2)) {
    support.push({ kind: 'support', topic: `${s.title} adımı`, ref: s.id, section: 2,
      basis: `Onay oranı ilk 4 haftada ${pct(s.first!)} iken son 4 haftada ${numCase(pct(s.last!), 'dat')} düştü (${s.approved} / ${s.planned} gün).`,
      action: 'Onay oranının düştüğü dönemde saatin ya da evdeki düzenin değişip değişmediğini sorun.', who: 'Uzman ve aile, seansta', on: in4,
      check: 'Son 4 haftanın onay oranı önceki 4 haftanın altında mı?' });
  }

  const kit = t.strategy?.kit;
  if (kit?.focus) {
    const g = kit.states?.groups.find((x) => x.label === kit.focus!.state);
    support.push({ kind: 'support', topic: `${kit.behaviorTitle}: ${q(kit.focus.state)} durumu`, section: 4,
      basis: `Olumlu tepki payı en düşük durum${g && g.pct !== null ? ` (${pct(g.pct)}, ${g.events} olay)` : ''}.`,
      action: 'Bu durum için aileyle bir strateji belirleyin ve hedef davranışın strateji listesine ekleyin.', who: 'Uzman ve aile, seansta', on: in4,
      check: 'Bu durumda en az 5 olayda strateji ve tepki yazıldı mı?' });
  }

  // Kayıt kalitesi: tek satır
  const why: string[] = [], what: string[] = [];
  const noDef = t.behaviors.filter((c) => !c.definition);
  if (noDef.length) { why.push(`${noDef.length === 1 ? q(noDef[0].title) : `${cap(cnt(noDef.length))} hedef davranış`} için gözlenebilir tanım yazılmamış.`); what.push('Neyin olay sayılacağını, neyin sayılmayacağını açıklamaya yazın.'); }
  const wr = t.behaviors.reduce((s, c) => ({ n: s.n + c.written.n, total: s.total + c.written.total }), { n: 0, total: 0 });
  if (wr.total >= 5 && (wr.total - wr.n) / wr.total >= 0.2) { why.push(`${wr.total} olayın ${poss(wr.total - wr.n)} strateji yazılmadan kaydedildi.`); what.push('Aileden her olayda uyguladığı stratejiyi seçmesini isteyin.'); }
  const hollow = t.behaviors[0]?.hollow.filter((x, k) => x && t.behaviors.some((c) => c.started <= t.weeks[k].end)).length ?? 0;
  if (t.mode === 'weeks' && hollow >= 2) { why.push(`${cap(cnt(hollow))} haftada 4 günden az işlem var.`); what.push('Kaydın aksadığı günleri ve nedenini sorun.'); }
  const empty = t.behaviors.reduce((s, c) => s + (c.daily?.count.empty ?? 0), 0);
  if (t.mode === 'days' && empty && !why.length) { why.push('Bazı günlerde kayıt yok.'); what.push('Olay olmayan günde "Bugün olmadı" işaretlensin.'); }
  const empty0 = t.emptyAsk;   // dönemden sonra eklenen ve ebeveyn kaydı kapalı olan sorulmaz
  if (empty0) { why.push(`${cap(cnt(empty0))} hedef davranışta bu dönemde kayıt yok.`); what.push('Davranış olmadı mı, kaydedilmedi mi, sorun.'); }
  if (why.length) record.push({ kind: 'record', topic: 'Kayıt', section: 1, basis: why.join(' '), action: what.join(' '), who: 'Uzman ve aile, seansta', on: in2, check: 'Bu eksikler tamamlandı mı?' });

  // Öncelik sırası: olumsuz değişim, destek, kayıt az, izlenecek, kayıt kalitesi, sürdürülecek. "Kayıt" ve bir "sürdür" satırına yer kalır.
  // Altıdan çok olumsuz davranışta kalanlar son satırda adlarıyla toplanır
  if (bad.length > PLAN_MAX) {
    const rest = bad.splice(PLAN_MAX - 1);
    // birleşik satır tek konuya ait değildir: birinin sayısal hedefi ötekilere yazılmaz
    bad.push({ ...rest[0], ref: undefined, topic: andList(rest.map((x) => x.topic)), basis: 'Bu davranışlar da olumsuz yönde değişti; sayıları bölüm 1\'de.',
      action: 'Bu davranışlarda da evde neyin değiştiğini aileyle çıkarın.', check: 'Başlangıç aralığına dönmeyenler için müdahale belirleyin.' });
  }
  const main = [...bad, ...support, ...few, ...watch];
  const tail = [...record, ...good];
  const keep = Math.max(PLAN_MAX - Math.min(tail.length, 2), bad.length);   // olumsuz değişim hiç düşmez
  // Yere sığmayan konu, "sürdür" satırından önce gelir
  return [...main.slice(0, keep), ...record, ...main.slice(keep), ...good].slice(0, PLAN_MAX);
}
export const planReview = (p: PlanRow) => `${longDate(p.on)}: ${p.check}`;

// Haftalık önce / sonra karşılaştırması yazılabiliyor mu (en az bir hedef davranışta)
export const routineComparison = (t: TrendReport) => t.mode === 'weeks' && (t.routines?.compare ?? []).some((c) => c.a !== null && c.b !== null);
export const hasComparison = (t: TrendReport) => t.mode === 'weeks' && !t.short && t.behaviors.some((c) => strong(c));

/* ---------- Sayısal özet ---------- */

export type NumTable = { title: string; columns: string[]; rows: string[][]; note: string };

export function numberTables(t: TrendReport): NumTable[] {
  const out: NumTable[] = [];
  const written = (c: BehaviorCard) => (c.written.total ? `${c.written.n} / ${c.written.total}` : '—');
  if (t.behaviors.length && (t.mode === 'days' || t.short)) {
    out.push({ title: 'Hedef davranışlar, gün gün', columns: ['Hedef davranış', 'Kayıtlı gün', 'Olaylı gün', 'Günlük ortanca (aralık)', 'Strateji yazılan olay'],
      rows: t.behaviors.map((c) => {
        const v = dayValues(c, t.today), rec = v.filter((x): x is number => x !== null);
        return [c.title, `${rec.length} / ${v.length}`, String(rec.filter((x) => x > 0).length), rec.length ? `${half(median(rec))} (${rng(rec)}) ${unitOf(c)}` : '—', written(c)];
      }),
      note: 'Kayıtlı gün: ebeveynin uygulamada işlem yaptığı gün (olay, "Bugün olmadı", adım onayı); o gün olay yazılmadıysa 0 sayılır. Ortanca ve aralık yalnız kayıtlı günlerden; bugün sayılmaz.' });
  } else if (t.behaviors.length && !hasComparison(t)) {
    out.push({ title: 'Hedef davranışlar, hafta hafta', columns: ['Hedef davranış', 'Kayıtlı hafta', 'Haftalık ortanca (aralık)', 'Strateji yazılan olay'],
      rows: t.behaviors.map((c) => {
        const v = c.values.filter((x): x is number => x !== null);
        return [c.title, `${v.length} / ${t.weeks.length}`, v.length ? `${half(median(v))} (${span(v)}) ${unitOf(c)}` : '—', written(c)];
      }), note: 'Önce ile sonrayı karşılaştırmak için en az 6 haftalık kayıt gerekir.' });
  } else if (t.behaviors.length) {
    const anyR2 = t.behaviors.some((c) => c.r2), anyHalf = t.behaviors.some((c) => !c.r2 && c.compared);
    out.push({ title: 'Hedef davranışlar', columns: ['Hedef davranış', 'Önce: ortanca (aralık)', 'Sonra: ortanca (aralık)', 'Fark', 'NAP [%95 GA]', 'Değişim ölçütü', 'Strateji yazılan'],
      rows: t.behaviors.map((c) => {
        const u = unitOf(c);
        if (!strong(c)) return [`${c.title} (${u})`, 'kayıt az', '—', '—', '—', '—', written(c)];
        const { a, b } = c.compared!, m0 = median(a), m1 = median(b), ci = napCI(a, b, c.downGood)!;
        const d = m1 - m0;
        return [`${c.title} (${u})`, `${half(m0)} (${span(a)}) n=${a.length}`, `${half(m1)} (${span(b)}) n=${b.length}`,
          d === 0 ? '0' : `${d > 0 ? '+' : '−'}${half(Math.abs(d))}`, `${pct(nap(a, b, c.downGood)!)} [${roundHalfUp(ci[0])}–${roundHalfUp(ci[1])}]`,
          c.cdc ? `${c.cdc.beyond} / ${c.cdc.n} (en az ${c.cdc.need})` : '—', written(c)];
      }),
      note: `Önce / sonra: ${[anyR2 ? 'müdahale işaretinin öncesi ve sonrası' : '', anyHalf ? `${anyR2 ? 'işaret yoksa ' : ''}kayıtlı haftaların ilk ve son yarısı` : ''].filter(Boolean).join('; ') || 'en az 6 haftalık kayıtla yazılır'}; n: hafta sayısı. NAP: hedef yönünde olan önce-sonra hafta çiftlerinin payı (%50 fark yok, %100 tam ayrışma). Değişim ölçütü: önceki düzeyin ve eğilimin ötesinde kalan hafta sayısı (parantezde gereken en az sayı).` });
  }
  const rc = (t.routines?.compare ?? []);
  if (rc.some((c) => c.a !== null && c.b !== null)) {
    const plannedOf = (id: string) => [...t.routines!.lines, ...t.routines!.hidden].find((l) => l.id === id)?.planned ?? 0;
    out.push({ title: 'Rutinler (onaylanan ÷ planlanan adım)', columns: ['Rutin', 'İlk 4 hafta', 'Son 4 hafta', 'Fark (yüzde puan)', 'Planlı adım, dönem'],
      rows: rc.map((c) => [rName(c.title), c.a === null ? '—' : pct(c.a), c.b === null ? '—' : pct(c.b),
        c.diff === null ? '—' : `${roundHalfUp(Math.abs(c.diff)) === 0 ? '' : c.diff > 0 ? '+' : '−'}${roundHalfUp(Math.abs(c.diff))}`, String(plannedOf(c.id))]), note: 'Fark yuvarlanmamış oranlardan hesaplanır; yazan iki oranın farkından 1 farklı olabilir.' });
  } else if (t.routines?.lines.some((l) => l.count && l.count.p > 0)) {
    out.push({ title: 'Rutinler', columns: ['Rutin', 'Onaylanan / planlı adım', 'Onay oranı', 'Planlı gün'],
      rows: t.routines.lines.map((l) => (l.count && l.count.p ? [rName(l.title), `${l.count.a} / ${l.count.p}`, pct((l.count.a / l.count.p) * 100), String(l.count.days)] : [rName(l.title), '—', '—', '—'])), note: '' });
  }
  return out;
}

/* ---------- Ölçüm, yöntem ve kaynaklar (yalnız uzman baskısının sonunda) ---------- */

export type MethodBlock = { title: string; items: string[] };
export function methodNotes(t: TrendReport): MethodBlock[] {
  const weekly = hasComparison(t);
  const undefinedN = t.behaviors.filter((c) => !c.definition).length;
  const measure: string[] = [
    'Kayıtları ebeveyn evde, Leikki uygulamasında tutar. Hedef davranışı, kayıt türünü ve strateji listesini uzman tanımlar.',
    'Tek gözlemci vardır: ikinci bir gözlemcinin kaydı olmadığı için gözlemciler arası uyum hesaplanamaz [1].',
    'Uygulanan strateji ve çocuğun tepkisi ebeveynin beyanıdır; stratejinin plana uygun uygulandığı gözlenmedi.',
    'Ebeveynin uygulamada hiç işlem yapmadığı gün ya da hafta kayıtsızdır, hedef davranış hesabına girmez. İşlem yapıp olay yazmadığı gün 0 olay sayılır; aile yazmayı unutmuş olabilir. "Bugün olmadı" işareti bu belirsizliği giderir.',
    'Rutin onay oranında planlı her gün paydadadır. Onaylanmayan gün adımın yapılmadığını göstermez; ebeveyn işaretlememiş de olabilir. Ebeveynin hiç işlem yapmadığı hafta kayıtsızdır, orana girmez.',
    'Davranışın şiddeti ve zarar verip vermediği kaydedilmez; seansta ayrıca sorulmalıdır.',
    ...(undefinedN ? [`${cap(cnt(undefinedN))} hedef davranışın gözlenebilir tanımı yazılmamış; o davranışlarda neyin olay sayıldığı aileye göre değişebilir.`] : []),
  ];
  const change = 'Değişim yazılması ("düştü", "çıktı", "kısaldı", "uzadı") için iki dönemin ortancaları en az 1 birim ve en az %20 farklı olmalıdır; onay oranında en az 5 yüzde puan. Yüzde puan iki oranın farkıdır: %30\'dan %40\'a çıkış 10 yüzde puandır. Bu eşikler Leikki\'nin okuma kuralıdır, norm değildir.';
  const read: string[] = weekly ? [
    'Haftalık değer: sıklık türünde sayıların toplamı, ABC türünde olay sayısı, süre türünde olay başına sürenin ortancası. Hafta pazartesi başlar. Ortanca, değerler sıralandığında ortada kalan değerdir.',
    change,
    'Müdahale başlangıcı dikey çizgiyle ayrılır ve her dönem ayrı okunur [2].',
    'NAP: önceki dönemin her haftası sonraki dönemin her haftasıyla karşılaştırılır; eşitlik yarım sayılır [3]. Güven aralığı Newcombe yöntemiyle hesaplanır ve haftaların birbirinden bağımsız olduğunu varsayar [4]; ardışık haftalar çoğu zaman benzer olduğu için gerçek belirsizlik daha geniştir.',
    'Değişim ölçütü (CDC, muhafazakâr çift ölçüt): sonraki dönemin haftaları, önceki dönemin ortalama ve eğilim çizgilerinin 0,25 standart sapma ötesiyle karşılaştırılır; gereken hafta sayısı binom testinden gelir [5].',
  ] : [
    ...(routineComparison(t) ? [change] : []),
    'Hedef davranışlarda kayıt kısaysa ölçümler tek tek gösterilir, önce ile sonra karşılaştırılmaz. Bir evrede en az 3, tercihen 5 ve üstü ölçüm gerekir [1]; Leikki haftalık karşılaştırmayı 6 haftalık kayıtla açar.',
    'Ortanca ve aralık yalnız kayıtlı gün ya da haftalardan hesaplanır; bugün sayılmaz.',
  ];
  const limits: string[] = [
    'Karşılaştırma yalnız çocuğun kendi önceki kayıtlarıyladır; yaş grubu ya da norm karşılaştırması yoktur.',
    ...(weekly ? ['Tek bir önce-sonra (AB) karşılaştırması, değişimin nedeninin müdahale olduğunu göstermez; aynı günlerdeki başka değişikliklerin de payı olabilir [1].'] : []),
    'Strateji ile tepki ve rutin ile davranış arasındaki ilişkiler birlikte görülmedir; neden-sonuç olarak okunmaz.',
  ];
  return [{ title: 'Ölçüm', items: measure }, { title: 'Hesap ve grafik', items: read }, { title: 'Nasıl okunmalı', items: limits }];
}
// Numaralar methodNotes'taki köşeli ayraçlarla aynı
export const REFERENCES: string[] = [
  'Kratochwill, T. R. ve ark. (2010). Single-case designs technical documentation. What Works Clearinghouse. ERIC ED510743.',
  'Kubina, R. M. ve ark. (2021). Standards of graph construction in special education research. Education and Treatment of Children, 44, 275–290.',
  'Parker, R. I. ve Vannest, K. (2009). An improved effect size for single-case research: Nonoverlap of all pairs. Behavior Therapy, 40(4), 357–367.',
  'Newcombe, R. G. (2006). Confidence intervals for an effect size measure based on the Mann–Whitney statistic, Part 2. Statistics in Medicine, 25(4), 559–573. Hesap: SingleCaseES (R).',
  'Fisher, W. W., Kelley, M. E. ve Lomas, J. E. (2003). Visual aids and structured criteria for improving visual inspection and interpretation of single-case designs. JABA, 36(3), 387–406.',
  'Tate, R. L. ve ark. (2016). The Single-Case Reporting Guideline In BEhavioural Interventions (SCRIBE) 2016. Rapor içeriği bu kılavuzun maddeleriyle karşılaştırıldı.',
];
export const refsFor = (t: TrendReport) => (hasComparison(t) ? REFERENCES.map((r, i) => ({ n: i + 1, r })) : [0, 5].map((i) => ({ n: i + 1, r: REFERENCES[i] })));
