// Yayın adresleri, TEK YER (ad geçişi, Oguz 28 Aralık 2026). Adres değişirse yalnız `ADRES` değişir:
// uygulama (e-posta bağlantısı, destek adresi), app.config.js (Universal Link / App Link) ve iki tanıtım sitesinin derlemesi
// (tools/web/adres.mjs) buradan okur. Kaynak sayfalarda adresler eski hâliyle durur, derlemede çevrilir.
// Biçimi bozma: adres.mjs ve app.config.js satırları düz metin olarak okur (anahtar: 'değer').
// `ESKI` hiç değişmez: gönderilmiş e-postalardaki bağlantılar uygulamayı açmaya devam eder.
export const ADRES = {
  site: 'leikki.com.tr',
  mercek: 'leikki.com.tr/uzman', // Leikki Uzman tanıtımı ana sitenin altında (alan adı + yol)
  uzman: 'uzman.leikki.com.tr',
  ebeveyn: 'ebeveyn.leikki.com.tr',
  eposta: 'leikki.com.tr',
};
export const ESKI = {
  site: 'moyoapp.com.tr',
  mercek: 'mercek.moyoapp.com.tr',
  uzman: 'uzman.moyoapp.com.tr',
  ebeveyn: 'ebeveyn.moyoapp.com.tr',
  eposta: 'moyoapp.com.tr',
};
