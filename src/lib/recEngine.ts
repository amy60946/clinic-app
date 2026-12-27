// Öneri motoru (13 Aralık 2026; ortak akislar.md 24.2, araştırma notu docs/arastirma/oneri-motoru-2026-12.md).
// Uzmanın işini kolaylaştırmak için üç öneri, aynı kurallarla:
//   1. Hedef davranış: ailenin bildirdiği ama bir hedefe bağlı olmayan olaylar + azaltılacak hedefin "yerine geçecek" karşı davranışı.
//   2. Rutin: etkin hedef davranışların ilişkili olduğu hazır rutin konuları (kütüphane 'themes').
//   3. Adım: hedef alışkanlığın adımları + ailenin zorlandığı adımın yerine aynı beceride daha kolay bir adım.
// İlkeler (Smart Reply ve klinik karar destek kartları; notta kaynakları): en çok 3 öneri, emin değilse hiç gösterme, her önerinin
// yanında neden önerildiği, hiçbiri kendiliğinden uygulanmaz, ailede olan / bekleyen / ailenin eklemediği / uzmanın gizlediği tekrar
// gelmez. Yapay zekâ ve ağ yok: hesap cihazda, sunucudan zaten okunan satırlarla. Saf modül (React yok), testi tests/recEngine.test.mjs.
import { suggest, findSteps, normalize, MIN_SCORE, type Library, type LibraryEntry, type Dir, type StepTemplate } from './behaviorSuggest.ts';
import { byText, lowerTr, upperTr } from './trCase.ts';

export const MAX_RECS = 3;               // bir yerde en çok kaç öneri (Smart Reply 3; uyarı yorgunluğu)
export const FAMILY_DAYS = 56;           // ailenin bildirimlerine bakılan dönem (8 hafta)
export const FAMILY_MIN_DAYS = 2;        // kütüphanede olan davranış en az kaç ayrı günde bildirilmeli
export const FREE_TEXT_MIN_DAYS = 3;     // kütüphanede olmayan, ailenin kendi yazdığı davranış için
export const RECENT_DAYS = 14;
export const ADHERENCE_DAYS = 14;        // zorlanılan adım: son 14 tam gün
export const ADHERENCE_MIN_PLANNED = 5;
export const ADHERENCE_LOW = 40;         // yüzde; altındaysa daha kolay adım önerilir
export const DECLINE_MEMORY_DAYS = 60;   // ailenin eklemediği öneri bu süre tekrar önerilmez

export type RecSource = 'family' | 'pair' | 'goal' | 'easier' | 'start';
export type Rec<T> = { key: string; item: T; score: number; source: RecSource; reasons: string[] };

// ---------------------------------------------------------------- yardımcılar

const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
/** ISO zamanı Türkiye günü (YYYY-MM-DD) */
export const trDay = (iso: string) => new Date(Date.parse(iso) + 3 * 3600e3).toISOString().slice(0, 10);
const shortDay = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
export const addDays = (d: string, n: number) => {
  const t = new Date(`${d}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};
export const titleKey = (s: string) => lowerTr(s.trim()).replace(/\s+/g, ' ');
const quote = (s: string) => `"${s.trim()}"`;

/** Bir adın kütüphane kaydı: yalnız eşitliksiz, en az MIN_SCORE eşleşme (suggest'in kuralı) */
export function entryOf(text: string, library: Library): LibraryEntry | null {
  const s = suggest(text, library);
  return s?.entry && s.score >= MIN_SCORE ? s.entry : null;
}

// Puan sırası, eşitlikte kaynağın önceliği ve anahtar (her çalışmada aynı sıra)
const SOURCE_ORDER: RecSource[] = ['family', 'goal', 'easier', 'pair', 'start'];
function sortRecs<T>(list: Rec<T>[]): Rec<T>[] {
  return [...list].sort((a, b) => b.score - a.score || SOURCE_ORDER.indexOf(a.source) - SOURCE_ORDER.indexOf(b.source) || byText(a.key, b.key));
}
// Çeşitlilik: aynı kaynaktan en çok `perSource` öneri, sonra kalan yerler sırayla dolar
export function pickDiverse<T>(list: Rec<T>[], max = MAX_RECS, perSource = 2): Rec<T>[] {
  const sorted = sortRecs(list);
  const out: Rec<T>[] = [];
  const count = new Map<RecSource, number>();
  for (const r of sorted) {
    if (out.length >= max) break;
    if ((count.get(r.source) ?? 0) >= perSource) continue;
    out.push(r);
    count.set(r.source, (count.get(r.source) ?? 0) + 1);
  }
  for (const r of sorted) if (out.length < max && !out.includes(r)) out.push(r);
  return out;
}

// ---------------------------------------------------------------- 1. hedef davranış

export type TargetLike = { title: string; archived: boolean; direction?: Dir };
export type IncidentLike = { behavior_id: string | null; other_behavior: string; occurred_at: string };
export type AbcLike = { behavior: string; occurred_at: string; goal_id?: string | null };
export type BehaviorRec = { entry: LibraryEntry | null; name: string; direction: Dir };

export type BehaviorInput = {
  library: Library; targets: TargetLike[]; incidents: IncidentLike[]; abc: AbcLike[];
  hidden: string[]; today: string;
};

/** Var olan hedeflerin (arşiv dahil) kütüphane anahtarları ve adları: bunlar tekrar önerilmez */
function takenBehaviors(targets: TargetLike[], library: Library) {
  const keys = new Set<string>();
  const titles = new Set<string>();
  for (const t of targets) {
    titles.add(titleKey(t.title));
    const e = entryOf(t.title, library);
    if (e) keys.add(e.key);
  }
  return { keys, titles };
}

export function behaviorRecs(inp: BehaviorInput): Rec<BehaviorRec>[] {
  const { library, targets, today } = inp;
  const hidden = new Set(inp.hidden);
  const taken = takenBehaviors(targets, library);
  const since = addDays(today, -FAMILY_DAYS);
  const recent = addDays(today, -RECENT_DAYS);
  const recs: Rec<BehaviorRec>[] = [];

  // a. Ailenin bildirdikleri: hedefe bağlı olmayan olaylar ("Hiçbiri") ve eski "Davranış kaydı" (abc_events, hedefsiz)
  const texts: { text: string; day: string }[] = [
    ...inp.incidents.filter((i) => !i.behavior_id && i.other_behavior.trim()).map((i) => ({ text: i.other_behavior, day: trDay(i.occurred_at) })),
    ...inp.abc.filter((e) => !e.goal_id && e.behavior.trim()).map((e) => ({ text: e.behavior, day: trDay(e.occurred_at) })),
  ].filter((x) => x.day >= since && x.day <= today);
  const groups = new Map<string, { entry: LibraryEntry | null; name: string; days: Set<string> }>();
  for (const x of texts) {
    const entry = entryOf(x.text, library);
    const norm = normalize(x.text).join(' ');
    if (!entry && normalize(x.text).join('').length < 4) continue;
    const key = entry ? entry.key : `text:${norm}`;
    const g = groups.get(key) ?? { entry, name: entry?.title ?? x.text.trim().replace(/[.!]+$/, ''), days: new Set<string>() };
    g.days.add(x.day);
    groups.set(key, g);
  }
  for (const [key, g] of groups) {
    const n = g.days.size;
    if (n < (g.entry ? FAMILY_MIN_DAYS : FREE_TEXT_MIN_DAYS)) continue;
    if (hidden.has(key) || (g.entry && taken.keys.has(g.entry.key)) || taken.titles.has(titleKey(g.name))) continue;
    const last = [...g.days].sort().pop()!;
    const name = g.entry ? g.entry.title : upperTr(g.name.charAt(0)) + g.name.slice(1);
    recs.push({
      key, source: 'family',
      score: 10 + Math.min(n, 6) + (last >= recent ? 2 : 0),
      item: { entry: g.entry, name, direction: g.entry?.direction ?? 'decrease' },
      reasons: [`Aile son 8 haftada ${n} ayrı gün bildirdi, en son ${shortDay(last)}`, ...(g.entry ? [] : ['Ailenin kendi yazdığı ad'])],
    });
  }

  // b. Yerine geçecek davranış: azaltılacak etkin hedefin karşı davranışı (kütüphane 'pair'); her hedef için ilk uygun olan
  const byKey = new Map(library.entries.map((e) => [e.key, e]));
  for (const t of targets) {
    if (t.archived || t.direction === 'increase') continue;
    const e = entryOf(t.title, library);
    if (!e?.pair?.length || e.direction !== 'decrease') continue;
    const p = e.pair.map((k) => byKey.get(k)).find((x) => x && !taken.keys.has(x.key) && !hidden.has(x.key) && !recs.some((r) => r.key === x.key));
    if (!p) continue;
    recs.push({
      key: p.key, source: 'pair', score: 8,
      item: { entry: p, name: p.title, direction: 'increase' },
      reasons: [`${quote(t.title)} azalırken yerine öğretilecek davranış`],
    });
  }
  return pickDiverse(recs);
}

// ---------------------------------------------------------------- 2–3. rutin ve adım

export type RoutineLike = { key: string; title: string; theme?: string; ages: string[]; source: 'catalog' | 'own'; tasks: { title: string; template_key: string | null }[] };
export type SuggestionLike = { title: string; status: 'draft' | 'pending' | 'accepted' | 'declined'; template_key?: string | null; routine_key?: string | null; decided_at?: string | null; created_at: string };
export type TaskLike = { id: string; title: string };
export type Rate = { planned: number; approved: number };

export type PlanInput = {
  library: Library; band: string | null; targets: TargetLike[];
  routines: RoutineLike[]; templates: (StepTemplate & { difficulty?: string })[];
  tasks: TaskLike[]; suggestions: SuggestionLike[];
  rates: Record<string, Rate>;          // adım kimliği → son ADHERENCE_DAYS tam gün (çağıran metrics.taskSetRate ile hesaplar)
  hidden: string[]; today: string;
};

const fitsBand = (ages: string[], band: string | null) => !band || !ages.length || ages.includes(band);

// Ailede olan, öneride bekleyen ve ailenin yakında eklemediği adlar / şablonlar / rutinler
function familyState(inp: PlanInput) {
  const has = new Set(inp.tasks.map((t) => titleKey(t.title)));
  const declinedSince = addDays(inp.today, -DECLINE_MEMORY_DAYS);
  const blockedTitles = new Set<string>(has);
  const blockedTemplates = new Set<string>();
  const blockedRoutines = new Set<string>();
  for (const s of inp.suggestions) {
    const recent = s.status !== 'declined' || (s.decided_at ?? s.created_at).slice(0, 10) >= declinedSince;
    if (!recent) continue;
    blockedTitles.add(titleKey(s.title));
    if (s.template_key) blockedTemplates.add(s.template_key);
    if (s.routine_key) blockedRoutines.add(s.routine_key);
  }
  return { has, blockedTitles, blockedTemplates, blockedRoutines };
}

// Etkin hedeflerin kütüphane kayıtları (ad sırasıyla)
function activeGoals(inp: PlanInput) {
  return inp.targets.filter((t) => !t.archived).flatMap((t) => {
    const e = entryOf(t.title, inp.library);
    return e ? [{ title: t.title, entry: e }] : [];
  });
}

export type RoutineRec = { routine: RoutineLike; fresh: number };

export function routineRecs(inp: PlanInput): Rec<RoutineRec>[] {
  const hidden = new Set(inp.hidden);
  const st = familyState(inp);
  const goals = activeGoals(inp);
  const recs: Rec<RoutineRec>[] = [];
  const seenTheme = new Set<string>();
  for (const r of inp.routines) {
    if (r.source !== 'catalog' || !fitsBand(r.ages, inp.band) || hidden.has(r.key) || st.blockedRoutines.has(r.key)) continue;
    // ailede ya da öneride olmayan adım sayısı: ikiden azsa rutin önermenin anlamı yok
    const fresh = r.tasks.filter((t) => !st.blockedTitles.has(titleKey(t.title)) && !(t.template_key && st.blockedTemplates.has(t.template_key))).length;
    if (fresh < 2) continue;
    const linked = goals.filter((g) => r.theme && g.entry.themes?.includes(r.theme));
    let source: RecSource | null = null;
    let score = 0;
    const reasons: string[] = [];
    if (linked.length) {
      source = 'goal';
      score = 10 + linked.length;
      reasons.push(`Hedef davranış: ${linked.slice(0, 2).map((g) => quote(g.title)).join(', ')}`);
    } else if (!inp.tasks.length && !goals.some((g) => g.entry.themes?.length) && (r.theme === 'morning' || r.theme === 'evening')) {
      source = 'start';
      score = 3;
      reasons.push('Ailede henüz adım yok; başlamak için');   // yalnız rutine bağlanacak bir hedef davranış yokken
    }
    if (!source || (r.theme && seenTheme.has(r.theme))) continue;
    if (r.theme) seenTheme.add(r.theme);
    reasons.push(fresh === r.tasks.length ? `${fresh} adım, çocuğun yaşına uygun` : `${fresh} adımı ailede yok, çocuğun yaşına uygun`);
    recs.push({ key: r.key, source, score, item: { routine: r, fresh }, reasons });
  }
  return pickDiverse(recs, 2, 2);
}

export type StepRec<T> = { template: T };
const DIFF_RANK: Record<string, number> = { easy: 0, medium: 1, hard: 2 };
// Adın sözcük başları (5 harf): aynı konudaki daha kolay adımı bulmak için
const heads = (s: string) => new Set(normalize(s).filter((t) => t.length >= 4).map((t) => t.slice(0, 5)));

export function stepRecs<T extends StepTemplate & { difficulty?: string }>(inp: PlanInput & { templates: T[] }): Rec<StepRec<T>>[] {
  const hidden = new Set(inp.hidden);
  const st = familyState(inp);
  const tpl = inp.templates as T[];
  const free = (t: T) => fitsBand(t.ages, inp.band) && !hidden.has(t.key) && !st.blockedTemplates.has(t.key) && !st.blockedTitles.has(titleKey(t.title));
  const recs: Rec<StepRec<T>>[] = [];
  const used = new Set<string>();
  const push = (r: Rec<StepRec<T>>) => { if (used.has(r.key)) return; used.add(r.key); recs.push(r); };

  // a. Hedef alışkanlığın adımları (kütüphane 'routine.find'): her hedef için en çok 2
  for (const g of activeGoals(inp)) {
    if (!g.entry.routine?.find.length) continue;
    const found = findSteps(g.entry.routine.find, tpl.filter(free), inp.band).slice(0, 2);
    for (const t of found) push({ key: t.key, source: 'goal', score: 9, item: { template: t }, reasons: [`Hedef davranış: ${quote(g.title)}`] });
  }

  // b. Ailenin zorlandığı adım: son 14 tam günde en az 5 kez planlı, onay oranı %40'ın altında → aynı becerinin daha kolay adımı
  const byTitle = new Map(tpl.map((t) => [titleKey(t.title), t]));
  const struggling = inp.tasks
    .map((t) => ({ t, r: inp.rates[t.id] }))
    .filter((x) => x.r && x.r.planned >= ADHERENCE_MIN_PLANNED && (x.r.approved / x.r.planned) * 100 < ADHERENCE_LOW)
    .sort((a, b) => a.r.approved / a.r.planned - b.r.approved / b.r.planned);
  for (const { t, r } of struggling) {
    const src = byTitle.get(titleKey(t.title));
    if (!src?.difficulty || DIFF_RANK[src.difficulty] === undefined || DIFF_RANK[src.difficulty] === 0) continue;
    const words = heads(t.title);
    const easier = tpl
      .filter((x) => free(x) && x.skill === src.skill && x.key !== src.key && DIFF_RANK[x.difficulty ?? ''] < DIFF_RANK[src.difficulty!])
      .map((x) => ({ x, common: [...heads(x.title)].filter((w) => words.has(w)).length }))
      .sort((a, b) => b.common - a.common)[0]?.x;
    if (!easier) continue;
    const pct = Math.round((r.approved / r.planned) * 100);
    push({
      key: easier.key, source: 'easier', score: 9 + (pct < 20 ? 1 : 0), item: { template: easier },
      reasons: [`${quote(t.title)} son 14 günde %${pct} onaylandı; aynı becerinin daha kolay bir adımı`],
    });
  }
  return pickDiverse(recs, MAX_RECS, 2);
}

/** Aileye öner sayfasının tek listesi: rutinler önce, sonra adımlar; toplam en çok MAX_RECS */
export function planRecs<T extends StepTemplate & { difficulty?: string }>(inp: PlanInput & { templates: T[] }) {
  const routines = routineRecs(inp);
  const steps = stepRecs(inp).slice(0, Math.max(0, MAX_RECS - routines.length));
  return { routines, steps };
}
