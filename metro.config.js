// Web paketinde işlev ve sınıf adları kısaltılmaz: hata kaydı (src/lib/errorLog.ts) yeri bu adlarla söyler; adlar her yayında
// değişirse aynı hata yeni sanılır (ortak akislar.md 9.1 kural 5). iOS ve Android paketi zaten küçültülmüyor.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.transformer.minifierConfig = { ...config.transformer.minifierConfig, keep_fnames: true, keep_classnames: true };
module.exports = config;
