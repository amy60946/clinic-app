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
