// Ekran okuyucu: dokunulan her alanın rolü, yazılan her alanın adı olmalı ("düğme", "Ebeveynin e-postası, metin alanı").
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { parse } from '@babel/parser';
const dosyalar = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? dosyalar(`${d}/${f.name}`) : f.name.endsWith('.tsx') ? [`${d}/${f.name}`] : []));
const gez = (n, f) => { if (!n || typeof n.type !== 'string') return; f(n); for (const k in n) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach((x) => gez(x, f)); else if (v && typeof v === 'object') gez(v, f); } };
const eleman = []; for (const f of dosyalar('src')) { const s = fs.readFileSync(f, 'utf8'); gez(parse(s, { sourceType: 'module', plugins: ['typescript', 'jsx'] }).program, (n) => { if (n.type !== 'JSXElement') return;
  const o = n.openingElement; eleman.push({ yer: `${f}:${o.loc.start.line}`, ad: o.name.name, n, a: Object.fromEntries(o.attributes.map((q) => [q.name?.name ?? '...', q.value ? s.slice(q.value.start, q.value.end) : ''])) }); }); }

test('dokunulan her alan rolünü söyler', () => {
  const kotu = eleman.filter((e) => e.ad === 'Pressable' && !('accessibilityRole' in e.a) && !('accessible' in e.a) && !('...' in e.a)).filter((e) => {
    let ic = false; gez(e.n, (x) => { if (x !== e.n && x.type === 'JSXElement' && x.openingElement.name.name === 'Pressable') ic = true; }); return !ic; });   // içinde düğme olan karartma alanı hariç
  assert.deepEqual(kotu.map((e) => e.yer), []);
});
test('yazılan her alanın adı var; "Ör. …" örneği ad yerine geçmez', () => {
  const kotu = eleman.filter((e) => /^(TextInput|Input)$/.test(e.ad) && !('accessibilityLabel' in e.a) && !/components\/ui\.tsx|Onboarding\.tsx|Preview\.tsx/.test(e.yer)   // tanıtım çizimi ve ebeveyn önizlemesi hariç
    && (e.ad === 'TextInput' || !e.a.placeholder || /^\{?["'`](Ör|ör|https|\d)/.test(e.a.placeholder)));
  assert.deepEqual(kotu.map((e) => e.yer), []);
});
test('simge karakteri ekran okuyucuya gitmez; adı olan simge iconLabel ile yazılır', () => {
  assert.match(fs.readFileSync('index.ts', 'utf8'), /^hideIconsFromReaders\(\);$/m);
  assert.deepEqual(eleman.filter((e) => e.ad === 'Ionicons' && 'accessibilityLabel' in e.a).map((e) => e.yer), []);   // gizli kalırdı
});
