// Ortak tanışma sorularının (ortak/veri/tanisma_sorulari.json) çocukla ilgili seçenek adlarını Moyo Mercek'e kopyalar.
// Kullanım: node tools/sync-intake.mjs ../ortak/veri/tanisma_sorulari.json
import { readFileSync, writeFileSync } from 'node:fs';

const src = process.argv[2];
if (!src) throw new Error('Kaynak yolu ver: node tools/sync-intake.mjs <tanisma_sorulari.json>');
const d = JSON.parse(readFileSync(src, 'utf8'));
const child = d.questions.filter((q) => q.key.startsWith('child_'));
const questions = Object.fromEntries(child.map((q) => [q.key.slice(6), { title: q.title, options: Object.fromEntries(q.options.map((o) => [o.key, o.label])) }]));
writeFileSync('src/data/intakeQuestions.json', JSON.stringify({ version: d.version, questions }, null, 1) + '\n');
console.log(`tanışma soruları sürüm ${d.version}: ${child.length} çocuk sorusu`);
