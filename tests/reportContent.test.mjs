// Aileye gönderilen rapor içeriği (biçim v1, ortak veritabani.md 40.2) testleri. Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitContent, contentProblem, contentBytes, clip, CONTENT_LIMITS } from '../src/lib/report.ts';

const LONE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;

test('fitContent: sayı ve uzunluk sınırları kırpılır', () => {
  const long = (n, ch = 'a') => ch.repeat(n);
  const c = fitContent({
    v: 1, child: { name: long(130) }, footer: long(600),
    sections: [
      { type: 'table', title: long(220), columns: Array.from({ length: 14 }, () => long(310)), rows: Array.from({ length: 210 }, () => Array.from({ length: 13 }, () => 'x')) },
      { type: 'kv', rows: Array.from({ length: 70 }, () => [long(310), long(310)]) },
      { type: 'list', items: Array.from({ length: 70 }, () => long(510)) },
      { type: 'text', body: long(9000) },
      ...Array.from({ length: 45 }, () => ({ type: 'text', body: 'b' })),
    ],
  });
  assert.equal(contentProblem(c), null);
  assert.equal(c.sections.length, CONTENT_LIMITS.sections);
  assert.equal(c.sections[0].columns.length, CONTENT_LIMITS.columns);
  assert.equal(c.sections[0].rows.length, CONTENT_LIMITS.rows);
  assert.equal(c.sections[0].rows[0].length, CONTENT_LIMITS.columns);
  assert.equal(Array.from(c.sections[0].title).length, CONTENT_LIMITS.title);
  assert.equal(c.sections[1].rows.length, CONTENT_LIMITS.kvRows);
  assert.equal(c.sections[2].items.length, CONTENT_LIMITS.items);
  assert.equal(Array.from(c.sections[3].body).length, CONTENT_LIMITS.body);
  assert.equal(c.footer.length, CONTENT_LIMITS.footer);
});

test('fitContent: 256 KB aşılırsa satırlar düşer, sonuç sunucu sınırında', () => {
  const big = (n) => ({
    type: 'table', title: `Tablo ${n}`, columns: Array.from({ length: 12 }, (_, i) => `S${i}`),
    rows: Array.from({ length: 200 }, () => Array.from({ length: 12 }, () => 'ş'.repeat(300))),
  });
  const c = fitContent({ v: 1, sections: [{ type: 'kv', title: 'Özet', rows: [['a', 'b']] }, big(1), big(2), big(3)] });
  assert.equal(contentProblem(c), null);
  assert.ok(contentBytes(c) <= CONTENT_LIMITS.bytes);
  assert.equal(c.sections.length, 4);
  assert.deepEqual(c.sections[0], { type: 'kv', title: 'Özet', rows: [['a', 'b']] });
  assert.ok(c.sections.slice(1).every((s) => s.rows.length >= 1 && s.title.endsWith('(kısaltıldı)')));
  // jsonb metni ", " ve ": " ayırıcılı: ölçü JSON.stringify'dan büyük olmalı
  assert.ok(contentBytes(c) > Buffer.byteLength(JSON.stringify(c)));
});

test('clip: kod noktasıyla kırpar, vekil çifti bölmez', () => {
  assert.equal(clip('abc', 3), 'abc');
  assert.equal(clip('abcd', 3), 'ab…');
  const s = clip(`${'a'.repeat(298)}😀😀😀`, 300);
  assert.equal(Array.from(s).length, 300);
  assert.doesNotMatch(s, LONE);
});

test('contentProblem: sunucunun reddettiği biçimleri yakalar', () => {
  const ok = { v: 1, sections: [{ type: 'text', body: 'x' }] };
  assert.equal(contentProblem(ok), null);
  assert.notEqual(contentProblem({ ...ok, extra: 1 }), null);
  // v2 (grafikli içerik, ortak proposed/20261202100000) geçerli; başka sürüm reddedilir
  assert.equal(contentProblem({ v: 2, sections: ok.sections }), null);
  assert.notEqual(contentProblem({ v: 3, sections: ok.sections }), null);
  assert.notEqual(contentProblem({ v: 1, sections: [] }), null);
  assert.notEqual(contentProblem({ v: 1, sections: [{ type: 'kv', rows: [['a']] }] }), null);
  assert.notEqual(contentProblem({ v: 1, sections: [{ type: 'table', columns: ['a'], rows: [[1]] }] }), null);
  assert.notEqual(contentProblem({ v: 1, period: { start: '2026-11-02', end: '2026-11-01' }, sections: ok.sections }), null);
});
