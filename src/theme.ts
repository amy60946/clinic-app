import { Platform, DynamicColorIOS } from 'react-native';

/* Yeni görünüm (7 Aralık 2026): çok açık gri zemin + beyaz kart + dar gölge; arayüzde lacivert yok, vurgu siyah; renk yalnız veride.
 * Açık / koyu görünüm: her renk bir çift (açık, koyu). Değerler çalışma anında değişir, stil dosyaları yeniden kurulmaz:
 *   - web: CSS değişkeni (`var(--mm-…)`); seçim <html data-theme>, yoksa tarayıcının tercihi (src/lib/appearance.web.ts)
 *   - iOS: DynamicColorIOS; seçim Appearance.setColorScheme (src/lib/appearance.ts)
 * Bu yüzden `colors.*` bir METİN DEĞİLDİR: birleştirme (`colors.ink + '20'`), karşılaştırma ya da HTML / baskı metnine yazma yapılmaz.
 * Baskı ve aileye giden içerik hep açık görünümdedir; orada `PALETTE.x[0]` kullanılır. */

export const PALETTE = {
  // yüzeyler
  bg: ['#F7F7F8', '#0E0E10'],          // sayfa zemini (8 Aralık 2026, kullanıcı: "gri fonu biraz daha aç"; önce #F4F4F5)
  card: ['#FFFFFF', '#1B1B1E'],        // kart, pencere, alan
  inset: ['#EFEFF0', '#27272B'],       // kartın içindeki gri dolgu, seçili satır, iz
  soft: ['#F7F7F8', '#202024'],        // beyaz kartın içinde SEÇİLMEMİŞ seçenek dolgusu (inset'ten açık; seçili gibi görünmesin)
  line: ['#EBEBEC', '#2E2E33'],        // ince çizgi
  // yazı ve vurgu
  ink: ['#171717', '#F2F2F3'],         // ana düğme, seçili öğe, vurgulu yazı
  onInk: ['#FFFFFF', '#171717'],       // ink dolgunun üstündeki yazı ve simge
  text: ['#171717', '#F2F2F3'],
  muted: ['#5C5C5C', '#A6A6AC'],       // ikincil yazı (zeminle en az 4,5:1)
  faint: ['#C9C9CC', '#4C4C52'],       // pasif simge, kesikli çerçeve, yer tutucu çizgi
  // veri renkleri (yalnız veride: seans durumu, etiket, grafik)
  ok: ['#2F7D4A', '#6CC790'],
  okBg: ['#E6F4EA', '#15301F'],
  amber: ['#9A6B00', '#E5B64A'],
  amberBg: ['#FFF3D6', '#372B0E'],
  danger: ['#B3263E', '#F27E90'],
  dangerBg: ['#FDE7EA', '#3A1820'],
  gold: ['#E9B22B', '#E9B22B'],
  blue: ['#2C4A9A', '#93B1FF'],        // grafik: sıklık
  blueBg: ['#E8EEFB', '#1A2440'],
  orange: ['#C26A12', '#F0A45A'],      // grafik: ABC
  orangeBg: ['#FDEEDD', '#3A2612'],
  purple: ['#6B4FC0', '#B7A4F5'],      // grafik: süre
  purpleBg: ['#EEE9FB', '#2A2344'],
  // G1 mini sütun (rutin gösterimi, kullanıcı kararı 15 Aralık 2026): planlı günün gri zemini ve "bu hafta" kesikli çerçevesi
  g1Track: ['#E4E4E7', '#3A3A3E'],
  g1Dash: ['#8E8E94', '#7C7C83'],
  // HD1 hedef davranış gün şeridi (kullanıcı kararı 15 Aralık 2026): olay kutusu / süre sütunu, nötr gri (renk yalnız etikette)
  hdBar: ['#6E6E73', '#A1A1A6'],
  // "yalnız sen görürsün" (aileye gitmeyen): bej
  privateFg: ['#7A5A1E', '#D9BB7E'],
  privateBg: ['#FBF7EF', '#2A2519'],
  privateEdge: ['#EADFC9', '#4B4029'],
  // örnek aile: kolay ayırt edilsin diye mor ton
  sampleFg: ['#5B45C2', '#B9AAFF'],
  sampleBg: ['#EFEBFF', '#272145'],
  sampleEdge: ['#D8CFFF', '#453A7A'],
  // oyun parası İnci (sedef; sarı / altın simge yok)
  pearl: ['#ECE9F4', '#34323F'],
  pearlEdge: ['#C9C6DD', '#5A5870'],
  // sabitler
  white: ['#FFFFFF', '#FFFFFF'],       // renkli dolgunun (kırmızı, yeşil, perde) üstündeki yazı
  black: ['#000000', '#000000'],
  scrim: ['rgba(0,0,0,0.42)', 'rgba(0,0,0,0.62)'],   // pencere arkasındaki perde
  // cam (yüzen alt çubuk; kullanıcı kararı 8 Aralık 2026: G6 A "açık cam", iki uygulamada aynı malzeme)
  glass: ['rgba(255,255,255,0.72)', 'rgba(62,62,68,0.70)'],          // web: bulanıklığın üstündeki dolgu
  glassTint: ['rgba(255,255,255,0.38)', 'rgba(62,62,68,0.34)'],      // iOS: sistem bulanıklığının üstündeki ince ton
  glassEdge: ['rgba(0,0,0,0.05)', 'rgba(255,255,255,0.10)'],         // kenar
  glassShine: ['rgba(255,255,255,0.95)', 'rgba(255,255,255,0.14)'],  // üst kenardaki ışık çizgisi
  glassCapsule: ['rgba(118,118,128,0.16)', 'rgba(255,255,255,0.24)'], // seçili sekmenin arkasındaki kapsül
} as const;

export type ColorName = keyof typeof PALETTE;

const dyn = (name: ColorName): string => {
  const [light, dark] = PALETTE[name];
  if (Platform.OS === 'web') return `var(--mm-${name})`;
  if (Platform.OS === 'ios') return DynamicColorIOS({ light, dark }) as unknown as string;
  return light;
};

// Web: değişkenler sayfaya bir kez yazılır (renkler kullanılmadan önce hazır olsun diye burada)
if (Platform.OS === 'web' && typeof document !== 'undefined' && !document.getElementById('mm-theme')) {
  const vars = (i: 0 | 1) => (Object.keys(PALETTE) as ColorName[]).map((k) => `--mm-${k}:${PALETTE[k][i]}`).join(';');
  const el = document.createElement('style');
  el.id = 'mm-theme';
  el.textContent =
    `:root{color-scheme:light;${vars(0)}}` +
    `@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){color-scheme:dark;${vars(1)}}}` +
    `:root[data-theme="dark"]{color-scheme:dark;${vars(1)}}` +
    'html,body{background-color:var(--mm-bg)}';
  document.head.appendChild(el);
}

const c = Object.fromEntries((Object.keys(PALETTE) as ColorName[]).map((k) => [k, dyn(k)])) as Record<ColorName, string>;

export const colors = {
  ...c,
  // Eski adlar (ParentApp'in tasarım dilinden); yeni kodda yukarıdakileri kullan.
  navy: c.ink,
  navySoft: c.ink,
  today: c.inset,
  easy: { bg: c.okBg, fg: c.ok },
  medium: { bg: c.amberBg, fg: c.amber },
  hard: { bg: c.dangerBg, fg: c.danger },
};

/* Gölge: renk değişkeni taşımaz (web'de var() ile saydamlık hesaplanamaz). Koyu görünümde gölge görünmez; yüzeyler tonla ayrışır. */
export const shadow = {
  card: { boxShadow: '0 1px 2px rgba(0,0,0,0.06)' },
  float: { boxShadow: '0 8px 28px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.06)' },
  glass: { boxShadow: '0 12px 32px rgba(0,0,0,0.10), 0 2px 6px rgba(0,0,0,0.05)' },
  sheet: { boxShadow: '0 18px 48px rgba(0,0,0,0.16)' },
} as const;

export const radius = { sm: 10, md: 16, lg: 22, pill: 999 };

export const font = {
  title: { fontSize: 20, fontWeight: '700' as const, color: colors.text },
  heading: { fontSize: 15, fontWeight: '600' as const, color: colors.text },
  body: { fontSize: 14, color: colors.text },
  small: { fontSize: 12, color: colors.muted },
  tiny: { fontSize: 11, color: colors.muted },
};

export type Difficulty = 'easy' | 'medium' | 'hard';

// Görev ödülü üst sınırı; sunucudaki kısıtla aynı (ortak/sozlesme/ekonomi.md 2.1).
export const MAX_TASK_COINS = 50;

export const difficultyMeta: Record<Difficulty, { label: string; coins: number }> = {
  easy: { label: 'Kolay', coins: 5 },
  medium: { label: 'Orta', coins: 10 },
  hard: { label: 'Zor', coins: 20 },
};
