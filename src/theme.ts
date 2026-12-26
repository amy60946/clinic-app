import { Platform, PlatformColor, DynamicColorIOS } from 'react-native';

/* Yeni görünüm (7 Aralık 2026): çok açık gri zemin + beyaz kart + dar gölge; arayüzde lacivert yok, vurgu siyah; renk yalnız veride.
 * Açık / koyu görünüm: her renk bir çift (açık, koyu). Değerler çalışma anında değişir, stil dosyaları yeniden kurulmaz:
 *   - web: CSS değişkeni (`var(--mm-…)`); seçim <html data-theme>, yoksa tarayıcının tercihi (src/lib/appearance.web.ts)
 *   - iOS: DynamicColorIOS; seçim Appearance.setColorScheme (src/lib/appearance.ts)
 *   - Android: derlemede bu tablodan yazılan renk kaynağı (plugins/android-renkler.js); yeni renk yeni derlemeyle görünür
 * Bu yüzden `colors.*` bir METİN DEĞİLDİR: birleştirme (`colors.ink + '20'`), karşılaştırma ya da HTML / baskı metnine yazma yapılmaz.
 * Baskı ve aileye giden içerik hep açık görünümdedir; orada `PALETTE.x[0]` kullanılır. */

export const PALETTE = {
  // yüzeyler
  bg: ['#EFEFF2', '#0E0E10'],
  pageTop: ['#F8F8F9', '#0E0E10'],
  fadeBg: ['#EAEAEE', '#0E0E10'],
  fadeClear: ['rgba(234,234,238,0)', 'rgba(14,14,16,0)'], // fadeBg'nin saydamı (Android'de alt solmanın başı)
  card: ['#FFFFFF', '#1B1B1E'],        // kart, pencere, alan
  inset: ['#EFEFF0', '#27272B'],       // kartın içindeki gri dolgu, seçili satır, iz
  segTrack: ['#E4E4E7', '#27272B'],    // seçici izi (N3 zemini #EFEFF2 inset'le aynı tona geldiği için bir ton koyu; koyuda inset)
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
  // Raporda rutin çizgileri (ortak rapor.md §16.1, 23 Aralık 2026): yalnız bölüm 2, ad ve kalınlıkla birlikte; iyi / kötü anlamı yok
  routine1: ['#4A3AB0', '#7C64E8'],
  routine2: ['#1490C8', '#2FA8C4'],
  routine3: ['#B83280', '#D9508F'],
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
  glassHi: ['rgba(255,255,255,1)', 'rgba(255,255,255,0.10)'],
  glassLow: ['rgba(255,255,255,0.7)', 'rgba(255,255,255,0.06)'],
  controlLow: ['rgba(255,255,255,0.6)', 'rgba(255,255,255,0.06)'],
  glassGlow: ['rgba(255,255,255,0.5)', 'rgba(255,255,255,0.025)'],
  cardMid: ['rgba(30,40,70,0.025)', 'rgba(0,0,0,0.01)'],
  cardEnd: ['rgba(30,40,70,0.065)', 'rgba(0,0,0,0.03)'],
  controlStart: ['rgba(255,255,255,0.75)', 'rgba(255,255,255,0.04)'],
  controlMid: ['rgba(255,255,255,0.35)', 'rgba(255,255,255,0.015)'],
  controlEnd: ['rgba(30,40,70,0.03)', 'rgba(0,0,0,0.03)'],
  inkHi: ['rgba(255,255,255,0.4)', 'rgba(255,255,255,0.09)'],
  inkLow: ['rgba(255,255,255,0.18)', 'rgba(255,255,255,0.06)'],
  inkGlow: ['rgba(255,255,255,0.12)', 'rgba(255,255,255,0.02)'],
  inkStart: ['#46464c', '#F2F2F3'],
  inkEnd: ['#141416', '#ECECEF'],
  glassShine: ['rgba(255,255,255,0.95)', 'rgba(255,255,255,0.10)'],
  tabLow: ['rgba(255,255,255,0.5)', 'rgba(255,255,255,0.06)'],
  tabGlow: ['rgba(255,255,255,0.4)', 'rgba(255,255,255,0.025)'],
  tabStart: ['rgba(255,255,255,0.92)', 'rgba(255,255,255,0.04)'],
  tabMid: ['rgba(246,247,250,0.80)', 'rgba(255,255,255,0.01)'],
  tabEnd: ['rgba(230,232,237,0.74)', 'rgba(0,0,0,0.04)'],
  glassCapsule: ['rgba(118,118,128,0.16)', 'rgba(255,255,255,0.24)'], // seçili sekmenin arkasındaki kapsül
} as const;

export type ColorName = keyof typeof PALETTE;

// iOS degrade ve gölge renklerini telefonun görünümüne göre çizer, uygulamada seçilene bakmaz (RN bunları `.CGColor` ile
// alır): telefon açık, Mercek "Koyu" iken sayfa zemini açık kalıyordu. Görünüm seçiliyken bu renkler doğrudan o görünümün
// değeriyle verilir (lib/appearance.ts bildirir ve ekranı yeniden kurar).
const PAIRS = new Map<string, readonly [string, string]>();
let forced: 0 | 1 | null = null;
export function forceLayerScheme(mode: 'system' | 'light' | 'dark') { forced = mode === 'system' ? null : mode === 'dark' ? 1 : 0; }
function layerColor<T extends object>(rest: T, color: string): T & { color: string } {
  const pair = PAIRS.get(color);
  if (!pair) return { ...rest, color };
  return { ...rest, get color() { return forced === null ? color : pair[forced]; } };
}

const dyn = (name: ColorName): string => {
  const [light, dark] = PALETTE[name];
  if (Platform.OS === 'web') return `var(--mm-${name})`;
  if (Platform.OS === 'ios') {
    const color = DynamicColorIOS({ light, dark }) as unknown as string;
    PAIRS.set(color, PALETTE[name]);
    return color;
  }
  if (Platform.OS === 'android') return PlatformColor(`@color/mm_${name}`) as unknown as string;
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

// Web'de CSS değişkenleri, iOS ve Android'de processColor'a ulaşan dinamik renk nesneleri.
export function gradient(stops: [string, number][], linear = false) {
  if (Platform.OS === 'web') {
    const start = linear ? 'linear-gradient(180deg' : 'radial-gradient(120% 140% at 30% 20%';
    return { backgroundImage: `${start}, ${stops.map(([color, pct]) => `${color} ${pct}%`).join(', ')})` };
  }
  const colorStops = stops.map(([color, pct]) => layerColor({ positions: [`${pct}%`] }, color));
  return { experimental_backgroundImage: [linear
    ? { type: 'linear-gradient' as const, direction: '180deg', colorStops }
    : { type: 'radial-gradient' as const, shape: 'ellipse' as const, size: { x: '120%', y: '140%' },
        position: { left: '30%', top: '20%' }, colorStops }] };
}

export const pageBg = {
  backgroundColor: c.bg,
  ...gradient([[c.pageTop, 0], [c.pageTop, 35], [c.bg, 65], [c.fadeBg, 100]], true),
};

const layer = (offsetX: number, offsetY: number, blurRadius: number, color: string, inset = false, spreadDistance = 0) =>
  layerColor({ offsetX, offsetY, blurRadius, inset, spreadDistance }, color);

function shadows(...layers: ReturnType<typeof layer>[]) {
  if (Platform.OS !== 'web') return { boxShadow: layers };
  return { boxShadow: layers.map(({ offsetX, offsetY, blurRadius, spreadDistance, color, inset }) =>
    `${inset ? 'inset ' : ''}${offsetX}px ${offsetY}px ${blurRadius}px ${spreadDistance}px ${color}`).join(', ') };
}

const diag = (a: string, b: string) => [layer(1.5, 1.5, 0, a, true), layer(-1, -1, 0, b, true)];
const cardEdge = shadows(...diag(c.glassHi, c.glassLow),
  layer(0, 0, 0, 'rgba(0,0,0,0.035)', false, 1), layer(0, 1, 2, 'rgba(0,0,0,0.06)'));

export const glass = {
  cardEdge,
  card: { ...cardEdge, ...gradient([['rgba(30,40,70,0)', 0], [c.cardMid, 55], [c.cardEnd, 100]]) },
  // Düğmeler tek renk (Oguz, 21 Aralık 2026: "tuşları güncelleme başlamadan önceki gibi tek renk yap, efekt izlenimi olmasın"):
  // cam / degrade / iç ışık yok; eski görünümleri (gölgesiz ya da shadow.card) aynen.
  control: {},
  ink: {},
  tab: {
    ...shadows(...diag(c.glassShine, c.tabLow), layer(0, 0, 12, c.tabGlow, true)),
    ...gradient([[c.tabStart, 0], [c.tabMid, 55], [c.tabEnd, 100]]),
  },
  // Yüzen düğmeler (başlıktaki yuvarlak düğmeler, "+", "Bugün", yüzen hap): tek renk + eski yüzen gölge
  controlFloat: { boxShadow: '0 8px 28px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.06)' },
  inkFloat: { boxShadow: '0 8px 28px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.06)' },
};

export const shadow = {
  card: { boxShadow: '0 1px 2px rgba(0,0,0,0.06)' },
  float: { boxShadow: '0 8px 28px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.06)' },
  glass: { boxShadow: '0 10px 30px rgba(0,0,0,0.10), 0 1px 3px rgba(0,0,0,0.05)' },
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
