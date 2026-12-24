// Ebeveynin tanışma yanıtları, uzman görünümü (src/lib/childProfile.ts; ortak durumlar.md P16.1)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { intakeView } from '../src/lib/childProfile.ts';

const { questions } = JSON.parse(readFileSync(new URL('../src/data/intakeQuestions.json', import.meta.url), 'utf8'));
const base = { schema: 'cocuk-profili-v1', updated_at: '2026-12-24T10:00:00Z', routine: null, goals: null, interests: null, motivators: null, works_with: null, frequency: {}, often: [] };

test('null, bilinmeyen şema ve yanıtsız profil: bölüm yok', () => {
  for (const v of [null, undefined, [], 'x', {}, { ...base, schema: 'v9', routine: 'yes' }, base]) assert.equal(intakeView(v, questions), null);
});

test('yanıtlar ebeveynin sözüyle, soru sırasıyla; düzey ve sıralama yok', () => {
  const v = intakeView({ ...base, routine: 'struggle', works_with: ['none'], goals: ['chores', 'bedtime'],
    frequency: { transitions: { value: 'every_day', level: 3 }, organizing: { value: 'never', level: 0 } }, often: ['transitions'] }, questions);
  assert.deepEqual(v.about.map((r) => [r.key, r.values]), [
    ['routine', ['Var ama sürdürmekte zorlanıyoruz']], ['goals', ['Sorumluluklarını düzenli tamamlamak', 'Uyku saatine uymak']], ['works_with', ['Bir uzmanla çalışmıyor']]]);
  assert.deepEqual(v.week.map((r) => [r.label, r.values]), [
    ['İşlerini sıraya koymakta zorlandı', ['Hiç']], ['Plan değişince ya da bir işten ötekine geçerken zorlandı', ['Her gün']]]);
  assert.ok(!/level|often|\b[0-3]\b/.test(JSON.stringify({ a: v.about, w: v.week })));
});

test('aile yanıtları okunmaz, tanınmayan seçenek ekrana çıkmaz', () => {
  const v = intakeView({ ...base, routine: 'yes', interests: ['yeni_secenek', 'books', 'constructor'], family: { main_goal: 'gizli' }, frequency: { waiting: { value: 'yeni' }, baska: { value: 'never' } } }, questions);
  const s = JSON.stringify(v);
  assert.ok(!s.includes('gizli') && !s.includes('yeni') && !s.includes('constructor'));
  assert.deepEqual(v.about.find((r) => r.key === 'interests').values, ['Kitaplar']);
  assert.deepEqual(v.week, []);
});

test('haftalık soruların tarihi: hepsi aynı gün yanıtlandıysa var, yoksa null', () => {
  const frequency = { waiting: { value: 'never' }, worry: { value: 'every_day' } };
  const at = (a, b) => intakeView({ ...base, frequency, answered_at: { child_waiting: a, child_worry: b } }, questions).weekBefore;
  assert.equal(at('2026-12-04T10:00:00Z', '2026-12-04T10:02:00Z'), '2026-12-04T10:00:00Z');
  assert.equal(at('2026-12-04T10:00:00Z', '2026-12-10T10:00:00Z'), null);
  assert.equal(at('2026-12-04T10:00:00Z', undefined), null);
});

test('her çocuk sorusunun adı ve seçenekleri var', () => {
  assert.equal(Object.keys(questions).length, 13);
  for (const q of Object.values(questions)) assert.ok(q.title && Object.keys(q.options).length);
});
