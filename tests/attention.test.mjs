// Dikkat panosu (src/lib/attention.ts). Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reasonsFor, sectionOf, buildBoard, relDay } from '../src/lib/attention.ts';

const now = new Date('2026-11-02T12:00:00Z');
const ago = (d, h = 0) => new Date(now.getTime() - d * 86400000 - h * 3600000).toISOString();
const att = (p = {}) => ({
  link_id: 'L', last_family_at: ago(1), done_7d: 3, abc_7d: 0, abc_last_at: null, logs_7d: 0, decided_7d: 0, decided_last_at: null,
  pending: 0, drafts: 0, plan_unsent: 0, goals_active: 2, review_due: 0, plan_published_at: ago(10), ...p,
});
const keys = (r) => r.map((x) => x.key);

test('nedenler: gönderilmemiş, değerlendirme zamanı, plan yok; yalnız olgu', () => {
  assert.deepEqual(keys(reasonsFor(att({ drafts: 1, plan_unsent: 2, review_due: 1 }), undefined, ago(30), now)), ['unsent', 'review']);
  assert.equal(reasonsFor(att({ drafts: 1, plan_unsent: 2 }), undefined, ago(30), now)[0].text, '3 değişiklik gönderilmedi');
  assert.deepEqual(keys(reasonsFor(att({ goals_active: 0, plan_published_at: null }), undefined, ago(30), now)), ['noplan']);
  assert.deepEqual(keys(reasonsFor(att({ goals_active: 0, plan_published_at: null, drafts: 1 }), undefined, ago(30), now)), ['unsent'],
    'taslağı olan danışanda "plan yok" denmez');
  assert.deepEqual(keys(reasonsFor(att(), undefined, ago(30), now)), [], 'olağan danışanda neden yok');
});

test('aileden yeni: son 7 gün; "Gördüm"den sonra yeni bir şey gelene kadar çıkmaz', () => {
  const a = att({ abc_7d: 2, abc_last_at: ago(0, 3), decided_7d: 1, decided_last_at: ago(2) });
  assert.deepEqual(keys(reasonsFor(a, undefined, ago(30), now)), ['abc', 'decided']);
  assert.equal(reasonsFor(a, undefined, ago(30), now)[0].text, '2 davranış kaydı · bugün');
  assert.deepEqual(keys(reasonsFor(a, ago(1), ago(30), now)), ['abc'], 'görüldükten sonra yalnız yeni davranış kaydı');
  assert.deepEqual(keys(reasonsFor(a, ago(0, 1), ago(30), now)), [], 'hepsi görüldü');
});

test('sessiz: 7+ gün kayıt yok; yeni paylaşım (7 günden genç) sessiz sayılmaz', () => {
  assert.equal(reasonsFor(att({ last_family_at: ago(9) }), undefined, ago(30), now)[0].text, '9 gündür kayıt yok');
  assert.equal(reasonsFor(att({ last_family_at: null }), undefined, ago(30), now)[0].text, 'Henüz kayıt yok');
  assert.deepEqual(keys(reasonsFor(att({ last_family_at: null }), undefined, ago(3), now)), []);
});

test('bölüm önceliği: senin sıran > aileden yeni > sessiz; sıra son kayda göre', () => {
  assert.equal(sectionOf([{ key: 'abc', family: true }, { key: 'review' }]), 'mine');
  assert.equal(sectionOf([{ key: 'abc', family: true }]), 'family');
  assert.equal(sectionOf([{ key: 'quiet' }]), 'quiet');
  assert.equal(sectionOf([{ key: 'pending' }]), 'rest', 'bekleyen öneri tek başına bölüm açmaz');
  const clients = [
    { link_id: 'a', consent_at: ago(30) }, { link_id: 'b', consent_at: ago(30) }, { link_id: 'c', consent_at: ago(30) },
    { link_id: 'd', consent_at: ago(30) }, { link_id: 'yeni', consent_at: ago(1) },
  ];
  const board = buildBoard(clients, {
    a: att({ link_id: 'a', abc_7d: 1, abc_last_at: ago(1), last_family_at: ago(1) }),
    b: att({ link_id: 'b', abc_7d: 1, abc_last_at: ago(0, 2), last_family_at: ago(0, 2) }),
    c: att({ link_id: 'c', last_family_at: ago(12) }),
    d: att({ link_id: 'd', review_due: 1 }),
  }, {}, now);
  assert.deepEqual(board.family.map((r) => r.client.link_id), ['b', 'a'], 'en yeni kayıt üstte');
  assert.deepEqual(board.mine.map((r) => r.client.link_id), ['d']);
  assert.deepEqual(board.quiet.map((r) => r.client.link_id), ['c']);
  assert.deepEqual(board.rest.map((r) => r.client.link_id), ['yeni'], 'özetinde olmayan danışan diğerlerde');
});

test('göreli gün', () => {
  assert.equal(relDay(ago(0, 1), now), 'bugün');
  assert.equal(relDay(ago(1, 1), now), 'dün');
  assert.equal(relDay(ago(4), now), '4 gün önce');
});

test('göreli gün takvime göre (Türkiye): dün akşamki kayıt bu sabah "dün"; gece yarısı sınırı', () => {
  const sabah = new Date('2026-12-24T06:40:00Z');                               // 09.40 TR
  assert.equal(relDay('2026-12-23T15:30:00Z', sabah), 'dün');                   // dün 18.30 TR, 15 saat önce
  assert.equal(relDay('2026-12-23T21:05:00Z', sabah), 'bugün');                 // 00.05 TR (UTC'de hâlâ dün)
  assert.equal(relDay('2026-12-23T20:55:00Z', sabah), 'dün');                   // 23.55 TR
  assert.equal(relDay('2026-12-22T20:55:00Z', sabah), '2 gün önce');
  assert.equal(relDay('2026-12-24T06:41:00Z', sabah), 'bugün');                 // cihaz saati biraz geride
});

test('yedi gün sınırı sunucudaki pencereyle aynı: aynı kayıt hem yeni hem sessiz sayılmaz', () => {
  const sabah = new Date('2026-12-24T06:40:00Z');
  const taze = '2026-12-17T15:30:00Z', eski = '2026-12-17T06:00:00Z';           // ikisi de takvimde 7 gün önce; yalnız ikincisi 7 × 24 saati doldurdu
  const son = '2026-11-20T09:00:00Z';
  assert.deepEqual(keys(reasonsFor(att({ last_family_at: taze, abc_7d: 1, abc_last_at: taze }), undefined, son, sabah)), ['abc']);
  const q = reasonsFor(att({ last_family_at: eski }), undefined, son, sabah);
  assert.deepEqual(keys(q), ['quiet']); assert.equal(q[0].text, '7 gündür kayıt yok');
});

test('Takip Planı açık (varsayılan): eski davranış değişmez', () => {
  const clients = [{ link_id: 'a', consent_at: ago(30) }];
  const board = buildBoard(clients, { a: att({ link_id: 'a', drafts: 1 }) }, {}, now);
  assert.deepEqual(keys(board.mine[0].reasons), ['unsent']);
});

test('Takip Planı kapalı: Senin sıran oluşmaz', () => {
  const clients = ['taslak', 'yok', 'yeni'].map((id) => ({ link_id: id, consent_at: ago(30) }));
  const a = { taslak: att({ link_id: 'taslak', drafts: 2, review_due: 1 }), yok: att({ link_id: 'yok', goals_active: 0, plan_published_at: null }),
    yeni: att({ link_id: 'yeni', abc_7d: 1, abc_last_at: ago(1) }) };
  const board = buildBoard(clients, a, {}, now, { plan: false });
  assert.equal(board.mine.length, 0);
  assert.equal(board.family.map((r) => r.client.link_id).join(), 'yeni');
});
