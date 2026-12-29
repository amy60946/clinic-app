// Hatırlatmalar (src/lib/nudgeCore.ts; ortak akislar.md 25). Çalıştırma: npm test
// Gönderim kuralları sunucuda: ortak supabase/test/test_nudge_engine.sql
import test from 'node:test';
import assert from 'node:assert/strict';
import { remindersOn, nudgeTarget } from '../src/lib/nudgeCore.ts';

test('hatırlatma bayrağı: ürüne özel anahtar tanımlıysa o, değilse genel bayrak', () => {
  assert.equal(remindersOn(undefined), false);
  assert.equal(remindersOn({}), false);
  assert.equal(remindersOn({ nudges_server: true }), true);
  assert.equal(remindersOn({ nudges_server: true, nudges_server_clinic: false }), false, 'ürüne özel kapalı genel açığı ezer');
  assert.equal(remindersOn({ nudges_server: false, nudges_server_clinic: true }), true);
  assert.equal(remindersOn({ nudges_server_parent: true }), false, 'Leikki bayrağı Mercek\'i açmaz');
});

test('hatırlatmaya dokununca: davet türleri davet penceresini açar; çıkarılan bölümlerin eski bildirimi ana ekranda kalır', () => {
  assert.deepEqual(nudgeTarget({ nudge: 'invite_none', ref: null }), { open: 'invite', code: null });
  assert.deepEqual(nudgeTarget({ nudge: 'invite_expiring', ref: 'K7', code: 'K7' }), { open: 'invite', code: 'K7' });
  assert.deepEqual(nudgeTarget({ nudge: 'invite_expiring', ref: 'ABC123' }), { open: 'invite', code: 'ABC123' });
  assert.deepEqual(nudgeTarget({ nudge: 'trial_ending' }), { open: 'membership' });
  for (const nudge of ['training_none', 'training_draft', '', undefined, 7]) assert.equal(nudgeTarget({ nudge, ref: 'x', link_id: 'l' }), null);
  assert.equal(nudgeTarget(null), null);
});
