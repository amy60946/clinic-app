// Yerel iOS yamaları (modules/acik-koyu-katman) React Native'in iç adlarına dayanır; ad değişirse yama sessizce devreden çıkar.
// React Native yükseltilince bu deneme kırılırsa: hata düzelmişse yama kalkar, düzelmemişse yeni ada uyarlanır. Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const rn = (f) => readFileSync(new URL(`../node_modules/react-native/React/Fabric/Mounting/ComponentViews/${f}`, import.meta.url), 'utf8');

test('yazı alanı yaması: karşılaştırma işlevi ve alanın adı React Native\'de duruyor', () => {
  const s = rn('TextInput/RCTTextInputComponentView.mm');
  assert.match(s, /- \(BOOL\)_textOf:\(NSAttributedString \*\)newText equals:\(NSAttributedString \*\)oldText/);
  assert.match(s, /\*_backedTextInputView;/);
  assert.match(s, /if \(\[self _textOf:attributedString equals:_backedTextInputView\.attributedText\]\) \{\s*return;/);
});

test('açık / koyu katman yaması: katman çizimi React Native\'de aynı adla duruyor', () => {
  assert.match(rn('View/RCTViewComponentView.mm'), /- \(void\)invalidateLayer/);
});
