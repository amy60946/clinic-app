import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createOpener } from '../src/lib/accessCore.ts';

test('dosya bir kez açılır, süresi dolunca ve ekran yeniden açılınca yenilenir', async () => {
  let t = 0, n = 0;
  const o = createOpener(async () => { n += 1; return { until: t + 12 * 3600e3 }; }, () => t);
  await Promise.all([o.open('a', 'a', true), o.open('a', 'a', false), o.open('a', 'a', false)]);
  assert.equal(n, 1, 'aynı anda tek istek');
  await o.open('a', 'a', false); assert.equal(n, 1);
  await o.open('b', 'b', false); assert.equal(n, 2);
  await o.open('a', 'a', true); assert.equal(n, 3);
  t = 12 * 3600e3 - 30e3; await o.open('a', 'a', false); assert.equal(n, 4);
});

test('işlev yoksa okuma sürer; hata yutulmaz ve sonra yeniden denenir', async () => {
  let n = 0;
  const yok = createOpener(async () => { n += 1; return 'absent'; });
  await yok.open('a', 'a', true); await yok.open('b', 'b', true); assert.equal(n, 1);
  let hata = true;
  const o = createOpener(async () => { if (hata) throw new Error('ağ'); return { until: Date.now() + 1e7 }; });
  await assert.rejects(o.open('a', 'a', false)); hata = false; await o.open('a', 'a', false);
});

// Çocuk ayrıntısı taşıyan her okuma önce dosyayı açar (bayrak açılınca yoksa boş döner ve "kayıt yok" sanılır)
test('korunan tabloları okuyan her işlev önce dosyayı açar', () => {
  const oku = (f) => readFileSync(new URL(`../src/lib/${f}`, import.meta.url), 'utf8');
  for (const [f, isler] of Object.entries({
    'clinic.ts': ['loadAbcEvents', 'loadClientData', 'listNotes'], 'trendData.ts': ['loadTrendSource'],
    'behaviors.ts': ['loadIncidents', 'loadNoneDays'], 'inherited.ts': ['loadInherited'],
  })) for (const ad of isler) assert.match(oku(f), new RegExp(`function ${ad}\\([^\\n]*\\n  await open(File|Child)\\(`), `${f} ${ad}`);
});
