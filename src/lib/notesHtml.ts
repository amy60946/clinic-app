// "Notların dökümü" (Oguz, 28 Aralık 2026; yasal karar 5): uzmanın kendi notları, davranış hedefleri ve seans notları, yazdırılır ya da
// PDF kaydedilir. Ailenin verisi girmez (davranış kaydı, rutin, "Aileye not"). Saf; testi tests/kept.test.mjs
import { doc, esc } from './trendHtml.ts';
import { keptName, longDate, type KeptRecord } from './keptCore.ts';
import { byText } from './trCase.ts';

export const NOTES_FOOTER = 'Uzmanın kendi notlarıdır; ailenin kayıtlarını içermez.';
const text = (s: string) => esc(s.trim()).replace(/\n/g, '<br>');
const line = (label: string, s?: string | null) => (s?.trim() ? `<p><b>${label}:</b> ${text(s)}</p>` : '');

export function buildNotesDocument(r: Pick<KeptRecord, 'child' | 'label' | 'notes' | 'goals' | 'sessions'>, o: { clinician: string; prepared: string }): string {
  const item = (head: string, body: string) => `<div class="nt"><p class="nh">${esc(head)}</p>${body}</div>`;
  const part = (title: string, xs: string[]) => (xs.length ? `<h2>${title} (${xs.length})</h2>${xs.join('')}` : '');
  const sessions = r.sessions.filter((s) => s.observation?.trim() || s.worked?.trim() || s.next_step?.trim());
  const body = `<style>.nt{break-inside:auto;padding:7px 0;border-top:1px solid #E3E4E8}.nt p{margin:2px 0;orphans:2;widows:2}h2+.nt{border-top:0}.nh{font-weight:600;break-after:avoid}h2{font-size:12.5pt;margin:16px 0 6px;break-after:avoid}</style>
<h1>Notların dökümü</h1><p>${esc([keptName(r), o.clinician, `Hazırlanma: ${longDate(o.prepared)}`].filter(Boolean).join(' · '))}</p>`
    + part('Notlar', r.notes.map((n) => item([longDate(n.created_at), n.author].filter(Boolean).join(' · '), `<p>${text(n.body)}</p>`)))
    + part('Seans notları', sessions.map((s) => item(longDate(s.starts_at), line('Gözlem', s.observation) + line('Çalışılan', s.worked) + line('Sonraki adım', s.next_step))))
    + part('Davranış hedefleri', r.goals.map((g) => item(g.title, (g.description?.trim() ? `<p>${text(g.description)}</p>` : '')
      + [...g.ratings].sort((a, b) => byText(a.week, b.week)).map((x) => `<p>${longDate(x.week)}: ${x.rating > 0 ? '+' : ''}${x.rating}${x.note?.trim() ? ` · ${text(x.note)}` : ''}</p>`).join(''))))
    + `<p style="margin-top:16px;color:#5C6377">${NOTES_FOOTER}</p>`;
  return doc('Notların dökümü', body, NOTES_FOOTER);
}
