// Hedef davranış öneri sistemi (src/lib/behaviorSuggest.ts; ortak akislar.md 24.1). Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { suggest, intent, cleanName, findSteps, normalize, fillSlots, missingFrom, fold, stemsFromText, MIN_SCORE, CONFIDENT_SCORE } from '../src/lib/behaviorSuggest.ts';
import { cleanOptions, MAX_OPTIONS, OPTION_MAX } from '../src/lib/behaviorRows.ts';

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

// Yasak sözcükler: tanı / tedavi dili, ceza, utandırma, kısıtlama; "tanı" yalnız tam sözcük ("tanıdık" serbest)
const BANNED_PREFIX = ['tedavi', 'terapi', 'dehb', 'otizm', 'otist', 'ceza', 'mola', 'cezalandır', 'dayak', 'utandır', 'tehdit', 'kilitle', 'ilaç', 'bilimsel', 'kanıtlan', 'araştırma'];
const BANNED_WORD = ['tanı', 'tanısı', 'tanılı'];
// Güvenlikle ilgili kayıtlar: ilk strateji güvenliği sağlamak
const SAFETY = ['vurma', 'kardese-vurma', 'isirma', 'esya-firlatma', 'esyaya-zarar', 'kendine-zarar', 'elinden-kacma'];

test('kütüphane: alanlar, sınırlar, yasak sözcükler', () => {
  assert.equal(lib.version, 3);   // sürüm 3: themes ve pair (öneri motoru; tests/recEngine.test.mjs)
  assert.ok(lib.entries.length >= 55 && lib.entries.length <= 70, `${lib.entries.length} kayıt`);
  const keys = new Set();
  for (const e of lib.entries) {
    assert.ok(/^[a-z0-9-]+$/.test(e.key), e.key);
    assert.ok(!keys.has(e.key), `yinelenen anahtar ${e.key}`);
    keys.add(e.key);
    assert.ok(['behavior', 'habit'].includes(e.kind), e.key);
    assert.ok(['increase', 'decrease'].includes(e.direction), e.key);
    assert.ok(['frequency', 'abc', 'duration'].includes(e.log), e.key);
    assert.ok(e.title && e.title.length <= 60, e.key);
    assert.ok(e.logWhy && e.logWhy.length <= 60, e.key);
    assert.match(e.logWhy, { frequency: /Sıklık$/, abc: /ABC$/, duration: /Süre$/ }[e.log], `${e.key}: gerekçe kayıt türüyle uyuşmuyor`);
    assert.ok(e.description && e.description.length <= 300, e.key);
    assert.ok(e.stems.length >= 1 && Array.isArray(e.hints), e.key);
    for (const st of [...e.stems, ...e.hints]) assert.equal(st, st.trim().toLocaleLowerCase('tr'), `${e.key}: kök küçük harf ve boşluksuz olmalı "${st}"`);
    assert.ok(e.strategies.length >= 3 && e.strategies.length <= 6, e.key);
    assert.ok(e.strategies.every((x) => x.length <= 70), e.key);
    assert.equal(new Set(e.strategies.map((x) => x.toLocaleLowerCase('tr'))).size, e.strategies.length, `${e.key}: yinelenen strateji`);
    for (const f of ['antecedents', 'consequences']) {
      const l = e[f];
      assert.ok(l.length >= 4 && l.length <= 6 && l.length <= MAX_OPTIONS, `${e.key} ${f}`);
      assert.ok(l.every((x) => x.trim() === x && x.length >= 2 && x.length <= 60 && x.length <= OPTION_MAX), `${e.key} ${f}: uzunluk`);
      assert.equal(new Set(l.map((x) => x.toLocaleLowerCase('tr'))).size, l.length, `${e.key} ${f}: yinelenen seçenek`);
      assert.ok(l.every((x) => x.toLocaleLowerCase('tr') !== 'diğer'), `${e.key} ${f}: "Diğer" seçeneği listede olmaz`);
      assert.deepEqual(cleanOptions(l), l, `${e.key} ${f}: cleanOptions değiştirmemeli`);
    }
    if (e.kind === 'habit') {
      assert.equal(e.direction, 'increase', e.key);
      assert.ok(e.routine && e.routine.note && e.routine.find.length >= 1, e.key);
    } else assert.equal(e.routine, undefined, e.key);
    const text = [e.title, e.logWhy, e.description, ...e.strategies, ...e.antecedents, ...e.consequences, e.routine?.note ?? ''].join(' ');
    assert.doesNotMatch(text, /%|\d+\s*(kat|yüzde)|yüzde\s*\d/, `${e.key}: oran ya da yüzde iddiası`);
    for (const t of normalize(text)) {
      for (const b of BANNED_PREFIX) assert.ok(!t.startsWith(b), `${e.key}: yasak sözcük "${t}"`);
      assert.ok(!BANNED_WORD.includes(t), `${e.key}: yasak sözcük "${t}"`);
    }
  }
  for (const k of SAFETY) {
    const e = lib.entries.find((x) => x.key === k);
    assert.ok(e, k);
    assert.match(e.strategies[0], /güven/i, `${k}: ilk strateji güvenlik olmalı`);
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

// Alışkanlıkların hazır adımları: her kök katalogda en az bir adım bulur; her yaş grubunda adım çıkar (bilinen boşluklar dışında);
// bulunan adımlar o yaş grubuna uygun ve aynı rutinde yinelenmez.
const NO_STEPS = new Set(['odev-duzeni:K']);   // katalogda okul öncesine ödev adımı yok (bilerek)
test('alışkanlık: hazır adımlar her yaş grubunda çözülür', () => {
  for (const e of lib.entries.filter((x) => x.kind === 'habit')) {
    for (const st of e.routine.find) assert.ok(findSteps([st], templates, null).length >= 1, `${e.key}: "${st}" katalogda adım bulmuyor`);
    for (const band of ['K', 'A', 'B', 'C']) {
      const steps = findSteps(e.routine.find, templates, band);
      if (NO_STEPS.has(`${e.key}:${band}`)) { assert.equal(steps.length, 0, `${e.key}:${band} artık adım buluyor, listeden çıkar`); continue; }
      assert.ok(steps.length >= 1, `${e.key}: ${band} yaş grubunda adım yok`);
      assert.ok(steps.length <= 4 && steps.every((t) => t.ages.includes(band)), `${e.key}:${band}`);
      assert.equal(new Set(steps.map((t) => t.key)).size, steps.length, `${e.key}:${band} yinelenen adım`);
    }
  }
});

test('fillSlots: boş kutu, yineleme, sınır', () => {
  assert.deepEqual(fillSlots(['A', ''], ['B', 'a', 'C'], 3), ['A', 'B', 'C']);
  assert.deepEqual(fillSlots(['A', 'B'], ['C', 'D'], 3), ['A', 'B', 'C']);
  assert.deepEqual(missingFrom(['Önceden haber ver', ''], ['önceden haber ver', 'İki seçenek sun']), ['İki seçenek sun']);
});

// ---------------------------------------------------------------- kalite denetimi (7 Aralık 2026)
// Değerlendirme kümesinden seçme durumlar (docs/arastirma/oneri-sistemi-benchmark.md "Kalite denetimi").
// [yazılan, beklenen kayıt (null: öneri olmamalı), { h: alışkanlık mı, d: yön }]
const CASES = [
  // Türkçe harfsiz, büyük harf, ek ve yumuşama
  ['ekrani kapatinca agliyor', 'ekran-kapatma', { d: 'decrease' }],
  ['EKRANI KAPATINCA AĞLIYOR', 'ekran-kapatma'],
  ['ofke nobetlerini azaltmak', 'ofke-nobeti', { d: 'decrease' }],
  ['isiriyor', 'isirma'],
  ['kufretme', 'kaba-soz'],
  ['paylasmiyor', 'paylasmama', { d: 'decrease' }],
  ['paylasmayi ogretmek', 'paylasma', { d: 'increase' }],
  ['tırnağını yiyor', 'tirnak-yeme'],
  ['dislerini fircalama', 'dis-fircalama', { h: true }],
  // yazım hatası
  ['kardşine vuruyor', 'kardese-vurma'],
  ['tırnk yeme', 'tirnak-yeme'],
  // yakın kayıtları ayırma
  ['kardeşine vuruyor', 'kardese-vurma'],
  ['kardeşiyle sürekli kavga ediyor', 'kardes-kavga'],
  ['kendine vurma', 'kendine-zarar'],
  ['başını duvara vuruyor', 'kendine-zarar'],
  ['kitaplarını yırtıyor', 'esyaya-zarar'],
  ['ekran süresini azaltmak', 'ekran-sure', { h: false, d: 'decrease' }],
  ['Çocuğun akşamları tablet süresi bitince ağlayıp bağırması', 'ekran-kapatma'],
  ['telefonla konuşurken sürekli araya giriyor', 'soz-kesme'],
  ['lafımı kesiyor', 'soz-kesme'],
  ['okula bırakırken ağlıyor', 'okul-ayrilma'],
  ['istediği olmayınca ağlıyor', 'aglama'],
  ['sinirlendiğinde kendini yerden yere atıyor', 'ofke-nobeti'],
  ['yemekte oyalanıyor', 'yemekte-oyalanma'],
  ['kendi kendine yemek yeme', 'kendi-yemek', { d: 'increase' }],
  ['yemekte masadan kalkıyor', 'sofradan-kalkma'],
  ['derste yerinden kalkıyor', 'yerinden-kalkma'],
  ['sabahları okula geç kalma', 'sabah-hazirlanma'],
  ['ders çalışmaya oturmuyor', 'odeve-erteleme'],
  ['ödeve başlamayı erteliyor', 'odeve-erteleme', { d: 'decrease' }],
  ['yatma saatinde uzun pazarlık', 'yatma-direnci'],
  ['ebeveyn yatağında uyumak istiyor', 'kendi-yataginda'],
  ['isteğini sözle söyleme', 'istek-sozle'],
  ['ev işlerine yardım etme', 'ev-isi', { h: true }],
  ['yüzünü yıkayıp saçını tarama', 'oz-bakim', { h: true }],
  ['sınıfta sürekli kalkıp dolaşıyor', 'yerinden-kalkma'],
  ['oyunu bitirip yemeğe geçmekte zorlanıyor', 'gecis-zorlanma'],
  // olumsuz fiil ve yön
  ['sırasını beklemiyor', 'sira-beklememe', { d: 'decrease' }],
  ['sıra beklemeyi kazandırmak', 'sira-bekleme', { d: 'increase' }],
  ['yardım istemeyi öğrenmesi', 'yardim-isteme', { d: 'increase' }],
  ['merhaba demeyi öğretmek', 'selamlama', { d: 'increase' }],
  ['göreve odaklanma süresini artırmak', 'gorevi-surdurme', { d: 'increase' }],
  // alışkanlık: yalnız artırılacak hedefte rutin
  ['spor yapma alışkanlığı kazandırmak', 'hareket', { h: true, d: 'increase' }],
  ['uyku düzeni', 'erken-yatma', { h: true }],
  ['tırnak yeme alışkanlığını bırakmak', 'tirnak-yeme', { h: false, d: 'decrease' }],
  ['piyano çalışma alışkanlığı', null, { h: true, d: 'increase' }],
  ['şeker yeme alışkanlığını azaltmak', null, { h: false }],
  // öneri olmamalı: tek genel sözcük, bağlam, tanı, özellik, Türkçe harf çakışması
  ['okul', null], ['ders', null], ['yemek', null], ['oyun', null], ['ekran', null],
  ['kardeşi doğdu', null], ['sessiz kalma', null], ['dışarıda oynamayı seviyor', null], ['disarida oynamak', null],
  ['uyum sorunu', null], ['çok hareketli', null], ['okuma yazma güçlüğü', null],
  ['özgüven geliştirmek', null], ['arkadaşıyla kavga ediyor', null], ['vurma ve bağırma', null],
];

test('değerlendirme kümesi: beklenen kayıt, alışkanlık ve yön', () => {
  const keys = new Set(lib.entries.map((e) => e.key));
  for (const [text, key, o = {}] of CASES) {
    if (key) assert.ok(keys.has(key), `bilinmeyen anahtar ${key}`);
    const s = suggest(text, lib);
    assert.equal(s?.entry?.key ?? null, key, `"${text}"`);
    if (o.h !== undefined) assert.equal(s?.habit ?? false, o.h, `"${text}" alışkanlık`);
    if (o.d !== undefined) assert.equal(s?.direction, o.d, `"${text}" yön`);
  }
});

test('Türkçe harfsiz yazım bir yönde: "agliyor" "ağl"ı bulur, "dışarı" "diş" değildir', () => {
  assert.equal(fold('Ağlıyor dişleri'), 'Agliyor disleri');
  assert.deepEqual(normalize("Ali'nin ISIRMASI"), ['alinin', 'isirmasi']);   // Türkçe harf yoksa İngilizce küçük harf
  assert.deepEqual(normalize('ISIRMA ağlama'), ['ısırma', 'ağlama']);
  const e = lib.entries.find((x) => x.key === 'dis-fircalama');
  assert.equal(suggest('dişlerini fırçalama', lib).entry.key, 'dis-fircalama');
  assert.ok(!e.stems.includes('diş'), '"diş" tek başına kök olursa ASCII "disari" ile çakışır');
});

test('eşit ve emin olunmayan iki aday: öneri yok; emin eşleşmede ad önerilir', () => {
  assert.equal(suggest('ekran', lib), null);
  const s = suggest('kardeşine vuruyor', lib);
  assert.ok(s.confident && s.score >= CONFIDENT_SCORE);
  assert.equal(s.name, 'Kardeşine vurma');
  assert.ok(s.alternatives.length <= 2);
});

test('rutin adım kökleri: kütüphanesiz alışkanlıkta genel sözcükler aranmaz', () => {
  assert.deepEqual(stemsFromText('piyano çalışma alışkanlığı'), ['piyan']);
  assert.deepEqual(stemsFromText('düzenli resim yapma rutini'), ['resim']);
});
