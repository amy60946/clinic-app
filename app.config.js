// app.json temeldir. Burada yalnız derleme anında değişenler eklenir:
// - CLINICAPP_BASE_URL: eski web düzeni (/app altında yayın; artık kullanılmıyor, CLAUDE.md "Web sitesi")
// - ANDROID_VERSION_CODE: Play her yüklemede daha büyük bir sayı ister (tools/android/build.sh iş numarasını verir)
// - google-services.json: Firebase bildirim ayarı; dosya yoksa bildirimsiz derlenir
const fs = require('fs');
const path = require('path');

const { ADRES } = require('./tools/web/adresOku.js')();

module.exports = ({ config }) => {
  // app.json'daki adres eski bağlantılar için hep kalır; adresler.ts'teki uzman adresi farklıysa yanına eklenir
  const applinks = `applinks:${ADRES.uzman}`;
  const domains = config.ios?.associatedDomains ?? [];
  const ios = { ...config.ios, associatedDomains: domains.includes(applinks) ? domains : [...domains, applinks] };
  const android = { ...(config.android ?? {}) };
  android.intentFilters = (android.intentFilters ?? []).map((f) => {
    const web = (f.data ?? []).find((d) => d.scheme === 'https');
    return !web || f.data.some((d) => d.host === ADRES.uzman) ? f : { ...f, data: [...f.data, { ...web, host: ADRES.uzman }] };
  });
  const code = Number(process.env.ANDROID_VERSION_CODE);
  if (Number.isInteger(code) && code > 0) android.versionCode = code;
  if (fs.existsSync(path.join(__dirname, 'google-services.json'))) android.googleServicesFile = './google-services.json';
  return {
    ...config,
    ios,
    android,
    experiments: {
      ...(config.experiments ?? {}),
      ...(process.env.CLINICAPP_BASE_URL ? { baseUrl: process.env.CLINICAPP_BASE_URL } : {}),
    },
  };
};
