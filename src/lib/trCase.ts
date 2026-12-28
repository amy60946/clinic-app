// Türkçe büyük / küçük harf. toLocaleLowerCase('tr') Android'de her çağrıda sistemin dil hizmetine gider (çağrı başına ~3 ms);
// binlerce kez çağrılan yerlerde (öneri eşlemesi, rapor cümleleri) ekranı kilitliyordu. Sonuç aynıdır: tests/trCase.test.mjs.
export const lowerTr = (s: string) => s.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
export const upperTr = (s: string) => s.replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase();

// Sıralama: localeCompare de her karşılaştırmada sistemin sıralama hizmetine gider. Tarih, saat ve kimlik gibi metinlerde
// düz karşılaştırma aynı sırayı verir; Türkçe ad sıralaması localeCompare(…, 'tr') ile kalır.
export const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
