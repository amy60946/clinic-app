// Ücretli planın görünen adı tek yerden (saf modül: billing.ts ve cancelFlow.ts kullanır, node testleri de) (30112026, Moyo Mercek: 9; kullanıcı onayı 1 Aralık 2026: "Pro uygun"). Bireysel ücretli
// paket (mağazada `.solo.`) de bu adla görünür; Klinik paketi "Klinik" kalır.
// Ad değişirse yalnız bu nesne: ekler Türkçe ünlü uyumuyla elle (Premium için: 'Premium', "Premium'u", "Premium'la", "Premium'a").
// Mağaza ürün kimlikleri değişmez; App Store görünen adı, ekonomi.md 9 ve yasal metin Koordinatör'de.
export const PRO = { name: 'Pro', acc: "Pro'yu", ins: "Pro'yla", dat: "Pro'ya" } as const;
// Mağazadaki görünen ad (Koordinatör iletisi 14 Aralık 2026, kullanıcının onayladığı öneri): üyelik ekranının paket kutularında
// "Moyo Mercek Pro" / "Moyo Mercek Klinik" (App Store'daki adlarla aynı); düğmelerde ve öteki metinlerde kısa ad.
export const BRAND = 'Leikki Mercek';
