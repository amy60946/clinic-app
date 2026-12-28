import test from 'node:test';
import assert from 'node:assert/strict';
import { androidTablet, desktopLayout, subscriptionStore } from '../src/lib/platformRules.ts';

test('tablet size uses shortest side, desktop uses current window', () => {
  assert.equal(androidTablet(599, 1200), false);
  assert.equal(androidTablet(1200, 600), true);
  assert.equal(androidTablet(600, 1200), true);
  assert.equal(desktopLayout(true, 'web', 699), false);
  assert.equal(desktopLayout(true, 'web', 700), true);
  assert.equal(desktopLayout(true, 'ipad', 1200), false);
  assert.equal(desktopLayout(false, 'web', 899), false);
  assert.equal(desktopLayout(false, 'web', 900), true);
});

test('explicit billing store wins, ambiguous Android memberships stay neutral', () => {
  assert.equal(subscriptionStore('app_store', 'play_store'), 'app_store');
  assert.equal(subscriptionStore('play_store', 'web'), 'play_store');
  assert.equal(subscriptionStore('revenuecat', 'app_store'), 'app_store');
  assert.equal(subscriptionStore('revenuecat', 'play_store'), null);
  assert.equal(subscriptionStore('manual', 'play_store'), null);
});

test('güncelleme ekranı doğru mağazayı söyler, TestFlight demez', async () => {
  const { updateStore } = await import('../src/lib/platformRules.ts');
  assert.deepEqual(updateStore('ios'), { text: "App Store'dan güncelle.", button: "App Store'da aç", url: null });
  assert.equal(updateStore('ios', 'https://apps.apple.com/tr/app/moyo-mercek/id1234567890').url, 'https://apps.apple.com/tr/app/moyo-mercek/id1234567890');
  assert.equal(updateStore('ios', 'https://ornek.com/app').url, null);
  assert.match(updateStore('android').text, /Google Play/);
  const ekran = (await import('node:fs')).readFileSync('src/screens/ConfigGate.tsx', 'utf8');
  assert.doesNotMatch(ekran, /TestFlight/);
});
test("Apple'ın gizlediği adres iki alan adında da tanınır", async () => {
  const { isHiddenEmail } = await import('../src/lib/platformRules.ts');
  for (const e of ['abc12@privaterelay.appleid.com', 'abc12@private.icloud.com', 'ABC@PRIVATE.ICLOUD.COM ']) assert.ok(isHiddenEmail(e), e);
  for (const e of ['uzman@icloud.com', 'a@private.icloud.com.ornek.com', 'a@ornek-private.icloud.com', '']) assert.ok(!isHiddenEmail(e), e);
});
test('gizlilik bildirimi App Store etiketiyle aynı (ortak magaza/app-privacy.md)', async () => {
  const { ios } = JSON.parse((await import('node:fs')).readFileSync('app.json', 'utf8')).expo; const m = ios.privacyManifests;
  assert.equal(m.NSPrivacyTracking, false);
  const ad = (s) => s.replace('NSPrivacyCollectedDataType', '');
  assert.deepEqual(m.NSPrivacyCollectedDataTypes.map((x) => ad(x.NSPrivacyCollectedDataType)).sort(),
    ['DeviceID', 'EmailAddress', 'EmailsOrTextMessages', 'Name', 'OtherDataTypes', 'OtherUserContent', 'ProductInteraction', 'PurchaseHistory', 'UserID']);
  for (const x of m.NSPrivacyCollectedDataTypes) {
    assert.equal(x.NSPrivacyCollectedDataTypeLinked, true); assert.equal(x.NSPrivacyCollectedDataTypeTracking, false);
    assert.equal(x.NSPrivacyCollectedDataTypePurposes.length, ad(x.NSPrivacyCollectedDataType) === 'ProductInteraction' ? 2 : 1);
  }
});

test('Android: kullanılmayan izinler (kamera, ses kaydı, dosyalar, üstte çizme) istenmez', async () => {
  const { android } = JSON.parse((await import('node:fs')).readFileSync('app.json', 'utf8')).expo;
  assert.deepEqual(android.permissions, ['android.permission.POST_NOTIFICATIONS']);
  for (const p of ['CAMERA', 'RECORD_AUDIO', 'SYSTEM_ALERT_WINDOW', 'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE']) {
    assert.ok(android.blockedPermissions.includes(`android.permission.${p}`), p);
  }
  assert.equal(android.allowBackup, false);
});
