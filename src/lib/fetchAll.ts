// Bütün satırları sayfa sayfa okur (Moyo Ebeveyn src/lib/fetchAll.ts ile aynı dosya, eşit tutulur; 17 Aralık 2026).
// Supabase'in REST katmanı tek istekte en çok "Max rows" kadar satır döndürür (proje varsayılanı 1000) ve fazlasını
// hata vermeden keser. Moyo Mercek'te: uzun süredir adım işaretleyen çocuğun 30 haftalık tamamlama ve iz kaydı 1000'i
// aşınca raporun bir kısmı sessizce eksik kalıyordu ("Oyundaki iletilerin moyoya eksiksiz gelmesini sağla", Moyo'dan uzmana
// akış). Çağıran, satırları tekil bir sırayla istemelidir (aynı satır iki sayfaya düşmesin, hiçbiri atlanmasın).

export const PAGE_SIZE = 1000;
const MAX_PAGES = 50; // güvenlik sınırı: 50.000 satır

type Page<T, E> = { data: T[] | null; error: E | null };

export async function fetchAll<T, E = unknown>(page: (from: number, to: number) => PromiseLike<Page<T, E>>, size = PAGE_SIZE): Promise<Page<T, E>> {
  const rows: T[] = [];
  for (let i = 0; i < MAX_PAGES; i++) {
    const from = i * size;
    const { data, error } = await page(from, from + size - 1);
    if (error) return { data: null, error };
    const got = data ?? [];
    rows.push(...got);
    if (got.length < size) break;
  }
  return { data: rows, error: null };
}
