// Rapor metinleri için Türkçe yardımcılar (ortak sozlesme/rapor.md: "sayımlar ondan küçükse yazıyla", ekler, yuvarlama).
// Saf işlevler; testleri tests/trendText.test.mjs.

const WORD = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
// Yazıyla sayım + iyelik (3. tekil): "ikisi", "üçü", "dördü"
const WORD_POSS = ['hiçbiri', 'biri', 'ikisi', 'üçü', 'dördü', 'beşi', 'altısı', 'yedisi', 'sekizi', 'dokuzu'];
const TENS = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];

// Sayının okunuşundaki son sözcük (ekin ünlüsü ve ünsüzü buna göre): 12 → "iki", 60 → "altmış", 100 → "yüz"
function lastWord(n: number): string {
  n = Math.abs(Math.round(n));
  if (n === 0) return 'sıfır';
  if (n % 10) return WORD[n % 10];
  if (n % 100) return TENS[(n % 100) / 10];
  if (n % 1000) return 'yüz';
  if (n % 1e6) return 'bin';
  return 'milyon';
}

const VOWELS = 'aeıioöuü';
const lastVowel = (w: string) => { for (let i = w.length - 1; i >= 0; i--) if (VOWELS.includes(w[i].toLocaleLowerCase('tr'))) return w[i].toLocaleLowerCase('tr'); return 'e'; };
const front = (v: string) => 'eiöü'.includes(v);
const h2 = (w: string) => (front(lastVowel(w)) ? 'e' : 'a');
const h4 = (w: string) => { const v = lastVowel(w); return v === 'a' || v === 'ı' ? 'ı' : v === 'e' || v === 'i' ? 'i' : v === 'o' || v === 'u' ? 'u' : 'ü'; };
const endsVowel = (w: string) => VOWELS.includes(w.slice(-1).toLocaleLowerCase('tr'));
const hard = (w: string) => 'çfhkpsşt'.includes(w.slice(-1).toLocaleLowerCase('tr'));

// Ekler (okunuşa göre): rakamdan sonra kesme işaretiyle ("6'dan"), sözcükte doğrudan ("akşamdan")
export type Case = 'abl' | 'dat' | 'loc' | 'gen' | 'acc';
function suffixFor(w: string, c: Case): string {
  if (c === 'abl') return `${hard(w) ? 't' : 'd'}${h2(w)}n`;
  if (c === 'loc') return `${hard(w) ? 't' : 'd'}${h2(w)}`;
  if (c === 'dat') return `${endsVowel(w) ? 'y' : ''}${h2(w)}`;
  if (c === 'gen') return `${endsVowel(w) ? 'n' : ''}${h4(w)}n`;
  return `${endsVowel(w) ? 'y' : ''}${h4(w)}`;   // acc
}
// Rakamla yazılan sayıya ek: num(6, 'abl') → "6'dan"; ondalık ve aralıkta son sayıya bakılır ("4–6'ya")
export function numCase(text: string, c: Case): string {
  const m = text.match(/(\d+)(?:,(\d+))?\D*$/);
  // ",5" "buçuk" okunur ("13,5'ten" değil "13,5'tan")
  const w = m ? (m[2] ? (m[2] === '5' ? 'buçuk' : lastWord(Number(m[2]))) : lastWord(Number(m[1]))) : text;
  return `${text}'${suffixFor(w, c)}`;
}
// Özel ada ek (kesmeyle): "Deniz'in", "Ada'nın"
export const nameCase = (name: string, c: Case) => `${name}'${suffixFor(name.trim().split(/\s+/).pop() ?? name, c)}`;
// Cins ada ek (kesmesiz): "Ekranı kapatırken ağlamada", "Kardeşine vurmanın"
export const wordCase = (text: string, c: Case) => `${text}${suffixFor(text.trim().split(/\s+/).pop() ?? text, c)}`;

// Sayım: ondan küçükse yazıyla ("üç hedef davranış"), değilse rakamla
export const cnt = (n: number) => (n >= 0 && n < 10 ? WORD[n] : String(n));
export const Cnt = (n: number) => { const s = cnt(n); return s.charAt(0).toLocaleUpperCase('tr') + s.slice(1); };
// "… {k}'si" (iyelik): sayım ondan küçükse yazıyla ("ikisi"), değilse "12'si", "60'ı"
export function poss(n: number): string {
  if (n >= 0 && n < 10) return WORD_POSS[n];
  const w = lastWord(n);
  return `${n}'${endsVowel(w) ? 's' : ''}${h4(w)}`;
}
// "… {k}'sinde" (iyelik + bulunma): "ikisinde", "üçünde", "60'ında"
export function possLoc(n: number): string {
  const p = poss(n);
  if (n === 0) return 'hiçbirinde';
  return `${p}n${'eiöü'.includes(p.slice(-1)) ? 'de' : 'da'}`;
}

// Yuvarlama (rapor.md 2.3): yüzde ve puan tam sayı (yarım yukarı), ortanca ve dakika 0,5 adım, eğim bir ondalık; ayırıcı virgül
export const dec = (n: number) => String(n).replace('.', ',');
export const roundHalfUp = (x: number) => Math.floor(x + 0.5);
export const pctText = (x: number) => `%${roundHalfUp(x)}`;
// Oranda değişim iki ucuyla yazılır, farkı tek başına yazılmaz (rapor.md "Değişim dili", 24 Aralık 2026): "%31'den %71'e çıktı"
export function pctMove(a: number, b: number): string {
  const x = roundHalfUp(a), y = roundHalfUp(b);
  return `${numCase(`%${x}`, 'abl')} ${numCase(`%${y}`, 'dat')} ${y > x ? 'çıktı' : 'düştü'}`;
}
export const half = (x: number) => dec(Math.round(x * 2) / 2);
export const one = (x: number) => dec(Math.round(x * 10) / 10);

// "a, b ve c"
export function andList(xs: string[]): string {
  if (xs.length <= 1) return xs.join('');
  return `${xs.slice(0, -1).join(', ')} ve ${xs[xs.length - 1]}`;
}
export const cap = (s: string) => (s ? s.charAt(0).toLocaleUpperCase('tr') + s.slice(1) : s);
export const q = (s: string) => `"${s}"`;

// Rutin adı: ad zaten "rutini" ile bitiyorsa ikinci kez eklenmez ("Sabah rutini" → "Sabah rutininin", "Ödev" → "Ödev rutininin")
const baseRoutine = (name: string) => (/\brutini$/i.test(name.trim()) ? name.trim() : `${name.trim()} rutini`);
export const routineGen = (name: string) => `${baseRoutine(name)}nin`;     // "Sabah rutininin"
export const routineLoc = (name: string) => `${baseRoutine(name)}nde`;     // "Sabah rutininde"
export const routineLocKi = (name: string) => `${baseRoutine(name)}ndeki`; // "Sabah rutinindeki"
export const routineNom = (name: string) => baseRoutine(name);             // "Sabah rutini"

// Gün bölümleri (ortak durumlar.md §9): sabah 05–11, öğle 11–16, akşam 16–21, gece 21–05
export type Part = 'sabah' | 'öğle' | 'akşam' | 'gece';
export const PARTS: Part[] = ['sabah', 'öğle', 'akşam', 'gece'];
export const PART_PL: Record<Part, string> = { sabah: 'sabahları', öğle: 'öğleleri', akşam: 'akşamları', gece: 'geceleri' };
export const PART_PL_LOC: Record<Part, string> = { sabah: 'sabahlarında', öğle: 'öğlelerinde', akşam: 'akşamlarında', gece: 'gecelerinde' };
export const PART_GEN: Record<Part, string> = { sabah: 'sabahın', öğle: 'öğlenin', akşam: 'akşamın', gece: 'gecenin' };
export const PART_EXAMPLE: Record<Part, string> = { sabah: 'uyanma saati', öğle: 'ev dışı etkinlik', akşam: 'ekran ve yemek saati', gece: 'yatma saati' };
export const partOfMinutes = (m: number): Part => (m >= 300 && m < 660 ? 'sabah' : m >= 660 && m < 960 ? 'öğle' : m >= 960 && m < 1260 ? 'akşam' : 'gece');
export const DAY_NAMES = ['pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi', 'pazar'];
export const DAY_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const MON3 = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const dParts = (iso: string) => iso.slice(0, 10).split('-').map(Number);
export const longDate = (iso: string) => { const [y, m, d] = dParts(iso); return `${d} ${MONTHS[m - 1]} ${y}`; };
export const dayMonth = (iso: string) => { const [, m, d] = dParts(iso); return `${d} ${MONTHS[m - 1]}`; };
// "4 Ocak – 28 Mart 2027"
export const rangeText = (a: string, b: string) => (a.slice(0, 4) === b.slice(0, 4) ? `${dayMonth(a)} – ${longDate(b)}` : `${longDate(a)} – ${longDate(b)}`);
// "4–10 Oca" (hafta etiketi; ay değişirse "29 Ara – 4 Oca")
export function weekLabel(monday: string, sunday: string): string {
  const [, m1, d1] = dParts(monday); const [, m2, d2] = dParts(sunday);
  return m1 === m2 ? `${d1}–${d2} ${MON3[m2 - 1]}` : `${d1} ${MON3[m1 - 1]} – ${d2} ${MON3[m2 - 1]}`;
}
export const shortDate = (iso: string) => { const [, m, d] = dParts(iso); return `${d} ${MON3[m - 1]}`; };
