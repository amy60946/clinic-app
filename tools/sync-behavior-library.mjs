// Ortak hedef davranış öneri kütüphanesini (ortak/veri/hedef_davranis_kutuphanesi.json) ClinicApp'e kopyalar.
// Kullanım: node tools/sync-behavior-library.mjs ../ortak/veri/hedef_davranis_kutuphanesi.json
import { readFileSync, writeFileSync } from 'node:fs';

const src = process.argv[2];
if (!src) throw new Error('Kaynak yolu ver: node tools/sync-behavior-library.mjs <hedef_davranis_kutuphanesi.json>');
const { _doc, ...data } = JSON.parse(readFileSync(src, 'utf8'));
writeFileSync('src/data/behaviorLibrary.json', JSON.stringify(data, null, 1) + '\n');
const habits = data.entries.filter((e) => e.kind === 'habit').length;
console.log(`${data.entries.length} kayıt (${habits} alışkanlık) (sürüm ${data.version})`);
