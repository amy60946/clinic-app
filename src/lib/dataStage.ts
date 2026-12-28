// Veri süresi etiketi (kullanıcı isteği 13 Aralık 2026: "başlıkta son 12 hafta yazıyor ama 12 haftalık veri yok; kartlara
// Davranış'taki gibi İlk izlenim gibi etiket, veri uzadıkça güncellensin, süre yazsın ki uzman tek bakışta anlasın").
// Kaç hafta kayıt varsa o yazılır; eşikler rapor kurallarıyla aynı: tek-denekli tasarımda bir evre için en az 3, çekincesiz
// yorum için 5 ölçüm (WWC, Kratochwill ve ark. 2010). Rutinde karşılaştırma 5 hafta, hedef davranışta 6 hafta ister.
// Ekranda iki kısa aşama da "İlk kayıtlar · n hafta" yazar (Oguz, 28 Aralık 2026: rapor dili; docs/arastirma/rapor-literatur-2026-12.md §7).
// label yalnız kod içi anahtardır.
const SHOWN = 'İlk kayıtlar';
export type Stage = { label: 'Kayıt yok' | 'İlk izlenim' | 'Erken sinyal' | 'Eğilim'; weeks: number; text: string; early: boolean };

// started: konu izlenmeye başladı ama henüz tam hafta yok (kayıtlar bu haftadan) → "İlk kayıtlar · bu hafta"
export function dataStage(weeks: number, full: number, started = false): Stage {
  const w = Math.max(0, Math.round(weeks));
  if (w === 0 && started) return { label: 'İlk izlenim', weeks: 0, text: `${SHOWN} · bu hafta`, early: true };
  const label: Stage['label'] = w === 0 ? 'Kayıt yok' : w < 2 ? 'İlk izlenim' : w < full ? 'Erken sinyal' : 'Eğilim';
  return { label, weeks: w, text: w === 0 ? label : `${w < full ? SHOWN : label} · ${w} hafta`, early: w > 0 && w < full };
}

// İki gün arası hafta sayısı (ikisi dahil, yukarı yuvarlanır), en çok `cap`
export function spanWeeks(from: string, to: string, cap: number): number {
  if (!from || from > to) return 0;
  const days = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1;
  return Math.max(0, Math.min(cap, Math.ceil(days / 7)));
}
