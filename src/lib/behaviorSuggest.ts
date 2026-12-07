// Hedef davranış formu › öneri sistemi (7 Aralık 2026; ortak akislar.md 24.1). Yapay zekâ ve ağ yok: uzmanın yazdığı ad
// cihazda, kurallı bir kütüphaneyle (ortak veri/hedef_davranis_kutuphanesi.json → src/data/behaviorLibrary.json) eşleştirilir.
// Saf modül (React yok): kütüphane ve hazır adım kataloğu argüman olarak gelir; testler JSON'u dosyadan okur.
// Eşleme: sözcük başıyla kök (Türkçe ekler: "ekranı" → "ekran", "ağlıyor" → "ağl"); 2 harf ve kısa kök tam sözcük ister ("su", "tv").
// Güçlü kök +3, zayıf kök +1 (her kök bir kez); en az MIN_SCORE ile aday, CONFIDENT_SCORE ve üstü "emin".

export type LogKind = 'frequency' | 'abc' | 'duration';
export type Dir = 'increase' | 'decrease';
export type LibraryEntry = {
  key: string; kind: 'behavior' | 'habit'; title: string;
  stems: string[]; hints: string[]; direction: Dir;
  log: LogKind; logWhy: string; description: string;
  strategies: string[]; antecedents: string[]; consequences: string[];
  routine?: { note: string; find: string[] };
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
export const MIN_SCORE = 3;
export const CONFIDENT_SCORE = 4;
export const MIN_LETTERS = 4;
export const MAX_STEPS = 4;

export function normalize(text: string): string[] {
  return text.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
}

// kök sözcüğün başıyla eşleşir; 2 harf ve kısası tam sözcük ister
const hit = (token: string, stem: string) => (stem.length <= 2 ? token === stem : token.startsWith(stem));
const hasStem = (tokens: string[], stem: string) => tokens.some((t) => hit(t, stem));

// olumsuz fiil: "beklememe", "uymuyor", "paylaşmaz" (yapma / bekleme gibi ad biçimleri olumsuz sayılmaz)
const NEGATION = /(mama|meme|mamak|memek|maz|mez)$|(mıyor|miyor|muyor|müyor)/;
export const negated = (token: string) => token.length > 4 && NEGATION.test(token);

const HABIT = ['alışkanl', 'rutin', 'düzen'];
const UP = ['kazan', 'artır', 'arttır', 'geliştir', 'başla', 'öğren'];
const DOWN = ['azalt', 'bırak', 'önle', 'engelle', 'durdur'];
// adın "hedef" biçimi (davranışın kendisi değil): kazandırmak, azaltmak, … alışkanlığı
const AIM = ['kazandır', 'kazanma', 'kazanması', 'azalt', 'geliştir', 'sağla', 'alışkanl', 'edinme', 'edinmesi', 'artır', 'arttır', 'öğretme', 'önleme', 'engelleme'];

export function intent(text: string): Intent {
  const tokens = normalize(text);
  const habit = tokens.some((t) => HABIT.some((s) => t.startsWith(s))) || tokens.some((t, i) => t === 'her' && (tokens[i + 1] ?? '').startsWith('gün'));
  const live = tokens.filter((t) => !negated(t));   // "başlamama", "bırakmıyor" yönü göstermez
  const up = live.some((t) => UP.some((s) => t.startsWith(s)));
  const down = live.some((t) => DOWN.some((s) => t.startsWith(s)));
  const direction: Dir | null = up && !down ? 'increase' : down && !up ? 'decrease' : null;
  const last = tokens[tokens.length - 1] ?? '';
  const aim = (tokens.length > 1 && /(mak|mek)$/.test(last)) || tokens.some((t) => AIM.some((s) => t.startsWith(s)));
  return { habit, direction, aim };
}

// Hedef sözcüklerini çıkarır: "spor yapma alışkanlığı kazandırmak" → "Spor yapma". Değişmediyse ya da boş kaldıysa null.
const NAME_DROP = [...AIM, 'davranış'];
export function cleanName(text: string): string | null {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const kept = words.filter((w) => {
    const t = normalize(w)[0];
    return !t || !NAME_DROP.some((s) => t.startsWith(s));
  });
  if (!kept.length || kept.length === words.length) return null;
  const out = kept.join(' ').replace(/[\s,.;:–-]+$/, '');
  if (!out) return null;
  return out.charAt(0).toLocaleUpperCase('tr') + out.slice(1);
}

function scoreOf(e: LibraryEntry, tokens: string[]): number {
  let s = 0;
  for (const st of new Set(e.stems)) if (hasStem(tokens, st)) s += STRONG;
  for (const h of new Set(e.hints)) if (hasStem(tokens, h)) s += WEAK;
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
    .map((e, i) => ({ e, i, score: scoreOf(e, tokens) }))
    .filter((x) => x.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score || pref(b.e) - pref(a.e) || a.i - b.i);
  const top = ranked[0];
  if (!top) {
    if (!it.habit) return null;
    return { entry: null, score: 0, confident: false, habit: true, direction: 'increase', directionConfident: true, name: null, alternatives: [] };
  }
  const entry = top.e;
  const confident = top.score >= CONFIDENT_SCORE;
  const same = entry.title.toLocaleLowerCase('tr').trim() === text.toLocaleLowerCase('tr').trim();
  return {
    entry, score: top.score, confident,
    habit: it.habit || entry.kind === 'habit',
    direction: it.direction ?? entry.direction,
    directionConfident: confident || it.direction !== null,
    name: same ? null : entry.title,
    alternatives: ranked.slice(1, 3).map((x) => x.e),
  };
}

// Kütüphanesiz alışkanlıkta aranacak kökler: hedef sözcükleri çıkmış adın 3+ harfli sözcüklerinin ilk 5 harfi
export function stemsFromText(text: string): string[] {
  const base = cleanName(text) ?? text;
  return normalize(base).filter((t) => t.length >= 3 && !negated(t)).map((t) => t.slice(0, 5));
}

// Hazır adım kataloğundan (taskTemplates.json) köklere uyan, çocuğun yaş grubuna uygun en çok MAX_STEPS adım.
// Kökler sırayla birer birer (çeşit olsun: "spor", "dans", "bisiklet" …); bir kökün ikinci adımı ancak öteki kökler bitince.
export function findSteps<T extends StepTemplate>(stems: string[], templates: T[], band: string | null): T[] {
  const fit = templates.filter((t) => !band || t.ages.includes(band));
  const lists = stems.map((st) => fit.filter((t) => hasStem(normalize(t.title), st.toLocaleLowerCase('tr'))));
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
  const has = (s: string) => out.some((v) => v.trim().toLocaleLowerCase('tr') === s.trim().toLocaleLowerCase('tr'));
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
  items.filter((s) => !current.some((v) => v.trim().toLocaleLowerCase('tr') === s.toLocaleLowerCase('tr')));
