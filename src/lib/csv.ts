// Tablo dışa aktarma (CSV). Türkçe Excel noktalı virgül ayırıcı ve UTF-8 BOM bekler. Testi tests/csv.test.mjs.
import { EXPORT_FOOTER } from './metrics.ts';

type Cell = string | number | null | undefined;

const cell = (v: Cell) => {
  const s = v === null || v === undefined ? '' : String(v);
  // Excel formül olarak çalıştırmasın diye =, +, -, @ ile başlayan metin tırnakla korunur (CSV enjeksiyonu)
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

// Verinin altında bir boş satır, sonra dışa aktarılan her belgedeki tek satır (kullanıcı kararı 14 Kasım 2026)
export function toCsv(rows: Cell[][]): string {
  return '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n\r\n' + cell(EXPORT_FOOTER) + '\r\n';
}
