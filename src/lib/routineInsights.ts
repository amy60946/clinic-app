// Ev Rutinleri › "Rutin analizi" (kullanıcı isteği 7 Aralık 2026, madde 16; ortak sozlesme/rapor.md §3.3b).
// Eski "Oranlar"ın ham listeleri (beceri alanı oranları, "motive etmek" sayıları, "Yapamam" nedenleri, ebeveynin ret notları)
// yerine dört kısa bölüm: her birinde bir başlık sayısı, etiket, Bulgu ve Öneri cümleleri, birkaç satır. Pencere raporla aynı
// (trendWindow(today, 12): son 12 tam hafta, geçen pazara kadar). Saf hesap, kural tabanlı metin; çocuğun adı geçmez.
// Testleri tests/routineInsights.test.mjs.
import { addDays, isoDow, occursOn, timeOfDay, DECLINE_LABELS, type Completion, type DeclineReason } from './metrics.ts';
import { trendWindow, rateDir, countDir, tagOf, type Dir, type Tag, type TTask } from './trendCore.ts';
import { roundHalfUp, q } from './trendText.ts';
import { skillName } from '../skills.ts';

/* ---------- Eşikler (rapor.md §3.3b) ---------- */
export const INSIGHT_WEEKS = 12;
export const SKILL_MIN_PLANNED = 10;      // yön için her uçta en az planlı adım-günü
export const SKILL_LOW = 60;              // "en düşük" cümlesi ve öneri: son 4 haftada %60'ın altı
export const SKILL_HIGH = 90;             // "hatırlatmayı azaltmayı konuşun": son 4 hafta ≥ %90 …
export const SKILL_HIGH_PLANNED = 20;     // … ve ≥ 20 planlı adım-günü
export const MISSED_MIN = 5;              // kaçan gün kümesi için en az kaçan adım-günü
export const MISSED_SHARE = 0.6;          // kaçan günlerin ≥ %60'ı aynı rutinde / gün bölümünde
export const MAX_ADVICE = 2;
export const MOT_MIN = 5;                 // motivasyon bölümü için en az yanıt
export const MOT_SIDE_MIN = 5;            // eğilim: ilk 6 / son 6 haftanın her birinde en az yanıt
export const MOT_DIFF = 0.5;              // eğilim: ortalama farkı
export const CLUSTER_MIN = 3;             // küme: en az kayıt …
export const CLUSTER_SHARE = 0.4;         // … ve toplamın ≥ %40'ı
export const WEEKDAY_SHARE = 0.8;         // "Çoğu hafta içinde": ≥ %80
export const DECLINE_MIN = 3;
export const REJECT_MIN = 3;
export const TREND_MIN = 10;              // "Yapamam" ve ret sayısında yön için en az toplam
export const NOTES_MAX = 5;
export const REJECT_ROWS = 3;

/* ---------- Çıktı ---------- */
export type InsightKey = 'skill' | 'motivation' | 'decline' | 'reject';
export type InsightRow = { label: string; value: string; note?: string };
export type InsightNote = { date: string; step: string; text: string };
export type Section = {
  key: InsightKey; title: string; headline: string; headlineNote: string; tag: Tag | null;
  evaluation: string[]; advice: string[]; rows: InsightRow[]; notes?: InsightNote[];
  enough: boolean; need: string;
};
export type RoutineInsights = { weeks: number; sections: Section[] };

type Part = 'sabah' | 'öğle' | 'akşam' | 'gece';
const PART_OF: Record<string, Part | null> = { morning: 'sabah', noon: 'öğle', evening: 'akşam', night: 'gece', any: null };
const partOf = (t: TTask): Part | null => PART_OF[timeOfDay(t)];
const pct = (a: number, p: number) => (p > 0 ? roundHalfUp((a / p) * 100) : null);
const lower = (s: string) => (s ? s.charAt(0).toLocaleLowerCase('tr') + s.slice(1) : s);
const between = (d: string, a: string, b: string) => d >= a && d <= b;

// En çok kayıt taşıyan anahtar; eşitlikte ilk görülen
function top<K>(keys: (K | null)[]): { key: K; k: number; n: number } | null {
  const m = new Map<K, number>();
  for (const x of keys) if (x !== null) m.set(x, (m.get(x) ?? 0) + 1);
  let best: { key: K; k: number } | null = null;
  for (const [key, k] of m) if (!best || k > best.k) best = { key, k };
  return best ? { ...best, n: keys.length } : null;
}
const isCluster = (c: { k: number; n: number } | null): boolean => !!c && c.k >= CLUSTER_MIN && c.k / c.n >= CLUSTER_SHARE;

function windows(today: string) {
  const w = trendWindow(today, INSIGHT_WEEKS);
  return {
    start: w.start, end: w.end,
    first4: [w.start, addDays(w.start, 27)] as const,
    last4: [addDays(w.end, -27), w.end] as const,
    first6: [w.start, addDays(w.start, 41)] as const,
    last6: [addDays(w.start, 42), w.end] as const,
  };
}

/* ---------- A. Beceri alanı ---------- */
type SkillAcc = { name: string; p1: number; a1: number; p2: number; a2: number; missed: { routine: string | null; part: Part | null }[] };

function skillSection(tasks: TTask[], comp: Map<string, Completion>, W: ReturnType<typeof windows>): Section {
  const acc = new Map<string, SkillAcc>();
  for (const t of tasks) {
    const name = skillName(t.skill) || 'Diğer';
    if (!acc.has(name)) acc.set(name, { name, p1: 0, a1: 0, p2: 0, a2: 0, missed: [] });
    const s = acc.get(name)!;
    for (const [[from, to], last] of [[W.first4, false], [W.last4, true]] as const) {
      for (let d = from; d <= to; d = addDays(d, 1)) {
        if (!occursOn(t, d)) continue;
        const ok = comp.get(`${t.id}|${d}`)?.status === 'approved';
        if (last) { s.p2++; if (ok) s.a2++; else s.missed.push({ routine: t.routine_id ? (t.routine_title || null) : null, part: partOf(t) }); }
        else { s.p1++; if (ok) s.a1++; }
      }
    }
  }
  const list = [...acc.values()].filter((s) => s.p1 + s.p2 > 0).sort((x, y) => y.p2 - x.p2 || y.p1 - x.p1);
  const view = list.map((s) => {
    const a = pct(s.a1, s.p1), b = pct(s.a2, s.p2);
    const dir: Dir = s.p1 >= SKILL_MIN_PLANNED && s.p2 >= SKILL_MIN_PLANNED && a !== null && b !== null ? rateDir(a, b) : 'few';
    return { s, a, b, dir, tag: tagOf(dir, false) };
  });
  // İlk 4 haftada yeterli planlı gün yoksa karşılaştırma yazılmaz (yalnız "%b"): "%0 → %100" gibi yanıltıcı satır çıkmasın.
  // "Az veri" yalnız son 4 haftanın oranı da güvenilir değilken; oran güvenilir ama karşılaştırma yoksa not boş.
  const rows: InsightRow[] = view.map(({ s, a, b, dir, tag }) => {
    const both = s.p1 >= SKILL_MIN_PLANNED && s.p2 >= SKILL_MIN_PLANNED && a !== null && b !== null;
    return {
      label: s.name,
      value: both ? `%${a} → %${b}` : b !== null ? `%${b}` : a !== null ? `%${a} → –` : '–',
      note: dir === 'few' && s.p2 >= SKILL_MIN_PLANNED ? '' : tag.text,
    };
  });
  const need = `Bir beceri alanında son 4 haftada en az ${SKILL_MIN_PLANNED} planlı adım günü olunca görünür.`;
  const base = { key: 'skill' as const, title: 'Beceri alanı', rows, need };
  const ok = view.filter((v) => v.s.p2 >= SKILL_MIN_PLANNED && v.b !== null);
  if (!ok.length) return { ...base, headline: '–', headlineNote: '', tag: null, evaluation: [need], advice: [], enough: false };

  const low = ok.reduce((m, v) => (v.b! < m.b! ? v : m));
  const evaluation: string[] = [];
  for (const v of view) {
    if (v.dir !== 'up' && v.dir !== 'down') continue;
    evaluation.push(`${v.s.name}: onay oranı ilk 4 haftada %${v.a}, son 4 haftada %${v.b}: ${v.dir === 'up' ? 'arttı (olumlu)' : 'azaldı (olumsuz)'}.`);
  }
  if (low.b! < SKILL_LOW) {
    let cluster = '';
    const m = low.s.missed;
    if (m.length >= MISSED_MIN) {
      const r = top(m.map((x) => x.routine)), p = top(m.map((x) => x.part));
      const rOk = r && r.k / m.length >= MISSED_SHARE ? r.key : null;
      const pOk = p && p.k / m.length >= MISSED_SHARE ? p.key : null;
      const bits = [rOk ? `${rOk} içinde` : '', pOk ? `${pOk} saatlerinde` : ''].filter(Boolean);
      if (bits.length) cluster = `: kaçan günlerin çoğu ${bits.join(', ')}`;
    }
    evaluation.push(`En düşük onay oranı ${low.s.name} alanında (%${low.b})${cluster}.`);
  }
  if (!evaluation.length) {
    evaluation.push(view.some((v) => v.dir !== 'few')
      ? 'Beceri alanlarında belirgin değişim yok.'
      : 'İlk 4 haftayla karşılaştırmak için yeterli planlı gün yok; son 4 haftanın oranları aşağıda.');
  }

  const advice: string[] = [];
  if (low.b! < SKILL_LOW || low.dir === 'down') advice.push(`${low.s.name} adımlarını küçültmeyi ya da saatini değiştirmeyi aileyle konuşun.`);
  for (const v of ok) {
    if (advice.length >= MAX_ADVICE) break;
    if (v !== low && v.b! >= SKILL_HIGH && v.s.p2 >= SKILL_HIGH_PLANNED) advice.push(`${v.s.name} alanında hatırlatmayı azaltmayı konuşun.`);
  }
  // Başlık oranı güvenilir (son 4 haftada yeterli gün); karşılaştırma yapılamıyorsa etiket yazılmaz ("az veri" değil)
  return { ...base, headline: `%${low.b}`, headlineNote: low.s.name, tag: low.dir === 'few' ? null : low.tag, evaluation, advice: advice.slice(0, MAX_ADVICE), enough: true };
}

/* ---------- B. Motive etme zorluğu ---------- */
function motivationSection(byTask: Map<string, TTask>, comps: Completion[], W: ReturnType<typeof windows>): Section {
  const ans = comps.filter((c) => typeof c.motivation === 'number' && c.motivation >= 1 && c.motivation <= 5);
  const easy = ans.filter((c) => c.motivation! <= 2).length;
  const medium = ans.filter((c) => c.motivation === 3).length;
  const hardOnes = ans.filter((c) => c.motivation! >= 4);
  const hard = hardOnes.length, answered = ans.length;
  const rows: InsightRow[] = [{ label: 'Kolay', value: String(easy) }, { label: 'Orta', value: String(medium) }, { label: 'Zor', value: String(hard) }];
  const need = `Ebeveyn incelemede bu soruyu en az ${MOT_MIN} kez yanıtlayınca görünür.`;
  const base = { key: 'motivation' as const, title: 'Motive etme zorluğu', headline: `${hard} / ${answered}`, headlineNote: 'zor yanıt', rows, need };
  if (answered < MOT_MIN) return { ...base, tag: null, evaluation: [need], advice: [], enough: false };

  const side = (a: string, b: string) => ans.filter((c) => between(c.date, a, b)).map((c) => c.motivation!);
  const s1 = side(...W.first6), s2 = side(...W.last6);
  const mean = (xs: number[]) => xs.reduce((x, y) => x + y, 0) / xs.length;
  let dir: Dir = 'few';
  if (s1.length >= MOT_SIDE_MIN && s2.length >= MOT_SIDE_MIN) {
    const d = mean(s2) - mean(s1);
    dir = Math.abs(d) < MOT_DIFF ? 'same' : d < 0 ? 'down' : 'up';
  }
  const tag: Tag = { ...tagOf(dir, true) };
  if (dir === 'down') tag.text = '↓ Kolaylaşıyor · olumlu';
  else if (dir === 'up') tag.text = '↑ Zorlaşıyor · olumsuz';

  const evaluation = [`Ebeveyn ${answered} incelemede yanıt verdi: ${easy} kolay, ${medium} orta, ${hard} zor.`];
  if (dir === 'down') evaluation.push('Son 6 haftada motive etmek kolaylaşıyor (olumlu).');
  if (dir === 'up') evaluation.push('Son 6 haftada motive etmek zorlaşıyor (olumsuz).');
  const known = hardOnes.filter((c) => byTask.has(c.task_id));
  const st = top(known.map((c) => c.task_id));
  const stCluster = st && hard > 0 && st.k >= CLUSTER_MIN && st.k / hard >= CLUSTER_SHARE ? st : null;
  if (stCluster) {
    const p = top(known.map((c) => partOf(byTask.get(c.task_id)!)));
    const part = p && p.k / hard >= MISSED_SHARE ? `, çoğu ${p.key} saatlerinde` : '';
    evaluation.push(`Zor yanıtların ${stCluster.k} tanesi ${q(byTask.get(stCluster.key)!.title)} adımında${part}.`);
  }
  const advice: string[] = [];
  if (hard >= CLUSTER_MIN) {
    advice.push(stCluster
      ? `${q(byTask.get(stCluster.key)!.title)} adımına başlamayı kolaylaştıran bir ilk hareketi (ör. birlikte başlamak) aileyle konuşun.`
      : 'Motive etmenin zor olduğu adımlara başlamayı kolaylaştıran bir ilk hareketi (ör. birlikte başlamak) aileyle konuşun.');
  }
  return { ...base, tag, evaluation, advice, enough: true };
}

/* ---------- C ve D için ortak kümeler: adım, gün bölümü, hafta sonu ---------- */
function clusters(list: Completion[], byTask: Map<string, TTask>) {
  const n = list.length;
  const st = top(list.map((c) => (byTask.has(c.task_id) ? c.task_id : null)));
  const step = st && isCluster({ k: st.k, n }) ? { title: byTask.get(st.key)!.title, k: st.k } : null;
  const pt = top(list.map((c) => (byTask.has(c.task_id) ? partOf(byTask.get(c.task_id)!) : null)));
  const part = pt && isCluster({ k: pt.k, n }) ? pt.key : null;
  const weekend = list.filter((c) => isoDow(c.date) >= 6).length;
  const week = weekend >= CLUSTER_MIN && weekend / n >= CLUSTER_SHARE ? 'end'
    : n - weekend >= CLUSTER_MIN && (n - weekend) / n >= WEEKDAY_SHARE ? 'days' : null;
  const lines: string[] = [];
  if (step) lines.push(`${step.k} tanesi ${q(step.title)} adımında.`);
  if (part) lines.push(`Çoğu ${part} saatlerinde.`);
  if (week === 'end') lines.push('Çoğu hafta sonunda.');
  if (week === 'days') lines.push('Çoğu hafta içinde.');
  return { step, lines };
}
const countTag = (list: Completion[], W: ReturnType<typeof windows>): Tag => {
  if (list.length < TREND_MIN) return tagOf('few', true);
  const a = list.filter((c) => between(c.date, ...W.first6)).length;
  const b = list.filter((c) => between(c.date, ...W.last6)).length;
  return tagOf(countDir(a, b), true);
};

/* ---------- C. "Yapamam" nedenleri ---------- */
const DECLINE_ADVICE: Record<DeclineReason | 'none', string> = {
  hard: 'Adımı küçültmeyi (ör. ilk hareketi ayrı adım yapmak) aileyle konuşun.',
  no_time: 'Adımın saatini ya da gününü değiştirmeyi aileyle konuşun.',
  did_not_want: 'Adımın sırasını ya da zamanını çocuğun seçmesini aileyle konuşun.',
  other: 'Nedenini seansta sorun.',
  none: 'Nedenini seansta sorun.',
};

function declineSection(byTask: Map<string, TTask>, comps: Completion[], W: ReturnType<typeof windows>): Section {
  const list = comps.filter((c) => c.status === 'declined');
  const n = list.length;
  const counts = new Map<DeclineReason | 'unknown', number>();
  for (const c of list) { const r = c.decline_reason ?? 'unknown'; counts.set(r, (counts.get(r) ?? 0) + 1); }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const rows: InsightRow[] = sorted.map(([r, k]) => ({ label: DECLINE_LABELS[r], value: `${k} kez` }));
  const need = `En az ${DECLINE_MIN} "Yapamam" kaydı olunca görünür.`;
  const base = { key: 'decline' as const, title: '"Yapamam" nedenleri', headline: `${n} kez`, headlineNote: '"Yapamam"', rows, need };
  if (n < DECLINE_MIN) return { ...base, tag: null, evaluation: [need], advice: [], enough: false };

  const [r0, k0] = sorted[0];
  const dominant = k0 >= CLUSTER_MIN && k0 / n >= CLUSTER_SHARE ? r0 : null;
  const evaluation = [dominant
    ? `Çocuk ${n} kez "Yapamam" dedi; en sık neden: ${lower(DECLINE_LABELS[dominant])} (${k0}).`
    : `Çocuk ${n} kez "Yapamam" dedi; nedenler dağınık.`];
  const cl = clusters(list, byTask);
  evaluation.push(...cl.lines);
  const text = DECLINE_ADVICE[dominant && dominant !== 'unknown' ? dominant : 'none'];
  const advice = [cl.step ? `${q(cl.step.title)}: ${lower(text)}` : text];
  return { ...base, tag: countTag(list, W), evaluation, advice, enough: true };
}

/* ---------- D. Ebeveynin onaylamadıkları ---------- */
function rejectSection(byTask: Map<string, TTask>, comps: Completion[], W: ReturnType<typeof windows>): Section {
  const list = comps.filter((c) => c.status === 'rejected' || c.status === 'retry');
  const n = list.length;
  const per = new Map<string, number>();
  for (const c of list) if (byTask.has(c.task_id)) per.set(c.task_id, (per.get(c.task_id) ?? 0) + 1);
  const rows: InsightRow[] = [...per.entries()].sort((a, b) => b[1] - a[1]).slice(0, REJECT_ROWS)
    .map(([id, k]) => ({ label: byTask.get(id)!.title, value: `${k} kez` }));
  const withNote = list.filter((c) => (c.parent_note ?? '').trim());
  const notes: InsightNote[] = [...withNote].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, NOTES_MAX)
    .map((c) => ({ date: c.date, step: byTask.get(c.task_id)?.title ?? 'Adım', text: c.parent_note!.trim() }));
  const need = `En az ${REJECT_MIN} onaylanmayan kayıt olunca görünür.`;
  const base = { key: 'reject' as const, title: 'Ebeveynin onaylamadıkları', headline: `${n} kez`, headlineNote: 'onaylanmadı', rows, notes, need };
  if (n < REJECT_MIN) return { ...base, tag: null, evaluation: [need], advice: [], enough: false };

  const m = withNote.length;
  const evaluation = [`Ebeveyn ${n} kez onaylamadı; ${m ? `${m} tanesinde not yazdı` : 'hiç not yazmadı'}.`];
  const cl = clusters(list, byTask);
  evaluation.push(...cl.lines);
  const advice = [cl.step
    ? `${q(cl.step.title)} adımında neyin "yapıldı" sayılacağını aileyle netleştirin.`
    : 'Onaylanmayan adımlarda beklentiyi seansta netleştirin.'];
  return { ...base, tag: countTag(list, W), evaluation, advice, enough: true };
}

/* ---------- Giriş ---------- */
export function routineInsights(tasks: TTask[], completions: Completion[], today: string): RoutineInsights {
  const W = windows(today);
  const byTask = new Map(tasks.map((t) => [t.id, t]));
  const inWin = completions.filter((c) => between(c.date, W.start, W.end));
  const comp = new Map(inWin.map((c) => [`${c.task_id}|${c.date}`, c]));
  return {
    weeks: INSIGHT_WEEKS,
    sections: [
      skillSection(tasks, comp, W),
      motivationSection(byTask, inWin, W),
      declineSection(byTask, inWin, W),
      rejectSection(byTask, inWin, W),
    ],
  };
}

/* ---------- Örnek gösterim (uydurma; SampleFold içinde, kayıt azken) ---------- */
export function sampleInsights(): RoutineInsights {
  const up = tagOf('up', false), down = tagOf('down', true);
  return {
    weeks: INSIGHT_WEEKS,
    sections: [
      {
        key: 'skill', title: 'Beceri alanı', headline: '%48', headlineNote: 'Odak', tag: tagOf('same', false),
        evaluation: [
          'Takım Çalışması: onay oranı ilk 4 haftada %62, son 4 haftada %81: arttı (olumlu).',
          'En düşük onay oranı Odak alanında (%48): kaçan günlerin çoğu Sabah rutini içinde, sabah saatlerinde.',
        ],
        advice: ['Odak adımlarını küçültmeyi ya da saatini değiştirmeyi aileyle konuşun.'],
        rows: [
          { label: 'Takım Çalışması', value: '%62 → %81', note: up.text },
          { label: 'Odak', value: '%50 → %48', note: '= Değişmedi' },
          { label: 'Güç', value: '%88 → %92', note: '= Değişmedi' },
        ],
        enough: true, need: '',
      },
      {
        key: 'motivation', title: 'Motive etme zorluğu', headline: '4 / 18', headlineNote: 'zor yanıt',
        tag: { ...down, text: '↓ Kolaylaşıyor · olumlu' },
        evaluation: [
          'Ebeveyn 18 incelemede yanıt verdi: 9 kolay, 5 orta, 4 zor.',
          'Son 6 haftada motive etmek kolaylaşıyor (olumlu).',
          'Zor yanıtların 3 tanesi "Çanta hazırlama" adımında, çoğu sabah saatlerinde.',
        ],
        advice: ['"Çanta hazırlama" adımına başlamayı kolaylaştıran bir ilk hareketi (ör. birlikte başlamak) aileyle konuşun.'],
        rows: [{ label: 'Kolay', value: '9' }, { label: 'Orta', value: '5' }, { label: 'Zor', value: '4' }],
        enough: true, need: '',
      },
      {
        key: 'decline', title: '"Yapamam" nedenleri', headline: '7 kez', headlineNote: '"Yapamam"', tag: tagOf('few', true),
        evaluation: ['Çocuk 7 kez "Yapamam" dedi; en sık neden: vaktim yok (4).', '4 tanesi "Giyinme" adımında.', 'Çoğu sabah saatlerinde.'],
        advice: ['"Giyinme": adımın saatini ya da gününü değiştirmeyi aileyle konuşun.'],
        rows: [{ label: 'Vaktim yok', value: '4 kez' }, { label: 'Zor geldi', value: '2 kez' }, { label: 'İstemedim', value: '1 kez' }],
        enough: true, need: '',
      },
      {
        key: 'reject', title: 'Ebeveynin onaylamadıkları', headline: '5 kez', headlineNote: 'onaylanmadı', tag: tagOf('few', true),
        evaluation: ['Ebeveyn 5 kez onaylamadı; 3 tanesinde not yazdı.', '3 tanesi "Diş fırçalama" adımında.'],
        advice: ['"Diş fırçalama" adımında neyin "yapıldı" sayılacağını aileyle netleştirin.'],
        rows: [{ label: 'Diş fırçalama', value: '3 kez' }, { label: 'Çanta hazırlama', value: '2 kez' }],
        notes: [
          { date: '2026-11-27', step: 'Diş fırçalama', text: 'Yalnız ön dişleri fırçaladı.' },
          { date: '2026-11-20', step: 'Çanta hazırlama', text: 'Defterini koymayı unuttu.' },
          { date: '2026-11-12', step: 'Diş fırçalama', text: 'Bir dakikadan kısa sürdü.' },
        ],
        enough: true, need: '',
      },
    ],
  };
}
