import { colors } from '../../theme';

// Takip planı renk ayrımı (kullanıcı kararı 2 Kasım 2026, "C1"): aileye GİTMEYEN her şey bej zemin + "göz kapalı" simgesi
// (GAS, gönderilmemiş taslak, Planlandı program, yalnız sende olan hedef etiketi). Açık hedef satırının başlığı gri dolgu
// (yeni görünüm 7 Aralık 2026: arayüzde lacivert yok). Renkler açık / koyu görünüme uyar (theme.ts).
export const PRIVATE = { bg: colors.privateBg, line: colors.privateEdge, fg: colors.privateFg, text: colors.privateFg, card: colors.privateBg };
export const HEAD = colors.inset;
export const STATUS_TONE = {
  active: { bg: colors.inset, fg: colors.ink },
  achieved: { bg: colors.okBg, fg: colors.ok },
  paused: { bg: colors.inset, fg: colors.muted },
  planned: { bg: PRIVATE.bg, fg: PRIVATE.fg },
  done: { bg: colors.okBg, fg: colors.ok },
} as const;
