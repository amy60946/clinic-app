// Android renk kaynakları (plugins/android-renkler.js) src/theme.ts'teki PALETTE'le aynı mı; uyarlanabilir simge dosyaları yerinde mi
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const { readPalette, androidColor } = createRequire(import.meta.url)('../plugins/android-renkler.js');
const theme = fs.readFileSync(new URL('../src/theme.ts', import.meta.url), 'utf8');
const app = JSON.parse(fs.readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;

test('renk biçimi: #RRGGBB ve rgba → #AARRGGBB', () => {
  assert.equal(androidColor('#0e0E10'), '#FF0E0E10');
  assert.equal(androidColor('rgba(0,0,0,0.62)'), '#9E000000');
  assert.equal(androidColor('rgba(14,14,16,0)'), '#000E0E10');
  assert.throws(() => androidColor('red'));
});

test('PALETTE içindeki her renk Android kaynağına yazılır', () => {
  const block = theme.slice(theme.indexOf('export const PALETTE = {'), theme.indexOf('} as const;'));
  const names = [...block.matchAll(/(\w+)\s*:\s*\[/g)].map((m) => `mm_${m[1]}`);
  const list = readPalette(theme);
  assert.ok(names.length > 60);
  assert.deepEqual(list.map((c) => c.name), names);
  for (const c of list) assert.match(`${c.light}${c.dark}`, /^(#[0-9A-F]{8}){2}$/, c.name);
  assert.equal(new Set(names).size, names.length);
});

test('bozuk satır sessizce atlanmaz', () => {
  assert.throws(() => readPalette("export const PALETTE = {\n  bg: ['#FFFFFF'],\n} as const;"));
  assert.throws(() => readPalette('const x = 1;'));
});

test('eklenti ve uyarlanabilir simge app.json’da', () => {
  assert.ok(app.plugins.includes('./plugins/android-renkler'));
  const icon = app.android.adaptiveIcon;
  for (const key of ['foregroundImage', 'backgroundImage', 'monochromeImage']) {
    const png = fs.readFileSync(new URL(`../${icon[key]}`, import.meta.url));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1024, 1024], key);
  }
});
