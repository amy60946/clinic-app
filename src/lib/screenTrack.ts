// Ekran sayımı (ortak/sozlesme/akislar.md 9.2, cv 2): saf kurallar, testi tests/screenTrack.test.mjs.
// Yalnız sabit ekran ve sekme adları yazılır; ad, not ya da kayıt içeriği yazılmaz.
export type ScreenProps = Record<string, string | number | boolean | null>;
type Send = (event: string, props?: ScreenProps) => void;

/** Üst düzey ekran (HomeScreen `nav` / `area`) → olay adı. Danışan sayfası ve bildirimler kendi yerinde yazılır. */
export const NAV_SCREENS = {
  clients: 'home',
  calendar: 'calendar',
  library: 'library',
  settings: 'settings',
  onboarding: 'onboarding',   // yasal onay ve karşılama anketi
} as const;

/** Uygulamanın yazdığı bütün ekran adları */
export const SCREENS = [...Object.values(NAV_SCREENS), 'client', 'membership', 'notifications'] as const;
export type ScreenName = (typeof SCREENS)[number];

type Shown = { name: ScreenName; props?: ScreenProps };
const same = (a: Shown | null, b: Shown) => !!a && a.name === b.name && a.props?.tab === b.props?.tab && a.props?.sample === b.props?.sample;

export function createScreenTracker(send: Send) {
  let page: Shown | null = null;
  let last: Shown | null = null;   // bu oturumda en son yazılan: aynı ekran üst üste yazılmaz
  const covers: Shown[] = [];
  const write = (s: Shown) => { if (same(last, s)) return; last = s; send(`screen.${s.name}`, s.props); };
  return {
    page(name: ScreenName, props?: ScreenProps) { page = { name, props }; write(page); },
    /** Sayfanın üstüne açılan pencere; dönen işlev kapatır. Kapanınca alttaki sayfa yeniden sayılmaz. */
    cover(name: ScreenName, props?: ScreenProps) {
      const s: Shown = { name, props };
      covers.push(s); write(s);
      return () => { const i = covers.indexOf(s); if (i >= 0) covers.splice(i, 1); last = covers[covers.length - 1] ?? page; };
    },
    /** Uygulama öne geldi (yeni oturum): açık duran ekran yeniden yazılır */
    resume() { last = null; const s = covers[covers.length - 1] ?? page; if (s) write(s); },
    reset() { page = null; last = null; covers.length = 0; },
  };
}

// Örnek ailede gezerken danışan işlerinin olayları `sample: true` taşır, panel bunları saymaz.
// Hesapla ilgili gerçek işler (davet, üyelik, ayarlar, menü) burada yok: örnek açıkken de gerçektir.
const CLIENT_WORK = /^(abc|behavior|client|export|plan|prep|rec|report|routine|session|suggestion|summary|tabs|target|topic|training)\./;
export const sampleProps = (event: string, props: ScreenProps | undefined, sample: boolean): ScreenProps | undefined =>
  sample && CLIENT_WORK.test(event) ? { ...props, sample: true } : props;
