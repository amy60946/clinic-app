// Olay kartının sağ üstündeki ölçü (src/lib/behaviorRows.ts cardMeasureText): süre adıyla
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardMeasureText, measureText } from '../src/lib/behaviorRows.ts';

test('olay kartı ölçüsü: sayı "kez", süre "Süre:" ile', () => {
  assert.equal(cardMeasureText({ count: 3, duration_min: null }), '3 kez');
  assert.equal(cardMeasureText({ count: null, duration_min: 4 }), 'Süre: 4 dk');
  assert.equal(cardMeasureText({ count: 3, duration_min: 4 }), '3 kez · Süre: 4 dk');
  assert.equal(cardMeasureText({}), '');
  assert.equal(measureText({ count: null, duration_min: 4 }), '4 dk');   // tablo hücresi aynı
});
