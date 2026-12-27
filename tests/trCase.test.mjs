import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lowerTr, upperTr } from '../src/lib/trCase.ts';

test('Türkçe büyük / küçük harf: dilin kendi kuralıyla aynı sonuç', () => {
  const texts = ['IĞDIR İstanbul ılık İğne', 'Ağlıyor', 'ÇĞİÖŞÜ çğıöşü âîû ÂÎÛ', '', ' Diş fırçala ', 'Wi-Fi 2. ADIM'];
  for (let c = 0x20; c < 0x250; c++) if (c !== 0xdf && c !== 0x149 && c !== 0x1f0) texts.push(String.fromCharCode(c));   // ß, ŉ, ǰ: büyük harfi iki harf olan, Türkçede bulunmayanlar
  for (const f of fs.readdirSync('src/data')) for (const m of fs.readFileSync(`src/data/${f}`, 'utf8').matchAll(/"((?:[^"\\]|\\.)*)"/g)) texts.push(m[1]);
  assert.ok(texts.length > 3000);
  for (const t of texts) { assert.equal(lowerTr(t), t.toLocaleLowerCase('tr'), t); assert.equal(upperTr(t), t.toLocaleUpperCase('tr'), t); }
});

// Android'de bu çağrı ~3 ms: hesap katmanında döngüye girince ekran saniyelerce kilitleniyor (27 Aralık 2026)
test('hesap katmanında toLocaleLowerCase / toLocaleUpperCase yok; trCase kullanılır', () => {
  const bad = fs.readdirSync('src/lib').filter((f) => /\.tsx?$/.test(f) && !['trCase.ts', 'lastClient.ts'].includes(f)
    && /\.toLocale(Lower|Upper)Case\(/.test(fs.readFileSync(`src/lib/${f}`, 'utf8')));
  assert.deepEqual(bad, []);
});
