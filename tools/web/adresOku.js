// src/lib/adresler.ts'teki iki tabloyu okur (app.config.js ve adres.mjs; TypeScript derlemesi gerekmez).
const fs = require('fs');
const path = require('path');
module.exports = (file = path.join(__dirname, '../../src/lib/adresler.ts')) => {
  const s = fs.readFileSync(file, 'utf8');
  const al = (ad) => {
    const m = s.match(new RegExp(`export const ${ad} = \\{([^}]*)\\}`));
    const t = Object.fromEntries([...(m ? m[1] : '').matchAll(/^\s*(\w+): '([a-z0-9./-]+)',(?:\s*\/\/.*)?$/gm)].map((x) => [x[1], x[2]]));
    for (const k of ['site', 'mercek', 'uzman', 'ebeveyn', 'eposta']) if (!t[k]) throw new Error(`adresler.ts: ${ad}.${k} okunamadı`);
    return t;
  };
  return { ADRES: al('ADRES'), ESKI: al('ESKI') };
};
