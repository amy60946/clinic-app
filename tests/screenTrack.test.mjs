// Ekran sayımı (ortak akislar.md 9.2, cv 2)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createScreenTracker, NAV_SCREENS, sampleProps, SCREENS } from '../src/lib/screenTrack.ts';

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
const kur = () => { const giden = []; return { giden, s: createScreenTracker((e, p) => giden.push(p?.tab ? `${e}:${p.tab}` : e)) }; };

test('gezinmedeki her ekranın sayım adı var', () => {
  const home = src('screens/HomeScreen.tsx');
  const navs = [...src('components/AppDrawer.tsx').match(/export type NavKey = ([^;]+);/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  const drawn = [...home.matchAll(/\b(?:nav|area) = '(\w+)'/g)].map((m) => m[1]);
  assert.ok(navs.length >= 4 && drawn.length >= 6);
  for (const n of new Set([...navs, ...drawn])) {
    assert.ok(n in NAV_SCREENS || SCREENS.includes(n), `"${n}" ekranı sayılmıyor: src/lib/screenTrack.ts`);
  }
  // kendi sayımını yazanlar gerçekten yazıyor
  assert.match(src('screens/client/ClientScreen.tsx'), /trackScreen\('client'/);
  assert.match(src('screens/MembershipScreen.tsx'), /trackScreen\('membership'/);
  assert.match(src('screens/NotificationsSheet.tsx'), /trackCover\('notifications'/);
});

test('aynı ekran üst üste yazılmaz, öne gelince yeniden yazılır', () => {
  const { giden, s } = kur();
  s.page('home'); s.page('home'); s.page('client', { tab: 'summary' }); s.page('client', { tab: 'routine' }); s.page('home');
  assert.deepEqual(giden, ['screen.home', 'screen.client:summary', 'screen.client:routine', 'screen.home']);
  s.resume();
  assert.equal(giden.at(-1), 'screen.home'); assert.equal(giden.length, 5);
});

test('üstteki pencere sayılır; kapanınca alttaki sayfa yeniden sayılmaz', () => {
  const { giden, s } = kur();
  s.page('client', { tab: 'summary' });
  const kapat = s.cover('client', { tab: 'sessions' });
  s.resume();                       // pencere açıkken dönüş: görünen pencere yazılır
  kapat(); s.page('client', { tab: 'summary' });
  s.cover('client', { tab: 'sessions' });
  assert.deepEqual(giden, ['screen.client:summary', 'screen.client:sessions', 'screen.client:sessions', 'screen.client:sessions']);
});

test('çıkıştan sonra eski ekran yazılmaz', () => {
  const { giden, s } = kur();
  s.page('settings'); s.reset(); s.resume();
  assert.deepEqual(giden, ['screen.settings']);
});

test('örnek ailedeki danışan işleri işaretlenir, gerçek hesap işleri işaretlenmez', () => {
  assert.deepEqual(sampleProps('report.print', { view: 'u' }, true), { view: 'u', sample: true });
  assert.deepEqual(sampleProps('topic.open', undefined, true), { sample: true });
  assert.equal(sampleProps('starter.invite', undefined, true), undefined);
  assert.equal(sampleProps('membership.choose', undefined, true), undefined);
  assert.equal(sampleProps('report.print', undefined, false), undefined);
});
