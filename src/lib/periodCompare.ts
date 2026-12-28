// İki eşit uzunlukta dönemin karşılaştırması: tek kural, tek yer (saf; testi tests/periodCompare.test.mjs). Hedef davranış
// kartı ve hapı (behaviorStrip.ts, behaviorPill.ts) ile seans hazırlığı (prepCore.ts) bunu kullanır; aynı veride aynı yönü
// söylerler (rapor.md §13.5).
// Koşul: iki dönemde de en az 3 olay (sürede süresi yazılmış olay) ve en az %30 fark; sayımda ayrıca rastlantı sınaması.
// Hazırlık'ın "Sor" bölümü sayımda en az koşulu toplam 10 olay olarak verir (rapor.md §4): 0'dan 10'a çıkan davranışın
// sorusu kaybolmasın. Kart o durumda etiket yazmaz; ikisi ters yön söylemez.
export const MIN_EVENTS = 3;
export const SHIFT = 0.3;
export const ALPHA = 0.05;

// Sayımda fark rastlantı mı: iki Poisson oranının koşullu kesin testi; toplam n + m olay sabitken, oranlar eşitse bir dönemin
// sayısı Bin(n + m, ½) dağılır. İki yönlü p. Logaritmayla hesaplanır: yüzlerce olayda da taşmaz.
export function countP(n: number, m: number): number {
  const N = n + m, k = Math.max(n, m);
  if (!(N > 0)) return 1;
  let log = -N * Math.LN2;
  for (let i = 1; i <= N - k; i++) log += Math.log((k + i) / i);   // ln C(N, k)
  let term = 1, sum = 1;                                           // P(X ≥ k), ilk terime göre
  for (let i = k; i < N; i++) { term = (term * (N - i)) / (i + 1); sum += term; }
  return Math.min(1, 2 * Math.exp(log) * sum);
}

// tone null: az veri, etiket yok. chance: büyüklük eşiği aşıldı ama fark rastlantıyla açıklanabiliyor (metin bunu söyler).
export type PeriodResult = { tone: 'good' | 'bad' | 'neutral' | null; dir: 'up' | 'down' | 'same' | 'few'; chance: boolean };
export function comparePeriods(kind: 'n' | 'dk', last: number | null, prev: number | null, lastEvents: number, prevEvents: number, downGood: boolean,
  enough = lastEvents >= MIN_EVENTS && prevEvents >= MIN_EVENTS): PeriodResult {
  if (last === null || prev === null || !enough) return { tone: null, dir: 'few', chance: false };
  const big = Math.abs(last - prev) >= SHIFT * Math.max(last, prev) - 1e-9 && last !== prev;
  const chance = big && kind === 'n' && countP(last, prev) >= ALPHA;
  if (!big || chance) return { tone: 'neutral', dir: 'same', chance };
  return { tone: (last < prev) === downGood ? 'good' : 'bad', dir: last < prev ? 'down' : 'up', chance: false };
}
