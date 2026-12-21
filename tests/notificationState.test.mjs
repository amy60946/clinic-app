import test from 'node:test';
import assert from 'node:assert/strict';
import { permissionState, pushSwitch } from '../src/lib/notificationState.ts';

test('Android can still prompt before a final denial', () => {
  assert.equal(permissionState('denied', true), 'undetermined');
  assert.equal(permissionState('denied'), 'denied');
  assert.equal(permissionState('granted', true), 'granted');
  assert.equal(permissionState('undetermined'), 'undetermined');
});

test('only registered push is on, unavailable push is disabled', () => {
  assert.deepEqual(pushSwitch('ok'), { enabled: true, disabled: false });
  assert.deepEqual(pushSwitch('unavailable'), { enabled: false, disabled: true });
  for (const result of ['off', 'denied', 'undetermined']) {
    assert.deepEqual(pushSwitch(result), { enabled: false, disabled: false });
  }
});
