// app.json temeldir. Burada yalnız derleme anında değişenler eklenir:
// - CLINICAPP_BASE_URL: eski web düzeni (/app altında yayın; artık kullanılmıyor, CLAUDE.md "Web sitesi")
// - ANDROID_VERSION_CODE: Play her yüklemede daha büyük bir sayı ister (tools/ci/android-build.sh iş numarasını verir)
// - google-services.json: Firebase bildirim ayarı; dosya yoksa bildirimsiz derlenir
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const android = { ...(config.android ?? {}) };
  const code = Number(process.env.ANDROID_VERSION_CODE);
  if (Number.isInteger(code) && code > 0) android.versionCode = code;
  if (fs.existsSync(path.join(__dirname, 'google-services.json'))) android.googleServicesFile = './google-services.json';
  return {
    ...config,
    android,
    experiments: {
      ...(config.experiments ?? {}),
      ...(process.env.CLINICAPP_BASE_URL ? { baseUrl: process.env.CLINICAPP_BASE_URL } : {}),
    },
  };
};
