// "Örnek gösterim" (src/lib/trendSampleReport.ts): raporda kayıt azken açılan örneğin her parçası örnek veride dolu olmalı;
// yoksa ekranda o yerde örnek hiç görünmez. Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleTrend, sampleBehavior, routineChartable } from '../src/lib/trendSampleReport.ts';

const TODAY = '2026-12-07';

test('örnek rapor: her bölümün örneği çizilebilir', () => {
  const t = sampleTrend(TODAY);
  assert.equal(t.n, 12);
  assert.ok(sampleBehavior(t), 'grafiği çizilebilen hedef davranış');
  assert.ok(routineChartable(t.routines), 'rutin çizgisi');
  assert.ok(t.routines.steps.length > 0, 'adım dambılı');
  assert.ok(t.time?.enough, 'ısı haritası');
  assert.ok(t.strategy && !t.strategy.line && t.strategy.rows.length > 0, 'strateji çubukları');
});

test('örnek rapor: aynı gün için bir kez kurulur', () => {
  assert.equal(sampleTrend(TODAY), sampleTrend(TODAY));
  assert.notEqual(sampleTrend(TODAY), sampleTrend('2026-12-14'));
});

test('routineChartable: tek haftalık oran yetmez', () => {
  assert.equal(routineChartable(null), false);
  assert.equal(routineChartable({ lines: [{ rates: [null, 50, null] }] }), false);
  assert.equal(routineChartable({ lines: [{ rates: [40, null, 50] }] }), true);
});
