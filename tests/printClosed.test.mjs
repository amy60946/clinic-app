import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { printClosed } from '../src/lib/printClosed.ts';

test('yazdırma penceresini kapatmak hata sayılmaz, gerçek hatalar sayılır', () => {
  assert.equal(printClosed({ code: 'ERR_PRINT_INCOMPLETE', message: "Calling the 'print' function has failed" }), true);
  assert.equal(printClosed(new Error("Calling the 'print' function has failed → Caused by: Printing did not complete")), true);
  assert.equal(printClosed({ code: 'ERR_PRINTING_JOB_FAILED', message: 'Printing job encountered an error.' }), false);
  assert.equal(printClosed(null), false);
});

test("expo-print'in kapatma hatası hâlâ aynı adla geliyor", () => {
  const swift = readFileSync(new URL('../node_modules/expo-print/ios/ExpoPrintExceptions.swift', import.meta.url), 'utf8');
  assert.match(swift, /class PrintIncompleteException: Exception/);
  assert.match(swift, /"Printing did not complete"/);
});
