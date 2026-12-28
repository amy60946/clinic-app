// iPhone, iPad ve Android'in yerleşim motoru (Yoga) tarayıcıdan farklıdır: `flex: 1` olan bir stile `flexBasis: 'auto'` eklemek
// orada işe yaramaz, taban yine 0 sayılır. Tarayıcıda "Takvim" tam görünürken iPad'de "Takv…" kalmıştı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  (e.isDirectory() ? files(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []));

test("flexBasis: 'auto' yazılan yerde flex: undefined da yazılır", () => {
  const bad = [];
  for (const f of files('src')) {
    fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
      for (const m of l.matchAll(/\{[^{}]*flexBasis: 'auto'[^{}]*\}/g)) if (!/flex: undefined/.test(m[0])) bad.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(bad, []);
});
