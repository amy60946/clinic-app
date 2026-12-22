import { test } from 'node:test';
import assert from 'node:assert/strict';
import { switchWorkspace, workspaceKey } from '../src/lib/workspaceState.ts';

test('varsayılandan varsayılana geçiş de ekranı ve belleği yeniler', () => {
  const a = { id: null, turn: 0 };
  const b = switchWorkspace(a, null);
  assert.equal(b.id, null);
  assert.notEqual(workspaceKey(a), workspaceKey(b));
});
test('bir hesaba gidip dönünce anahtar eski anahtara eşit olmaz', () => {
  const a = switchWorkspace({ id: null, turn: 0 }, 'k1');
  const c = switchWorkspace(switchWorkspace(a, 'k2'), 'k1');
  assert.notEqual(workspaceKey(a), workspaceKey(c));
});
