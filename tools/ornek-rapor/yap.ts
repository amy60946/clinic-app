// Çıktı: Moyo Mercek'in "Yazdır / PDF" düğmesinin bastığı HTML (uzman görünümü; ReportTab.tsx print ile aynı çağrı)
// Kullanım: node --experimental-strip-types tools/ornek-rapor/yap.ts <gün> <çıktı.html> [kısa dönem gün sayısı, ör. 13]
import { writeFileSync } from 'node:fs';
import { buildTrend, buildDayView, dataAge, DEFAULT_WEEKS, digestText } from '../../src/lib/trendCore.ts';
import { buildTrendHtml } from '../../src/lib/trendHtml.ts';
import { ornekGirdi, kisaGirdi } from './veri.ts';

const [today, out, kisa] = process.argv.slice(2);
const child = 'Deniz (örnek)';
const src = kisa ? kisaGirdi(today, child, Number(kisa)) : ornekGirdi(today, child);
const age = dataAge({ today, behaviors: src.behaviors, tasks: src.tasks });
let t, partial = false;
if (!age.weeklyOk) { const d = buildDayView({ ...src, today, child, strategyBehavior: null }); t = d.trend; partial = d.partial; }
else t = buildTrend({ ...src, today, weeks: DEFAULT_WEEKS, child, strategyBehavior: null });
if (!t) throw new Error('rapor yok');
console.log(`veri ${age.days} gün, görünüm ${age.weeklyOk ? '12 hafta' : 'gün'}, partial ${partial}`);
writeFileSync(out, buildTrendHtml(t, { view: 'u', child, age: '9 yaş', clinician: 'Örnek Uzman, Klinik Psikolog', prepared: today, partial }));
for (const r of t.digest) console.log(`${r.label}: ${digestText(r)}`);
