// Hedef davranış formu › öneri sistemi (7 Aralık 2026; ortak akislar.md 24.1). Yapay zekâ ve ağ yok: uzmanın yazdığı ad
// cihazda, kurallı bir kütüphaneyle (ortak veri/hedef_davranis_kutuphanesi.json → src/data/behaviorLibrary.json) eşleştirilir.
// Saf modül (React yok): kütüphane ve hazır adım kataloğu argüman olarak gelir; testler JSON'u dosyadan okur.
// Eşleme (kalite denetimi 7 Aralık 2026, docs/arastirma/oneri-sistemi-benchmark.md):
// - Kök sözcüğün başıyla eşleşir (Türkçe ekler: "ekranı" → "ekran", "ağlıyor" → "ağl"); 2 harf ve kısası tam sözcük ister ("su", "tv").
// - Türkçe harfsiz yazım da eşleşir ("agliyor" → "ağl", "isiriyor" → "ısır"); tersi eşleşmez ("dışarı" "diş" değildir).
// - Sonu p / ç / t / k olan 4+ harfli kök yumuşamış biçimi de bulur ("tırnak" → "tırnağını", "kitap" → "kitabı").
// - Boşluklu kök bir sözcük öbeğidir: her parçası ayrı bir sözcükte geçmeli ("ev iş", "ders çalış"); tek kökten güçlüdür.
// - 6+ harfli kökte tek harf yazım hatası (ekleme, eksik, değişik, yer değiştirme) daha düşük puanla sayılır.
// Puan: güçlü kök +3 (öbek +1 / ek parça), zayıf kök +1, yazım hatasıyla güçlü +2, zayıf +0,5; her kök bir kez.
// En az MIN_SCORE aday, CONFIDENT_SCORE ve üstü "emin"; en iyi iki aday eşit ve öncelik de eşitse emin olunmadıkça öneri yok.

import { lowerTr, upperTr } from './trCase.ts';
export type LogKind = 'frequency' | 'abc' | 'duration';
export type Dir = 'increase' | 'decrease';
export type LibraryEntry = {
  key: string; kind: 'behavior' | 'habit'; title: string;
  stems: string[]; hints: string[]; direction: Dir;
  log: LogKind; logWhy: string; description: string;
  strategies: string[]; antecedents: string[]; consequences: string[];
  routine?: { note: string; find: string[] };
  themes?: string[];                 // ilişkili hazır rutin konuları (sürüm 3; öneri motoru, src/lib/recEngine.ts)
  pair?: string[];                   // azaltılacak davranışın yerine öğretilebilecek karşı davranış kayıtları (sürüm 3)
};
export type Library = { version: number; entries: LibraryEntry[] };
export type Intent = { habit: boolean; direction: Dir | null; aim: boolean };
export type Suggestion = {
  entry: LibraryEntry | null; score: number; confident: boolean; habit: boolean;
  direction: Dir | null; directionConfident: boolean;
  name: string | null;               // önerilen ad (kütüphane adı; yazılanla aynıysa null)
  alternatives: LibraryEntry[];      // en çok 2 öteki aday
};
export type StepTemplate = { key: string; title: string; emoji: string; category: string; ages: string[]; skill: string; difficulty?: string; coins?: number };

export const STRONG = 3;
export const WEAK = 1;
export const FUZZY_STRONG = 2;
export const FUZZY_WEAK = 0.5;
export const FUZZY_MIN = 6;          // yazım hatası toleransı yalnız bu uzunluk ve üstündeki köklerde
export const MIN_SCORE = 3;
export const CONFIDENT_SCORE = 4;
export const MIN_LETTERS = 4;
export const MAX_STEPS = 4;

// ---------------------------------------------------------------- harf ve sözcük

const FOLD: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
/** Türkçe harfleri ASCII karşılığına indirir ("ağlıyor" → "agliyor"). */
export const fold = (s: string) => s.replace(/[çğıöşüâîû]/g, (c) => FOLD[c] ?? c);
const TR_LETTER = /[çğıöşüÇĞİÖŞÜ]/;

// Türkçe harf hiç yoksa (İngilizce klavye) "I" → "i"; varsa Türkçe kuralı ("I" → "ı"). Kesme işareti sözcüğü bölmez ("Ali'nin").
export function normalize(text: string): string[] {
  const low = TR_LETTER.test(text) ? lowerTr(text) : text.toLowerCase();
  return low.replace(/['’`]/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
}

// yazılan harf kökün harfiyle aynı ya da onun Türkçe harfsiz biçimi ("a" ↔ "â" de)
const charOk = (typed: string, stem: string) => typed === stem || FOLD[stem] === typed || (FOLD[typed] === stem && 'âîû'.includes(typed));
function startsLike(token: string, stem: string): boolean {
  if (token.length < stem.length) return false;
  for (let i = 0; i < stem.length; i++) if (!charOk(token[i], stem[i])) return false;
  return true;
}
const SOFT: Record<string, string> = { p: 'b', ç: 'c', t: 'd', k: 'ğ' };
// kökün biçimleri: kendisi ve (4+ harfte) yumuşamış sonu
function forms(stem: string): string[] {
  const last = stem[stem.length - 1];
  return stem.length >= 4 && SOFT[last] ? [stem, stem.slice(0, -1) + SOFT[last]] : [stem];
}
// tek sözcük: 2 harf ve kısası tam sözcük, öteki sözcüğün başı; inPhrase'te kısa parça da sözcük başı ("ev" → "evden")
function wordHit(token: string, stem: string, inPhrase = false): boolean {
  if (stem.length <= 2 && !inPhrase) return token === stem || (token.length === stem.length && startsLike(token, stem));
  return forms(stem).some((f) => startsLike(token, f));
}

// Damerau (bitişik yer değiştirme) uzaklığı ≤ 1 mi
function within1(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) {
    if (a.slice(i + 1) === b.slice(i + 1)) return true;                                   // değişik harf
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);  // yer değiştirme
  }
  const [long, short] = a.length > b.length ? [a, b] : [b, a];
  return long.slice(i + 1) === short.slice(i);                                            // eksik / fazla harf
}
// yazım hatalı sözcük başı: sözcüğün kök uzunluğu ±1 harflik başı kökten bir harf farklı
function fuzzyHit(token: string, stem: string): boolean {
  if (stem.length < FUZZY_MIN || token.length < FUZZY_MIN - 1) return false;
  const t = fold(token), s = fold(stem);
  for (let n = s.length - 1; n <= s.length + 1; n++) if (n <= t.length && within1(t.slice(0, n), s)) return true;
  return false;
}

type Hit = 'exact' | 'fuzzy' | null;
// kökler kütüphanenin sabit sözcükleri: her biri bir kez hazırlanır
const PARTS = new Map<string, string[]>();
const stemParts = (stem: string) => { let p = PARTS.get(stem); if (!p) PARTS.set(stem, p = lowerTr(stem).split(/\s+/).filter(Boolean)); return p; };
// kök (ya da boşluklu öbek) sözcüklerde geçiyor mu; öbekte her parça ayrı bir sözcükte
function stemHit(tokens: string[], stem: string, fuzzy: boolean): Hit {
  const parts = stemParts(stem);
  if (parts.length === 1) {
    if (tokens.some((t) => wordHit(t, parts[0]))) return 'exact';
    return fuzzy && tokens.some((t) => fuzzyHit(t, parts[0])) ? 'fuzzy' : null;
  }
  const used = new Set<number>();
  let typo = false;
  for (const p of parts) {
    let at = tokens.findIndex((t, i) => !used.has(i) && wordHit(t, p, true));
    // öbekte en çok bir parça yazım hatalı olabilir
    if (at < 0 && fuzzy && !typo) { at = tokens.findIndex((t, i) => !used.has(i) && fuzzyHit(t, p)); typo = at >= 0; }
    if (at < 0) return null;
    used.add(at);
  }
  return typo ? 'fuzzy' : 'exact';
}
const hasStem = (tokens: string[], stem: string) => stemHit(tokens, stem, false) !== null;
const hasAny = (tokens: string[], stems: string[]) => stems.some((s) => hasStem(tokens, s));

// ---------------------------------------------------------------- niyet

// olumsuz fiil: "beklememe", "uymuyor", "paylaşmaz", "dinlemeyen" (yapma / bekleme gibi ad biçimleri olumsuz sayılmaz)
const NEGATION = /(mama|meme|mamak|memek|mamasi|memesi|mamayi|memeyi|mamasini|memesini|maz|mez|mayan|meyen)$|(miyor|muyor)/;
export const negated = (token: string) => token.length > 4 && NEGATION.test(fold(token));

const HABIT = ['alışkanl', 'rutin', 'düzen', 'düzenli', 'günlük', 'her gün', 'her akşam', 'her sabah', 'öz bakım', 'özbakım'];
// yön sözcükleri: "başla" ve "öğren" yön göstermez ("ağlamaya başlıyor", "kötü söz öğrendi")
const UP = ['kazandır', 'kazanmas', 'kazanım', 'artır', 'arttır', 'artması', 'geliştir', 'güçlendir', 'çoğalt', 'öğret', 'öğrenmes', 'teşvik', 'destekle'];
const DOWN = ['azalt', 'azalma', 'bırak', 'önle', 'engelle', 'durdur', 'söndür', 'vazgeç', 'son ver', 'ortadan kaldır'];
// adın "hedef" biçimi (davranışın kendisi değil): kazandırmak, azaltmak, … alışkanlığı
const AIM = ['kazandır', 'kazanma', 'kazanması', 'azalt', 'geliştir', 'sağla', 'alışkanl', 'edinme', 'edinmesi', 'artır', 'arttır', 'öğretme', 'öğretil', 'öğrenmes', 'öğrenmek', 'önleme', 'engelleme', 'güçlendir', 'söndür'];

export function intent(text: string): Intent {
  const tokens = normalize(text);
  const habit = hasAny(tokens, HABIT);
  const live = tokens.filter((t) => !negated(t));   // "başlamama", "bırakmıyor" yönü göstermez
  const up = hasAny(live, UP);
  const down = hasAny(live, DOWN);
  const direction: Dir | null = up && !down ? 'increase' : down && !up ? 'decrease' : null;
  const last = tokens[tokens.length - 1] ?? '';
  const aim = (tokens.length > 1 && /(mak|mek)$/.test(last)) || tokens.some((t) => AIM.some((s) => wordHit(t, s)));
  return { habit, direction, aim };
}

// Hedef sözcüklerini çıkarır: "spor yapma alışkanlığı kazandırmak" → "Spor yapma". Değişmediyse ya da boş kaldıysa null.
const NAME_DROP = [...AIM, 'davranış', 'rutin', 'düzenli', 'beceri', 'bırakmak', 'bırakması', 'bıraktır', 'azaltılma', 'artırılma'];
export function cleanName(text: string): string | null {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const kept = words.filter((w) => {
    const t = normalize(w)[0];
    return !t || !NAME_DROP.some((s) => wordHit(t, s));
  });
  if (!kept.length || kept.length === words.length) return null;
  const out = kept.join(' ').replace(/[\s,.;:–-]+$/, '');
  if (!out) return null;
  return upperTr(out.charAt(0)) + out.slice(1);
}

// ---------------------------------------------------------------- puan ve öneri

/** Bir kaydın yazılan metne puanı (testler ve ölçüm için dışa açık). */
export function scoreEntry(e: LibraryEntry, text: string): number {
  return scoreOf(e, normalize(text));
}
function scoreOf(e: LibraryEntry, tokens: string[]): number {
  let s = 0;
  for (const st of new Set(e.stems)) {
    const h = stemHit(tokens, st, true);
    const extra = st.trim().split(/\s+/).length - 1;
    if (h === 'exact') s += STRONG + extra;
    else if (h === 'fuzzy') s += FUZZY_STRONG + extra;
  }
  for (const st of new Set(e.hints)) {
    const h = stemHit(tokens, st, true);
    if (h === 'exact') s += WEAK;
    else if (h === 'fuzzy') s += FUZZY_WEAK;
  }
  return s;
}

const letters = (text: string) => normalize(text).join('').length;

export function suggest(text: string, library: Library, _opts?: Record<string, never>): Suggestion | null {
  if (letters(text) < MIN_LETTERS) return null;
  const tokens = normalize(text);
  const it = intent(text);
  const neg = tokens.some(negated);
  // eşitlikte: yazılan yön > alışkanlık / davranış > olumsuz fiil → azaltılacak, değilse artırılacak > kütüphane sırası
  const pref = (e: LibraryEntry) =>
    (it.direction ? (e.direction === it.direction ? 4 : 0) : 0)
    + (it.habit ? (e.kind === 'habit' ? 2 : 0) : 0)
    + ((neg ? e.direction === 'decrease' : e.direction === 'increase') ? 1 : 0);
  const ranked = library.entries
    .map((e, i) => ({ e, i, score: scoreOf(e, tokens), p: pref(e) }))
    .filter((x) => x.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score || b.p - a.p || a.i - b.i);
  const top = ranked[0];
  const second = ranked[1];
  // iki aday aynı puan ve öncelikte, ikisi de emin değil: hangisi olduğu belli değil, yanlış öneri vermektense hiç verme
  const tie = !!top && !!second && second.score === top.score && second.p === top.p && top.score < CONFIDENT_SCORE;
  if (!top || tie) {
    // kütüphanede yok ama alışkanlık: rutin önerisi (azaltılacak bir alışkanlık rutinle izlenmez)
    if (!it.habit || it.direction === 'decrease') return null;
    return { entry: null, score: 0, confident: false, habit: true, direction: 'increase', directionConfident: true, name: null, alternatives: [] };
  }
  const entry = top.e;
  const confident = top.score >= CONFIDENT_SCORE;
  const direction = it.direction ?? entry.direction;
  const same = lowerTr(entry.title).trim() === lowerTr(text).trim();
  return {
    entry, score: top.score, confident,
    // rutin önerisi yalnız artırılacak hedefte: "tırnak yeme alışkanlığı" bir alışkanlık değil, azaltılacak davranış
    habit: direction === 'increase' && (entry.kind === 'habit' || it.habit),
    direction,
    directionConfident: confident || it.direction !== null,
    name: same ? null : entry.title,
    alternatives: ranked.slice(1, 3).map((x) => x.e),
  };
}

// ---------------------------------------------------------------- rutin adımları

// Kütüphanesiz alışkanlıkta aranacak kökler: hedef sözcükleri çıkmış adın 3+ harfli, genel olmayan sözcüklerinin ilk 5 harfi
const STEP_STOP = ['yap', 'etm', 'eder', 'olm', 'çalış', 'kendi', 'her', 'gün', 'akşam', 'sabah', 'düzen', 'iste', 'bece', 'saat', 'süre', 'zaman'];
export function stemsFromText(text: string): string[] {
  const base = cleanName(text) ?? text;
  return normalize(base)
    .filter((t) => t.length >= 3 && !negated(t) && !STEP_STOP.some((s) => wordHit(t, s)))
    .map((t) => t.slice(0, 5));
}

// Hazır adım kataloğundan (taskTemplates.json) köklere uyan, çocuğun yaş grubuna uygun en çok MAX_STEPS adım.
// Kökler sırayla birer birer (çeşit olsun: "spor", "dans", "bisiklet" …); bir kökün ikinci adımı ancak öteki kökler bitince.
export function findSteps<T extends StepTemplate>(stems: string[], templates: T[], band: string | null): T[] {
  const fit = templates.filter((t) => !band || t.ages.includes(band));
  const lists = stems.map((st) => fit.filter((t) => hasStem(normalize(t.title), lowerTr(st))));
  const out: T[] = [];
  for (let round = 0; out.length < MAX_STEPS && lists.some((l) => l.length > round); round++) {
    for (const l of lists) {
      const t = l[round];
      if (t && !out.includes(t)) out.push(t);
      if (out.length >= MAX_STEPS) break;
    }
  }
  return out;
}

// Öneriyi listeye ekler: önce boş kutulara, sonra sona; aynısı (büyük / küçük harf farkı olmadan) varsa atlanır; en çok max.
export function fillSlots(current: string[], add: string[], max: number): string[] {
  const out = [...current];
  const has = (s: string) => out.some((v) => lowerTr(v.trim()) === lowerTr(s.trim()));
  for (const s of add) {
    if (!s.trim() || has(s)) continue;
    const empty = out.findIndex((v) => !v.trim());
    if (empty >= 0) out[empty] = s;
    else if (out.length < max) out.push(s);
  }
  return out;
}

// Listede henüz olmayan öneriler
export const missingFrom = (current: string[], items: string[]) =>
  items.filter((s) => !current.some((v) => lowerTr(v.trim()) === lowerTr(s)));
