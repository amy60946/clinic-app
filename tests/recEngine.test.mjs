// Öneri motoru (src/lib/recEngine.ts; ortak akislar.md 24.2). Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { behaviorRecs, routineRecs, stepRecs, planRecs, pickDiverse, trDay, addDays, MAX_RECS } from '../src/lib/recEngine.ts';

const lib = JSON.parse(readFileSync(new URL('../src/data/behaviorLibrary.json', import.meta.url), 'utf8'));
const templates = JSON.parse(readFileSync(new URL('../src/data/taskTemplates.json', import.meta.url), 'utf8')).templates;
const tmap = Object.fromEntries(templates.map((t) => [t.key, t]));
const routines = JSON.parse(readFileSync(new URL('../src/data/routines.json', import.meta.url), 'utf8')).routines.map((r) => ({
  key: r.id, title: r.title, theme: r.theme, ages: r.ages, source: 'catalog',
  tasks: r.items.filter((i) => tmap[i.key]).map((i) => ({ title: tmap[i.key].title, template_key: i.key })),
}));
const TODAY = '2026-12-13';
const at = (daysAgo, h = 10) => `${addDays(TODAY, -daysAgo)}T${String(h).padStart(2, '0')}:00:00Z`;
const inc = (text, daysAgo, behavior_id = null) => ({ behavior_id, other_behavior: text, occurred_at: at(daysAgo) });
const base = { library: lib, targets: [], incidents: [], abc: [], hidden: [], today: TODAY };
const plan = (o = {}) => ({ library: lib, band: 'A', targets: [], routines, templates, tasks: [], suggestions: [], rates: {}, hidden: [], today: TODAY, ...o });

test('kütüphane sürüm 3: themes ve pair geçerli anahtarlar', () => {
  assert.equal(lib.version, 3);
  const keys = new Set(lib.entries.map((e) => e.key));
  const themes = new Set(routines.map((r) => r.theme));
  for (const e of lib.entries) {
    for (const t of e.themes ?? []) assert.ok(themes.has(t), `${e.key}: ${t}`);
    for (const p of e.pair ?? []) {
      assert.ok(keys.has(p), `${e.key}: ${p}`);
      assert.equal(lib.entries.find((x) => x.key === p).direction, 'increase', `${e.key} → ${p} artırılacak olmalı`);
      assert.equal(e.direction, 'decrease', `${e.key}: pair yalnız azaltılacakta`);
    }
  }
});

test('Türkiye günü: gece yarısından sonraki UTC saati ertesi gün', () => {
  assert.equal(trDay('2026-12-12T22:30:00Z'), '2026-12-13');
  assert.equal(trDay('2026-12-12T20:00:00Z'), '2026-12-12');
});

test('aile iki ayrı gün bildirdi → hedef davranış önerisi, nedeniyle', () => {
  const r = behaviorRecs({ ...base, incidents: [inc('ekranı kapatınca ağladı', 3), inc('Tablet bitince ağlıyor, ekranı kapatmak istemedi', 10)] });
  assert.equal(r.length, 1);
  assert.equal(r[0].key, 'ekran-kapatma');
  assert.equal(r[0].source, 'family');
  assert.match(r[0].reasons[0], /2 ayrı gün/);
});

test('tek gün ya da aynı günün iki kaydı öneri değildir (emin değilse hiç gösterme)', () => {
  assert.equal(behaviorRecs({ ...base, incidents: [inc('ekranı kapatınca ağladı', 3)] }).length, 0);
  assert.equal(behaviorRecs({ ...base, incidents: [inc('ekranı kapatınca ağladı', 3), inc('ekran kapanınca ağladı', 3)] }).length, 0);
});

test('8 haftadan eski bildirim sayılmaz; hedefe bağlı olay sayılmaz', () => {
  assert.equal(behaviorRecs({ ...base, incidents: [inc('kardeşine vurdu', 70), inc('kardeşine vurdu', 80)] }).length, 0);
  assert.equal(behaviorRecs({ ...base, incidents: [inc('kardeşine vurdu', 3, 'b1'), inc('kardeşine vurdu', 5, 'b1')] }).length, 0);
});

test('zaten hedef olan (arşivde de olsa) tekrar önerilmez; gizlenen önerilmez', () => {
  const incidents = [inc('kardeşine vurdu', 2), inc('kardeşine vurdu', 6)];
  assert.equal(behaviorRecs({ ...base, incidents }).at(0)?.key, 'kardese-vurma');
  assert.equal(behaviorRecs({ ...base, incidents, targets: [{ title: 'Kardeşine vurma', archived: true }] }).length, 0);
  assert.equal(behaviorRecs({ ...base, incidents, hidden: ['kardese-vurma'] }).length, 0);
});

test('eski davranış kaydı (abc, hedefsiz) de sayılır; hedefe bağlı abc sayılmaz', () => {
  const abc = [{ behavior: 'ısırdı', occurred_at: at(1) }, { behavior: 'kardeşini ısırdı', occurred_at: at(4) }, { behavior: 'ısırdı', occurred_at: at(5), goal_id: 'g' }];
  const r = behaviorRecs({ ...base, abc });
  assert.equal(r[0].key, 'isirma');
  assert.match(r[0].reasons[0], /2 ayrı gün/);
});

test('kütüphanede olmayan ad: en az 3 ayrı gün ve ailenin kendi yazdığı ad', () => {
  const t = 'Misafir gelince saklanıyor';
  assert.equal(behaviorRecs({ ...base, incidents: [inc(t, 1), inc(t, 4)] }).length, 0);
  const r = behaviorRecs({ ...base, incidents: [inc(t, 1), inc(t, 4), inc(t, 9)] });
  assert.equal(r.length, 1);
  assert.equal(r[0].item.entry, null);
  assert.equal(r[0].item.name, t);
  assert.ok(r[0].reasons.some((x) => /kendi yazdığı/.test(x)));
});

test('azaltılacak hedefin karşı davranışı önerilir; artırılacak hedefte ve var olan karşı davranışta önerilmez', () => {
  const r = behaviorRecs({ ...base, targets: [{ title: 'Sırasını beklememe', archived: false, direction: 'decrease' }] });
  assert.equal(r[0].key, 'sira-bekleme');
  assert.equal(r[0].source, 'pair');
  assert.equal(r[0].item.direction, 'increase');
  assert.match(r[0].reasons[0], /yerine öğretilecek/);
  assert.equal(behaviorRecs({ ...base, targets: [{ title: 'Sırasını beklememe', archived: false }, { title: 'Sırasını bekleme', archived: false, direction: 'increase' }] }).length, 0);
  assert.equal(behaviorRecs({ ...base, targets: [{ title: 'Sırasını beklememe', archived: true }] }).length, 0);
});

test('en çok 3 öneri; aynı kaynaktan önce 2', () => {
  const targets = ['Öfke nöbeti', 'Kaba söz söyleme', 'Sırasını beklememe', 'Oyuncağını paylaşmama'].map((title) => ({ title, archived: false }));
  const incidents = [inc('kardeşine vurdu', 1), inc('kardeşine vurdu', 3), inc('ısırdı', 2), inc('ısırdı', 4)];
  const r = behaviorRecs({ ...base, targets, incidents });
  assert.equal(r.length, MAX_RECS);
  assert.equal(r.filter((x) => x.source === 'family').length, 2);
  assert.equal(r.filter((x) => x.source === 'pair').length, 1);
  assert.deepEqual(r.map((x) => x.key), behaviorRecs({ ...base, targets, incidents }).map((x) => x.key), 'her çalışmada aynı sıra');
});

test('rutin: hedef davranışın konusu, yaşa uygun sürüm, nedeniyle', () => {
  const r = routineRecs(plan({ targets: [{ title: 'Yatma saatinde yatağa gitmeme', archived: false }] }));
  assert.equal(r.length, 1);
  assert.equal(r[0].key, 'evening');
  assert.match(r[0].reasons[0], /Hedef davranış: "Yatma saatinde yatağa gitmeme"/);
  assert.equal(routineRecs(plan({ band: 'K', targets: [{ title: 'Yatma saatinde yatağa gitmeme', archived: false }] }))[0].key, 'evening-k');
});

test('rutin: bekleyen ya da yakında eklenmeyen rutin önerilmez; 60 günden eski ret yine önerilir', () => {
  const targets = [{ title: 'Yatma saatinde yatağa gitmeme', archived: false }];
  const s = (status, daysAgo) => ({ title: 'x', status, routine_key: 'evening', created_at: at(daysAgo), decided_at: at(daysAgo) });
  assert.equal(routineRecs(plan({ targets, suggestions: [s('pending', 1)] })).length, 0);
  assert.equal(routineRecs(plan({ targets, suggestions: [s('declined', 10)] })).length, 0);
  assert.equal(routineRecs(plan({ targets, suggestions: [s('declined', 90)] })).length, 1);
});

test('rutin: adımlarının çoğu ailede varsa önerilmez', () => {
  const targets = [{ title: 'Yatma saatinde yatağa gitmeme', archived: false }];
  const ev = routines.find((r) => r.key === 'evening');
  const tasks = ev.tasks.slice(0, ev.tasks.length - 1).map((t, i) => ({ id: `t${i}`, title: t.title }));
  assert.equal(routineRecs(plan({ targets, tasks })).length, 0);
});

test('rutin: hiç adımı olmayan aileye başlangıç önerisi, hedef yoksa; adımı olan aileye yok', () => {
  const r = routineRecs(plan());
  assert.deepEqual(r.map((x) => x.key).sort(), ['evening', 'morning']);
  assert.ok(r.every((x) => x.source === 'start'));
  assert.equal(routineRecs(plan({ tasks: [{ id: 't', title: 'Bir şey' }] })).length, 0);
});

test('adım: hedef alışkanlığın adımları, ailede olan çıkar', () => {
  const targets = [{ title: 'Dişlerini fırçalama', archived: false }];
  const r = stepRecs(plan({ targets }));
  assert.ok(r.length >= 1 && r.length <= 2);
  assert.ok(r.every((x) => /diş/i.test(x.item.template.title) && x.item.template.ages.includes('A')));
  const r2 = stepRecs(plan({ targets, tasks: r.map((x, i) => ({ id: `t${i}`, title: x.item.template.title })) }));
  assert.ok(r2.every((x) => !r.some((y) => y.key === x.key)));
});

test('adım: zorlanılan adımın yerine aynı becerinin daha kolay adımı, nedeniyle', () => {
  const hard = templates.find((t) => t.difficulty === 'hard' && t.ages.includes('A'));
  const tasks = [{ id: 'h', title: hard.title }];
  const r = stepRecs(plan({ tasks, rates: { h: { planned: 10, approved: 2 } } }));
  assert.equal(r.length, 1);
  assert.equal(r[0].source, 'easier');
  assert.equal(r[0].item.template.skill, hard.skill);
  assert.notEqual(r[0].item.template.difficulty, 'hard');
  assert.match(r[0].reasons[0], /%20 onaylandı/);
  // az planlı ya da iyi giden adım için öneri yok
  assert.equal(stepRecs(plan({ tasks, rates: { h: { planned: 3, approved: 0 } } })).length, 0);
  assert.equal(stepRecs(plan({ tasks, rates: { h: { planned: 10, approved: 6 } } })).length, 0);
});

test('adım: ailenin yakında eklemediği şablon tekrar önerilmez', () => {
  const targets = [{ title: 'Dişlerini fırçalama', archived: false }];
  const first = stepRecs(plan({ targets }))[0];
  const suggestions = [{ title: first.item.template.title, status: 'declined', template_key: first.key, created_at: at(5), decided_at: at(5) }];
  assert.ok(!stepRecs(plan({ targets, suggestions })).some((x) => x.key === first.key));
});

test('Aileye öner listesi toplam en çok 3', () => {
  const targets = ['Yatma saatinde yatağa gitmeme', 'Sabah hazırlanırken oyalanma', 'Dişlerini fırçalama', 'Her gün hareket etme'].map((title) => ({ title, archived: false }));
  const { routines: rr, steps } = planRecs(plan({ targets }));
  assert.ok(rr.length <= 2);
  assert.ok(rr.length + steps.length <= MAX_RECS);
});

test('pickDiverse: kaynak sınırı, yer kalırsa doldurur', () => {
  const r = (key, source, score) => ({ key, source, score, item: null, reasons: [] });
  assert.deepEqual(pickDiverse([r('a', 'family', 9), r('b', 'family', 8), r('c', 'family', 7), r('d', 'pair', 1)]).map((x) => x.key), ['a', 'b', 'd']);
  assert.deepEqual(pickDiverse([r('a', 'family', 9), r('b', 'family', 8), r('c', 'family', 7)]).map((x) => x.key), ['a', 'b', 'c']);
});
