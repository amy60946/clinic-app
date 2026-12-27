import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTapGate, inWorkspace, keepAfterInvalid } from '../src/lib/notificationTap.ts';

const tap = (identifier, date) => ({ notification: { date, request: { identifier } } });

test('aynı dokunuş bir kez işlenir; aynı kimlikle sonraki gün gelen hatırlatma yine açılır', () => {
  const first = createTapGate();
  assert.equal(first(tap('a', 1)), true);
  assert.equal(first(tap('a', 1)), false);   // ekran hesap değişince yeniden kuruldu, telefon aynı bildirimi yeniden verdi
  assert.equal(first(tap('a', 2)), true);
  assert.equal(first(tap('b', 1)), true);
});

test('başka hesabın bildirimi bu hesaba sayılmaz; hesabı yazmayan her yerde sayılır', () => {
  assert.equal(inWorkspace({ data: { clinic_id: 'A' } }, 'A'), true);
  assert.equal(inWorkspace({ data: { clinic_id: 'B' } }, 'A'), false);
  assert.equal(inWorkspace({ data: {} }, 'A'), true);
  assert.equal(inWorkspace({ data: null }, 'A'), true);
  assert.equal(inWorkspace({ data: { clinic_id: 'B' } }, undefined), true);
});

test('geçersiz hesaptan dönüşte bekleyen dokunuş korunur; o hesabınki bırakılır (sonsuz geçiş olmasın)', () => {
  const other = { data: { clinic_id: 'A' } }, dead = { data: { clinic_id: 'X' } };
  assert.equal(keepAfterInvalid(other, 'X'), other);
  assert.equal(keepAfterInvalid(dead, 'X'), undefined);
  assert.equal(keepAfterInvalid(null, 'X'), undefined);
});
