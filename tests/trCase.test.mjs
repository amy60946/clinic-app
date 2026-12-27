import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { byText, lowerTr, upperTr } from '../src/lib/trCase.ts';

test('Türkçe büyük / küçük harf: dilin kendi kuralıyla aynı sonuç', () => {
  const texts = ['IĞDIR İstanbul ılık İğne', 'Ağlıyor', 'ÇĞİÖŞÜ çğıöşü âîû ÂÎÛ', '', ' Diş fırçala ', 'Wi-Fi 2. ADIM'];
  for (let c = 0x20; c < 0x250; c++) if (c !== 0xdf && c !== 0x149 && c !== 0x1f0) texts.push(String.fromCharCode(c));   // ß, ŉ, ǰ: büyük harfi iki harf olan, Türkçede bulunmayanlar
  for (const f of fs.readdirSync('src/data')) for (const m of fs.readFileSync(`src/data/${f}`, 'utf8').matchAll(/"((?:[^"\\]|\\.)*)"/g)) texts.push(m[1]);
  assert.ok(texts.length > 3000);
  for (const t of texts) { assert.equal(lowerTr(t), t.toLocaleLowerCase('tr'), t); assert.equal(upperTr(t), t.toLocaleUpperCase('tr'), t); }
});

// Android'de bu çağrı ~3 ms: döngüye girince ekran saniyelerce kilitleniyor (27 Aralık 2026). Aramada her tuşta ~300 başlık taranıyor.
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []));
test('uygulamada toLocaleLowerCase / toLocaleUpperCase yok; trCase kullanılır', () => {
  // lastClient.ts: içe aktarması olmayan saf modül, yalnız bir adın baş harfleri
  const bad = files('src').filter((f) => !/lib\/(trCase|lastClient)\.ts$/.test(f) && /\.toLocale(Lower|Upper)Case\(/.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(bad, []);
});

test('localeCompare yalnız Türkçe ad sıralamasında (\'tr\' ile); tarih ve kimlik byText ile', () => {
  const bad = files('src').flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').filter((l) => /\.localeCompare\((?![^)]*'tr'\))/.test(l)).map((l) => `${f}: ${l.trim().slice(0, 80)}`));
  assert.deepEqual(bad, []);
  const days = ['2026-12-27', '2025-01-01', '2026-12-26T10:00:00+00:00', '2026-02-30', '07:30', '99', ''];
  assert.deepEqual([...days].sort(byText), [...days].sort());
});

// Klavyedeki "return" son harfle aynı anda gelir: gönderen işlev state'i okursa şifre eksik harfle gider (useLive.ts)
test('klavyeden gönderilen her alan o andaki değeri okur', () => {
  const senders = files('src').filter((f) => /onSubmitEditing=|\{\.\.\.field\(\d+, (?!null)\w+\)\}/.test(fs.readFileSync(f, 'utf8')) && !/components\/ui\.tsx$/.test(f));
  assert.ok(senders.length >= 6, `${senders.length}`);
  for (const f of senders) assert.match(fs.readFileSync(f, 'utf8'), /useLive[<(]/, f);
});
