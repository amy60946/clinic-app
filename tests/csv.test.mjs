// Dışa aktarma (CSV) testleri. Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toCsv } from '../src/lib/csv.ts';

test('CSV: noktalı virgül, tırnak, BOM ve formül koruması', () => {
  const out = toCsv([['a;b', 'say "x"', '=1+1', '-3', 'düz'], [null, 5]]);
  assert.ok(out.startsWith('﻿'));
  const [l1, l2] = out.slice(1).split('\r\n');
  assert.equal(l1, `"a;b";"say ""x""";'=1+1;'-3;düz`);
  assert.equal(l2, ';5');
});
