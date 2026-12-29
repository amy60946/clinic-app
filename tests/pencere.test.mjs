// Pencereler tek yerden: RN'nin Modal'ı doğrudan kullanılırsa iOS'ta güvenli alan 0 kalır (başlık saatin altına girer, geri düğmesi
// dokunuş almaz), Android'de klavye yazı kutusunun üstüne biner.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const dosyalar = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? dosyalar(`${d}/${f.name}`) : /\.tsx?$/.test(f.name) ? [`${d}/${f.name}`] : []));
test("RN Modal'ı yalnız components/KeyboardSpace.tsx alır", () => {
  const kotu = dosyalar('src').filter((f) => f !== 'src/components/KeyboardSpace.tsx')
    .filter((f) => [...fs.readFileSync(f, 'utf8').matchAll(/import\s+(?:React,\s*)?\{([^}]*)\}\s+from 'react-native'/g)].some((m) => /(^|[\s,])Modal([\s,]|$)/.test(m[1])));
  assert.deepEqual(kotu, []);
});
test('iOS penceresinin kendi güvenli alan sağlayıcısı var', () => {
  assert.match(fs.readFileSync('src/components/KeyboardSpace.tsx', 'utf8'), /'ios'\) return <RNModal \{\.\.\.props\}><SafeAreaProvider>\{children\}<\/SafeAreaProvider><\/RNModal>/);
});

// Klavye açıkken düğmeye ilk dokunuş çalışsın: kaydırma alanı bu ayarı taşımazsa ilk dokunuş yalnız klavyeyi kapatır. Pencerenin
// arkasındaki sayfa da sayılır (React ağacında pencere onun içindedir), bu yüzden her kaydırma alanında yazılı olmalı
test('her kaydırma alanı keyboardShouldPersistTaps taşır', () => {
  const eksik = [];
  for (const f of dosyalar("src").filter((x) => x.endsWith(".tsx"))) {
    const t = fs.readFileSync(f, "utf8");
    for (const m of t.matchAll(/(?<![\w.])<(ScrollView|FlatList|SectionList|TabBarScrollView|Animated\.ScrollView)(?=\s)/g)) {
      const line = t.slice(t.lastIndexOf('\n', m.index) + 1, m.index); if (line.includes('//')) continue;
      let i = m.index + m[0].length, d = 0;
      for (; i < t.length; i++) { if (t[i] === '{') d++; else if (t[i] === '}') d--; else if (t[i] === '>' && d === 0 && t[i - 1] !== '=') break; }
      if (!t.slice(m.index, i).includes('keyboardShouldPersistTaps')) eksik.push(`${f}:${t.slice(0, m.index).split('\n').length}`);
    }
    assert.ok(!/(?<=[\s(])<(ScrollView|FlatList|SectionList)>/.test(t.replace(/\/\/.*$/gm, '')), `${f}: ayarsız <ScrollView>`);
  }
  assert.deepEqual(eksik, []);
});

// "n adım seçildi · Devam" çubuğu pencerenin altında durur; iOS'ta klavye onu örter
test('aileye önerilecek adım seçilince klavye kapanır', () => {
  assert.match(fs.readFileSync('src/screens/client/SuggestionsTab.tsx', 'utf8'), /const toggle = \(id: string\) => \{ if \(Platform\.OS !== 'web'\) Keyboard\.dismiss\(\);/);
});
// Geniş ekranda sütun kaydırma alanının dışına (flex: 1 + maxWidth) ya da içerik kabına (contentContainerStyle) konursa kenar
// boşluğundan sürüklemek sayfayı kaydırmaz: iOS dokunuşu yalnız içerik kabının içinde kaydırma alanına verir. iPad'de elin
// durduğu yer tam orasıdır. Kap tam genişlikte kalır, sütun onun içindeki View'dadır: `inColumn` (lib/pageEdges.tsx).
test('kayan pencerede kenar boşluğu da kaydırır', () => {
  // takvimin telefon düzeni pencere değil, sayfanın kendisi; parmakla gün değiştirme de o sütunda
  const kotu = dosyalar('src').filter((f) => f !== 'src/screens/calendar/CalendarScreen.tsx').filter((f) => {
    const s = fs.readFileSync(f, 'utf8');
    return /<(ScrollView|FlatList)/.test(s)
      && (/flex: 1, width: '100%', maxWidth: \d+, alignSelf: 'center'/.test(s) || /contentContainerStyle=\{\{[^}]*(inColumn|maxWidth)/.test(s));
  });
  assert.deepEqual(kotu, []);
});

test('otomatik kilit açık pencerenin üstünde kalır', () => {
  // Android: kutu yeniden kurulursa içindeki pencere kapanıp kilidin üstünde açılır; kilitliyken açılmak isteyen pencere de bekler
  const kilit = fs.readFileSync('src/screens/LockGate.tsx', 'utf8');
  assert.match(kilit, /<View collapsable=\{false\}[^>]*accessibilityElementsHidden=\{locked\}/);
  assert.match(kilit, /<UnderLock\.Provider value=\{locked\}>\{children\}/);
  assert.match(fs.readFileSync('src/components/KeyboardSpace.tsx', 'utf8'), /shown\.current = wanted && \(shown\.current \|\| !wait\)/);
});
