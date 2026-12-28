// Ekrana çıkan yazılar ve ekran okuyucu: kodun yapısından denetlenir (yorumlar sayılmaz).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []));
const parsed = files('src').map((f) => [f, ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, /x$/.test(f) ? ts.ScriptKind.TSX : ts.ScriptKind.TS)]);
const at = (f, src, n) => `${f}:${src.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
const walk = (n, see) => { see(n); ts.forEachChild(n, (c) => walk(c, see)); };

test('ekrana teknik söz çıkmaz (SQL, Supabase, veritabanı güncellemesi, dosya adı)', () => {
  const bad = [];
  // supabase.ts: yalnız geliştirici günlüğü (console.warn)
  for (const [f, src] of parsed.filter(([x]) => x !== 'src/lib/supabase.ts')) walk(src, (n) => {
    const text = ts.isStringLiteralLike(n) || ts.isJsxText(n) || n.kind === ts.SyntaxKind.TemplateHead || n.kind === ts.SyntaxKind.TemplateMiddle || n.kind === ts.SyntaxKind.TemplateTail ? n.text : '';
    if (/\s/.test(text.trim()) && /\bSQL\b|Supabase|[Vv]eritaban|\.sql\b|PGRST|RevenueCat|bayra(k|ğı)\b/.test(text)) bad.push(`${at(f, src, n)} ${text.trim().slice(0, 90)}`);
  });
  assert.deepEqual(bad, []);
});

// iPhone ve iPad'de ekran okuyucu, basılabilir bir kutunun içindeki düğmeleri göremez: satır RowTarget ile yazılır
test('düğmenin içinde düğme yok', () => {
  const PRESS = /^(Pressable|TouchableOpacity|IconButton|SmallButton|Switch|Toggle|Cta|Second|LinkText|InlineLink|InfoText|TextInput|Input|PillTabs|ChipBar|Segmented|CheckRow)$/;
  const bad = [];
  for (const [f, src] of parsed) (function go(n, outer) {
    let next = outer;
    if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) {
      const o = n.openingElement ?? n; const tag = o.tagName.getText();
      const presses = PRESS.test(tag) || (tag === 'Text' && o.attributes.properties.some((p) => p.name?.getText() === 'onPress'));
      if (outer && presses) bad.push(`${at(f, src, n)} <${tag}>, dışı satır ${outer}`);
      if (tag === 'Pressable') next = /\.\.\.rowProps|accessible=\{false\}/.test(o.getText()) ? null : src.getLineAndCharacterOfPosition(n.getStart()).line + 1;
    }
    ts.forEachChild(n, (c) => go(c, next));
  })(src, null);
  assert.deepEqual(bad, []);
});

// Yalnız simge taşıyan düğme (yazısı yok) ekran okuyucuda adsız kalır; anahtar ve onay kutusunun adını tür denetimi zorunlu tutar (27 Aralık 2026)
test('yalnız simgeli düğmenin ekran okuyucu adı var', () => {
  const SIMGE = new Set(['Ionicons', 'View', 'ActivityIndicator', 'Animated.View', 'Image']);
  const bad = [];
  for (const [f, src] of parsed) {
    const walk = (n) => {
      if (ts.isJsxElement(n) && /^(Pressable|TouchableOpacity)$/.test(n.openingElement.tagName.getText())) {
        const tag = n.openingElement.getText();
        const names = []; let kids = false;
        const inner = (c) => {
          if (ts.isJsxOpeningElement(c) || ts.isJsxSelfClosingElement(c)) names.push(c.tagName.getText());
          if (ts.isIdentifier(c) && c.text === 'children') kids = true;
          ts.forEachChild(c, inner);
        };
        n.children.forEach(inner);
        const named = /accessibilityLabel|aria-label|accessible=\{false\}|accessibilityElementsHidden|\.\.\.rowProps/.test(tag);
        if (!named && !kids && names.length && names.every((x) => SIMGE.has(x))) bad.push(at(f, src, n));
      }
      ts.forEachChild(n, walk);
    };
    walk(src);
  }
  assert.deepEqual(bad, []);
});

// react-native-web `accessibilityState`i okumaz: web panelinde seçili / işaretli / açık bilgisi kayboluyordu (27 Aralık 2026).
// Seçenek, kutu ve anahtar `aria-checked`, sekme `aria-selected`, açılır başlık `aria-expanded`, listede seçili düğme `currentProps` (lib/a11y.ts).
test('durum bilgisi web ekran okuyucusuna da gider', () => {
  const bad = [];
  for (const [f, src] of parsed) {
    const walk = (n) => {
      if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
        const s = n.getText(), role = /accessibilityRole=(?:"(\w+)"|\{[^}]*'(radio|checkbox|switch|tab)')/.exec(s);
        if (/\baccessibilityState=/.test(s)) bad.push(`${at(f, src, n)} accessibilityState`);
        const r = role?.[1] ?? role?.[2];
        if (/^(radio|checkbox|switch)$/.test(r) && !/aria-checked=/.test(s)) bad.push(`${at(f, src, n)} ${r}: aria-checked yok`);
        if (r === 'tab' && !/aria-selected=/.test(s)) bad.push(`${at(f, src, n)} tab: aria-selected yok`);
      }
      ts.forEachChild(n, walk);
    };
    walk(src);
  }
  assert.deepEqual(bad, []);
});
