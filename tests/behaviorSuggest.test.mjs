// Hedef davranış öneri sistemi (src/lib/behaviorSuggest.ts; ortak akislar.md 24.1). Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { suggest, intent, cleanName, findSteps, normalize, fillSlots, missingFrom, MIN_SCORE } from '../src/lib/behaviorSuggest.ts';

const lib = JSON.parse(readFileSync(new URL('../src/data/behaviorLibrary.json', import.meta.url), 'utf8'));
const templates = JSON.parse(readFileSync(new URL('../src/data/taskTemplates.json', import.meta.url), 'utf8')).templates;

test('alışkanlık: spor yapma alışkanlığı kazandırmak', () => {
  const s = suggest('spor yapma alışkanlığı kazandırmak', lib);
  assert.ok(s);
  assert.equal(s.entry.key, 'hareket');
  assert.equal(s.habit, true);
  assert.equal(s.direction, 'increase');
  assert.equal(s.directionConfident, true);
  assert.ok(s.name);
  assert.doesNotMatch(s.name.toLocaleLowerCase('tr'), /kazandır|alışkanl|sağla|azalt/);
  assert.equal(cleanName('spor yapma alışkanlığı kazandırmak'), 'Spor yapma');
  const steps = findSteps(s.entry.routine.find, templates, 'B');
  assert.ok(steps.length >= 1 && steps.length <= 4);
  assert.ok(steps.every((t) => t.ages.includes('B')));
});

test('ekranı kapatınca ağlıyor → ekran, azaltılacak, ABC', () => {
  const s = suggest('ekranı kapatınca ağlıyor', lib);
  assert.equal(s.entry.key, 'ekran-kapatma');
  assert.equal(s.direction, 'decrease');
  assert.equal(s.entry.log, 'abc');
  assert.equal(s.habit, false);
});

test('kardeşine vuruyor → kardeş', () => {
  assert.equal(suggest('kardeşine vuruyor', lib).entry.key, 'kardese-vurma');
});

test('olumsuz fiil azaltılacak kaydı seçer, olumlu ad artırılacak kaydı', () => {
  assert.equal(suggest('sırasını beklemiyor', lib).entry.key, 'sira-beklememe');
  assert.equal(suggest('oyuncağını paylaşmıyor', lib).entry.key, 'paylasmama');
  assert.equal(suggest('yönergeye uymuyor', lib).entry.key, 'yonerge-uymama');
  assert.equal(suggest('yatmak istemiyor', lib).entry.key, 'yatma-direnci');
});

test('eşleşme yoksa ya da metin kısaysa null', () => {
  assert.equal(suggest('xyz qwe', lib), null);
  assert.equal(suggest('ağl', lib), null);
  assert.equal(suggest('', lib), null);
});

test('kütüphanede olmayan alışkanlık: yine rutin önerisi', () => {
  const s = suggest('piyano çalışma alışkanlığı', lib);
  assert.ok(s);
  assert.equal(s.entry, null);
  assert.equal(s.habit, true);
  assert.equal(s.direction, 'increase');
});

test('niyet: yön ve hedef biçimi', () => {
  assert.deepEqual(intent('öfke nöbetlerini azaltmak'), { habit: false, direction: 'decrease', aim: true });
  assert.equal(intent('ödeve başlamama').direction, null);   // olumsuz fiil yön göstermez
  assert.equal(intent('Kardeşine vurma').aim, false);
  assert.equal(cleanName('Kardeşine vurma'), null);
});

test('findSteps yaş grubuna uyar', () => {
  const k = findSteps(['spor'], templates, 'K');
  assert.ok(k.every((t) => t.ages.includes('K')));
  assert.equal(findSteps(['zzzz'], templates, null).length, 0);
});

const BANNED = ['tanı', 'tedavi', 'terapi', 'dehb', 'otizm', 'otist', 'ceza', 'mola', 'cezalandır'];

test('kütüphane: alanlar, sınırlar, yasak sözcükler', () => {
  assert.ok(lib.entries.length >= 35 && lib.entries.length <= 45);
  const keys = new Set();
  for (const e of lib.entries) {
    assert.ok(!keys.has(e.key), `yinelenen anahtar ${e.key}`);
    keys.add(e.key);
    assert.ok(['behavior', 'habit'].includes(e.kind), e.key);
    assert.ok(['increase', 'decrease'].includes(e.direction), e.key);
    assert.ok(['frequency', 'abc', 'duration'].includes(e.log), e.key);
    assert.ok(e.title && e.title.length <= 60, e.key);
    assert.ok(e.logWhy && e.logWhy.length <= 60, e.key);
    assert.ok(e.description && e.description.length <= 300, e.key);
    assert.ok(e.stems.length >= 1 && Array.isArray(e.hints), e.key);
    assert.ok(e.strategies.length >= 3 && e.strategies.length <= 5, e.key);
    assert.ok(e.strategies.every((x) => x.length <= 60), e.key);
    for (const f of ['antecedents', 'consequences']) {
      assert.ok(e[f].length >= 4 && e[f].length <= 6, `${e.key} ${f}`);
      assert.ok(e[f].every((x) => x.length <= 40), `${e.key} ${f}`);
    }
    if (e.kind === 'habit') {
      assert.equal(e.direction, 'increase', e.key);
      assert.ok(e.routine && e.routine.find.length >= 1, e.key);
    }
    const text = [e.title, e.logWhy, e.description, ...e.strategies, ...e.antecedents, ...e.consequences, e.routine?.note ?? ''].join(' ');
    for (const t of normalize(text)) {
      for (const b of BANNED) assert.ok(!t.startsWith(b), `${e.key}: yasak sözcük "${t}"`);
    }
  }
});

test('her kaydın kendi adı en üstte kendisini bulur', () => {
  for (const e of lib.entries) {
    const s = suggest(e.title, lib);
    assert.ok(s && s.entry, `${e.key}: eşleşme yok`);
    assert.equal(s.entry.key, e.key, `${e.key} → ${s.entry.key}`);
    assert.ok(s.score >= MIN_SCORE);
    assert.equal(s.name, null);
  }
});

test('her alışkanlığın en az bir yaş grubunda hazır adımı var', () => {
  for (const e of lib.entries.filter((x) => x.kind === 'habit')) {
    assert.ok(findSteps(e.routine.find, templates, null).length >= 1, e.key);
  }
});

test('fillSlots: boş kutu, yineleme, sınır', () => {
  assert.deepEqual(fillSlots(['A', ''], ['B', 'a', 'C'], 3), ['A', 'B', 'C']);
  assert.deepEqual(fillSlots(['A', 'B'], ['C', 'D'], 3), ['A', 'B', 'C']);
  assert.deepEqual(missingFrom(['Önceden haber ver', ''], ['önceden haber ver', 'İki seçenek sun']), ['İki seçenek sun']);
});
