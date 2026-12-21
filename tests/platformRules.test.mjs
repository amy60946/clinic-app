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
