// Hedef davranış kartının "hap" özeti (kullanıcı isteği 12 Aralık 2026: "kapalı kartta anlamlı bir bulgu, açık kartın üstünde
// Bulgu / Öneri"). Saf: olaylar ve bugün → son 14 gün ile önceki 14 günün olay sayısı, olumlu tepki payı ve kısa Bulgu / Öneri.
// Olumlu tepki payı raporun 4. bölümüyle aynı tanım: çocuğun tepkisinin 4 ya da 5 işaretlendiği olay ÷ tepkisi işaretlenen olay
// (ortalama ya da puan yazılmaz). Kısa veride yön iddiası yok: renk yalnız iki dönemde de en az 3 olay ve %30 fark varken.
// Literatür: tek-denekli tasarımda bir evre için en az 3 ölçüm (WWC, Kratochwill ve ark. 2010); burada "ön bulgu".
import { addDays } from './metrics.ts';
import { trDay } from './sessionCore.ts';
import { possLoc, q } from './trendText.ts';
import { countShift } from './trendCore.ts';
import { stripEvents, type BehaviorStrip } from './behaviorStrip.ts';
export { countShift };

export type PillIncident = { occurred_at: string; response: number | null; strategy: string };
export type BehaviorPill = {
  resp: string | null;             // yalnız "olumlu tepki n olayın m'si" (HD1 kartının altında; sayı kartta)
  line: string;                    // kapalı kart: "Son 2 hafta: 8 olay (önceki 2 hafta 13) · olumlu tepki 8 olayın 5'i"
  tone: 'good' | 'bad' | 'neutral';
  tier: string;                    // "Kayıt yok" | "İlk izlenim" | "Erken sinyal"
  evaluation: string[]; advice: string[];
};

const WINDOW = 14;
const MIN = 3;            // bir dönemde yorum için en az olay / tepki
const SHIFT = 0.3;        // renkli yön için iki dönem arası en az göreli fark
const day = trDay;   // şeritle aynı gün: Türkiye saati
const ALPHA = 0.05;

// strip (HD1, 15 Aralık 2026): verilirse sayılar, dönem ve renk kartla aynı kaynaktan gelir (tamamlanmış son 14 gün, bugün
// sayılmaz; sıklıkta yazılan sayıların toplamı; süre türünde olay başına ortalama dakika). Verilmezse eski hesap (bugün dahil).
export function behaviorPill(incidents: PillIncident[], today: string, downGood: boolean, logging = true, strip?: BehaviorStrip | null): BehaviorPill {
  if (strip) return fromStrip(incidents, today, logging, strip);
  const from = addDays(today, -(WINDOW - 1)), prevFrom = addDays(today, -(2 * WINDOW - 1));
  const last = incidents.filter((i) => day(i.occurred_at) >= from && day(i.occurred_at) <= today);
  const prev = incidents.filter((i) => day(i.occurred_at) >= prevFrom && day(i.occurred_at) < from);
  const n = last.length, m = prev.length;
  const resp = last.filter((i) => i.response != null);
  const pos = resp.filter((i) => (i.response as number) >= 4).length;

  let tone: BehaviorPill['tone'] = 'neutral';
  if (n >= MIN && m >= MIN && Math.abs(n - m) / Math.max(n, m) >= SHIFT && countShift(n, m) < ALPHA) tone = (n < m) === downGood ? 'good' : 'bad';
  const tier = !incidents.length ? 'Kayıt yok' : n + m >= 2 * MIN && m > 0 ? 'Erken sinyal' : 'İlk izlenim';

  const parts = [`Son 2 hafta: ${n} olay${m > 0 ? ` (önceki 2 hafta ${m})` : ''}`];
  if (resp.length) parts.push(`olumlu tepki ${resp.length} olayın ${possLoc(pos)}`);
  const line = parts.join(' · ');

  const evaluation: string[] = [];
  const advice: string[] = [];
  if (!n && !m) {
    evaluation.push('Son 4 haftada bu davranış için olay bildirilmedi.');
    if (logging) advice.push('Ebeveynle kaydın sürüp sürmediğini ya da davranışın gerçekten görülmediğini konuşun.');
    return { resp: resp.length ? `olumlu tepki ${resp.length} olayın ${possLoc(pos)}` : null, line, tone, tier, evaluation, advice };
  }
  evaluation.push(m > 0
    ? `Son 2 haftada ${n} olay; önceki 2 haftada ${m}.${tone === 'neutral' ? (n >= MIN && m >= MIN && n !== m ? ' Fark rastlantıyla açıklanabilecek kadar küçük.' : '') : tone === 'good' ? ' Hedef yönünde.' : ' Hedefin tersi yönünde.'}`
    : `Son 2 haftada ${n} olay.`);
  if (resp.length >= MIN) evaluation.push(`Tepki işaretlenen ${resp.length} olayın ${possLoc(pos)} çocuğun tepkisi iyi ya da çok iyi.`);

  strategyAdvice(resp, pos, n, tone, tier, evaluation, advice);
  return { resp: resp.length ? `olumlu tepki ${resp.length} olayın ${possLoc(pos)}` : null, line, tone, tier, evaluation, advice: advice.slice(0, 2) };
}

function strategyAdvice(resp: PillIncident[], pos: number, n: number, tone: BehaviorPill['tone'], tier: string, evaluation: string[], advice: string[], long = false) {
  // stratejiler: en az 3 tepkili olayı olan iki strateji varsa olumlu tepki payı en yüksek olan
  const by = new Map<string, { r: number; p: number }>();
  for (const i of resp) {
    const s = i.strategy?.trim(); if (!s) continue;
    const v = by.get(s) ?? { r: 0, p: 0 }; v.r++; if ((i.response as number) >= 4) v.p++; by.set(s, v);
  }
  const ok = [...by.entries()].filter(([, v]) => v.r >= MIN).sort((a, b) => b[1].p / b[1].r - a[1].p / a[1].r);
  if (ok.length >= 2 && ok[0][1].p / ok[0][1].r > ok[ok.length - 1][1].p / ok[ok.length - 1][1].r) {
    const [s, v] = ok[0];
    evaluation.push(`Olumlu tepki en sık ${q(s)} uygulandığında görüldü (${v.r} olayın ${possLoc(v.p)}).`);
    advice.push(`${q(s)} stratejisini sürdürmeyi aileyle konuşun.`);
  }
  if (n >= MIN && resp.length < Math.ceil(n / 2)) advice.push('Ebeveynden olaylarda çocuğun tepkisini de işaretlemesini isteyin; stratejinin etkisi buradan görünür.');
  else if (resp.length >= 5 && pos / resp.length < 0.5) advice.push('Olumlu tepki payı yarının altında; seansta stratejileri aileyle gözden geçirin.');
  if (tone === 'bad' && advice.length < 2) advice.push('Olaylardaki tetikleyicilere bakıp seansta aileyle bir sonraki adımı belirleyin.');
  if (tier !== 'Erken sinyal' && !advice.length) {
    // izleme zaten 4 haftadan uzunsa eksik olan hafta değil, son haftaların olayı ("Eğilim · 11 hafta" yanında çelişiyordu)
    advice.push(long ? 'Son 4 haftada karşılaştırmaya yetecek kadar olay yok; uzun dönem için rapora bakın.' : 'Eğilim için birkaç hafta daha kayıt gerekiyor; şimdilik sayılar ön bilgi.');
  }
}

const dec = (x: number) => String(x).replace('.', ',');
function fromStrip(incidents: PillIncident[], today: string, logging: boolean, s: BehaviorStrip): BehaviorPill {
  const yday = addDays(today, -1), lo = s.days.find((d) => d.date >= addDays(today, -WINDOW))?.date ?? addDays(today, -WINDOW);
  const resp = incidents.filter((i) => day(i.occurred_at) >= lo && day(i.occurred_at) <= yday && i.response != null);
  const pos = resp.filter((i) => (i.response as number) >= 4).length;
  const tone: BehaviorPill['tone'] = s.tone === 'good' || s.tone === 'bad' ? s.tone : 'neutral';
  const tier = !incidents.length ? 'Kayıt yok' : s.hasPrev && s.lastEvents + s.prevEvents >= 2 * MIN && s.prevEvents > 0 ? 'Erken sinyal' : 'İlk izlenim';
  const per = s.hasPrev ? 'Son 14 gün' : `Son ${s.span} gün`;
  const val = (x: number | null) => (s.kind === 'dk' ? (x === null ? 'süre yok' : `ort. ${dec(x)} dk`) : `${x ?? 0} olay`);
  const parts = [`${per}: ${val(s.last)}${s.hasPrev ? ` (önceki 14 gün ${s.kind === 'dk' ? (s.prev === null ? 'süre yok' : `${dec(s.prev)} dk`) : s.prev ?? 0})` : ''}`];
  if (resp.length) parts.push(`olumlu tepki ${resp.length} olayın ${possLoc(pos)}`);
  const evaluation: string[] = [], advice: string[] = [];
  if (!s.lastEvents && !s.prevEvents) {
    evaluation.push(s.hasPrev ? 'Son 4 haftada bu davranış için olay bildirilmedi.' : `Son ${s.span} günde bu davranış için olay bildirilmedi.`);
    if (logging) advice.push('Ebeveynle kaydın sürüp sürmediğini ya da davranışın gerçekten görülmediğini konuşun.');
    return { resp: resp.length ? `olumlu tepki ${resp.length} olayın ${possLoc(pos)}` : null, line: parts.join(' · '), tone, tier, evaluation, advice };
  }
  const word = tone === 'good' ? ' Hedef yönünde.' : tone === 'bad' ? ' Hedefin tersi yönünde.' : s.tone === 'neutral' && s.last !== s.prev ? ' Fark rastlantıyla açıklanabilecek kadar küçük.' : '';
  if (s.kind === 'dk') evaluation.push(s.hasPrev && s.prev !== null
    ? `Son 14 günde olay başına ortalama ${s.last === null ? '–' : `${dec(s.last)} dk`} (${stripEvents(s)}); önceki 14 günde ${dec(s.prev)} dk.${word}`
    : `${per}de ${s.lastEvents} olay${s.last === null ? '' : `, olay başına ortalama ${dec(s.last)} dk`}.`);
  else evaluation.push(s.hasPrev ? `Son 14 günde ${s.last ?? 0} olay; önceki 14 günde ${s.prev ?? 0}.${word}` : `${per}de ${s.last ?? 0} olay.`);
  if (resp.length >= MIN) evaluation.push(`Tepki işaretlenen ${resp.length} olayın ${possLoc(pos)} çocuğun tepkisi iyi ya da çok iyi.`);
  strategyAdvice(resp, pos, s.lastEvents, tone, tier, evaluation, advice, s.weekly);
  return { resp: resp.length ? `olumlu tepki ${resp.length} olayın ${possLoc(pos)}` : null, line: parts.join(' · '), tone, tier, evaluation, advice: advice.slice(0, 2) };
}
