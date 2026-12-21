// Çıktı: Moyo Mercek'in "Yazdır / PDF" düğmesinin bastığı HTML (uzman görünümü, 12 hafta; ReportTab.tsx print ile aynı çağrı)
// Kullanım: node --experimental-strip-types tools/ornek-rapor/yap.ts <gün> <çıktı.html>
import { writeFileSync } from 'node:fs';
import { buildTrend, DEFAULT_WEEKS, digestText } from '../../src/lib/trendCore.ts';
import { buildTrendHtml } from '../../src/lib/trendHtml.ts';
import { ornekGirdi } from './veri.ts';

const [today, out] = process.argv.slice(2);
const child = 'Deniz (örnek)';
const t = buildTrend({ ...ornekGirdi(today, child), today, weeks: DEFAULT_WEEKS, child, strategyBehavior: null });
writeFileSync(out, buildTrendHtml(t, { view: 'u', child, age: '9 yaş', clinician: 'Örnek Uzman, Klinik Psikolog', prepared: today }));
for (const r of t.digest) console.log(`${r.label}: ${digestText(r)}`);
for (const b of t.behaviors) console.log(`- ${b.title}: ${b.tag?.text ?? ''}`);
