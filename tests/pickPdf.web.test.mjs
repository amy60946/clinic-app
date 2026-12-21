import test from 'node:test';
import assert from 'node:assert/strict';
import { pickPdf } from '../src/lib/pickPdf.web.ts';

test('PDF okuma hatası seçimi beklemede bırakmadan çağırana iletilir', async (t) => {
  const error = new Error('Dosya okunamadı');
  const input = {
    files: [{ name: 'belge.pdf', size: 4, async arrayBuffer() { throw error; } }],
    addEventListener() {},
    click() { this.onchange(); },
  };
  const previous = globalThis.document;
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  globalThis.document = { createElement: () => input };
  await assert.rejects(pickPdf(), error);
});
