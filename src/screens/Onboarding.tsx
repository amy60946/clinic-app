import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  View, Text, Pressable, ScrollView, Modal, StyleSheet, Platform, Animated, AccessibilityInfo, useWindowDimensions,
  NativeSyntheticEvent, NativeScrollEvent, StyleProp, TextStyle, ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, shadow } from '../theme';
import { track } from '../lib/track';
import { useLayout } from '../lib/layout';
import { FamilySeesPage } from './HelpSheet';

// "Nasıl kullanılır?" turu (kullanıcı isteği 24 Kasım 2026: soru-yanıt sayfası yerine, Moyo'nun (ParentApp) tanıtımı biçiminde
// kullanarak gösteren görsel tur: adım adım, az ve net yazı, "n / N"). Her adım uygulamanın bugünkü ekranının sade kopyasıdır;
// ekran karartılır, dokunulacak tek yer altın çerçeveyle aydınlık kalır; kartta birkaç kelimelik başlık + tek kısa cümle,
// "n / N", Geri / İleri, Atla. Dokunmatik ekranda yana kaydırılır; web'de ok tuşları da çalışır.
// Altı özellik, sırayla: davet · ana ekrandaki pano · Ev Rutinleri (rutin önerme) · Davranışlar ve Olaylar (hedef davranış) ·
// seans / takvim · rapor ("Aileye gönder"); yedinci adım kapanış: "Örnek aileyle dene" (yaptırarak öğreten tur, SampleTour.tsx),
// "Bitir" ve "Aile neyi görür?". Takip Planı ve ebeveyn eğitimi (uzaktan ayar bayrakları) açık olsa da tur aynıdır.
// 26 Ekim ve 3 Kasım 2026'nın 4 ekranlık "Kısa tanıtım"ı bu turla birleşti (ayrı giriş yok).
// Ekranlar değişince buradaki kopyalar da güncellenir (ClientBoard, ClientScreen menüsü, HomeRoutines, BehaviorsTab,
// CalendarScreen + SessionSheet, ReportTab).

const KEY = (userId: string) => `clinic.onboarding.v1.${userId}`;
export const onboardingSeen = async (userId: string) => {
  try { return (await AsyncStorage.getItem(KEY(userId))) === '1'; } catch { return true; }
};
export const markOnboardingSeen = (userId: string) => AsyncStorage.setItem(KEY(userId), '1').catch(() => {});

type StepId = 'invite' | 'board' | 'routine' | 'behavior' | 'session' | 'report' | 'done';
// need: dar düzende hedefin alt kenarının sayfanın üstünden uzaklığı (yaklaşık). Ekran kısaysa sayfa o kadar yukarı alınır,
// hedef kartın altında kalmaz.
type Step = { id: StepId; title: string; line: string; need: number };
const STEPS: Step[] = [
  { id: 'invite', title: 'Aileyi davet et', line: 'Danışanlar\'da sağ üstteki yuvarlak düğmeye dokun, ebeveynin adını ve e-postasını yaz.', need: 200 },
  { id: 'board', title: 'Kimde ne var?', line: 'Yeni kayıt giren aileler üstte, 7 gündür sessiz kalanlar altta durur.', need: 480 },
  { id: 'routine', title: 'Rutin öner', line: 'Ev Rutinleri\'nde "Aileye öner"e dokun, hazır bir rutin seç.', need: 230 },
  { id: 'behavior', title: 'Hedef davranış ekle', line: 'Davranışı ve stratejileri yaz, ebeveyn olayları Moyo\'dan bildirsin.', need: 330 },
  { id: 'session', title: 'Seans planla', line: 'Takvim\'de "+ Seans"a dokun, saati ve istersen ücreti yaz.', need: 300 },
  { id: 'report', title: 'Raporu aileye gönder', line: 'Önce raporu aç ve gözden geçir, sonra "Aileye gönder"e dokun.', need: 520 },
  { id: 'done', title: 'Hazırsın', line: 'Örnek aile Deniz\'le hepsini kendin dene.', need: 310 },
];
const N = STEPS.length;

// Karartma: renkler artık açık / koyu görünüme göre değişen değerler (hex değil, karıştırılamaz). Bu yüzden karartılan her kutu
// kendi zemininin üstüne perde (scrim) çizer, yazı ve simge soluklaşır; aydınlık kalan hedef perdesiz çizilir, iç içe kutularda
// perde katlanmaz (iç kutu dışındakinin perdesini kendi zeminiyle örter).
const DIM_TEXT = 0.45;

// plan / training: yalnız "Aile neyi görür?" sayfasının içeriği için (tur adımları bayraklara bakmaz)
export default function HelpTour({ visible, plan = true, training = true, onClose, onSample }: {
  visible: boolean; plan?: boolean; training?: boolean; onClose: () => void; onSample: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const { desktop } = useLayout();
  const [index, setIndex] = useState(0);
  const [sees, setSees] = useState(false);
  const [box, setBox] = useState({ w: 0, h: 0 });        // adım sayfasının alanı
  const scroller = useRef<ScrollView>(null);
  // Hareket azaltma ayarı okunmadan pencere açılmaz: geçiş türü pencere açıkken değişirse web'de açılış tamamlanmış sayılmıyor
  // (Esc ile kapanmıyordu). Tür, pencere açılırken bir kez seçilir.
  const reduce = useReduceMotion();
  const [shown, setShown] = useState<'fade' | 'none' | null>(null);
  useEffect(() => {
    if (!visible) setShown(null);
    else if (reduce !== null) setShown((s) => s ?? (reduce ? 'none' : 'fade'));
  }, [visible, reduce]);
  const anim = useRef<'fade' | 'none'>('fade');
  if (shown) anim.current = shown;
  const pulse = usePulse(visible && reduce === false);
  const pw = box.w || width;
  const last = index === N - 1;
  const twoPane = width >= 1000;                        // geniş ekran: kart solda, ekran kopyası sağda (üst üste gelmez)

  useEffect(() => { if (visible) { setIndex(0); setSees(false); } }, [visible]);
  // alan değişince (döndürme, pencere boyu) açık adım yerinde kalsın
  useEffect(() => { scroller.current?.scrollTo({ x: index * pw, animated: false }); }, [pw]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (i: number) => {
    if (i < 0 || i >= N) return;
    scroller.current?.scrollTo({ x: i * pw, animated: reduce === false });
    setIndex(i);
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, pw));
    if (i !== index && i >= 0 && i < N) setIndex(i);
  };
  // kapanış: hangi adımda ve nasıl (atla / bitir / örnek aile)
  const finish = (end: 'skip' | 'done' | 'sample') => {
    track('help.tour', { step: index + 1, end });
    if (end === 'sample') onSample(); else onClose();
  };
  const back = () => (sees ? setSees(false) : finish(last ? 'done' : 'skip'));

  // Web: ok tuşlarıyla ileri / geri
  const nav = useRef({ index, go, sees });
  nav.current = { index, go, sees };
  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (nav.current.sees) return;
      if (e.key === 'ArrowRight') nav.current.go(nav.current.index + 1);
      if (e.key === 'ArrowLeft') nav.current.go(nav.current.index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible]);

  const step = STEPS[index];
  const card = (
    <View style={[styles.card, twoPane && { maxWidth: 380 }]}>
      <View style={styles.cardTop}>
        <Text style={styles.count} accessibilityLabel={`Adım ${index + 1} / ${N}`}>{index + 1} / {N}</Text>
        {last ? (
          <Pressable onPress={() => { track('help.sees'); setSees(true); }} hitSlop={8} style={styles.skip} accessibilityRole="button">
            <Text style={styles.seesText}>Aile neyi görür?</Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => finish('skip')} hitSlop={8} style={styles.skip} accessibilityRole="button" accessibilityLabel="Turu atla">
            <Text style={styles.skipText}>Atla</Text>
          </Pressable>
        )}
      </View>
      <View accessibilityLiveRegion="polite" style={{ gap: 6 }}>
        <Text style={styles.title} accessibilityRole="header">{step.title}</Text>
        <Text style={styles.line}>{step.line}</Text>
      </View>
      <View style={styles.actions}>
        {!last && (
          <View style={styles.dots}>
            {STEPS.map((s, i) => (
              <Pressable key={s.id} onPress={() => go(i)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${i + 1}. adım: ${s.title}`}
                accessibilityState={{ selected: i === index }}>
                <View style={[styles.dot, i === index && styles.dotOn]} />
              </Pressable>
            ))}
          </View>
        )}
        <View style={styles.buttons}>
          {index > 0 && (
            <Pressable onPress={() => go(index - 1)} style={styles.ghost} accessibilityRole="button">
              <Text style={styles.ghostText}>Geri</Text>
            </Pressable>
          )}
          {last ? (
            <>
              <Pressable onPress={() => finish('done')} style={styles.ghost} accessibilityRole="button">
                <Text style={styles.ghostText}>Bitir</Text>
              </Pressable>
              <Pressable onPress={() => finish('sample')} style={styles.next} accessibilityRole="button">
                <Text style={styles.nextText}>Örnek aileyle dene</Text>
              </Pressable>
            </>
          ) : (
            <Pressable onPress={() => go(index + 1)} style={styles.next} accessibilityRole="button">
              <Text style={styles.nextText}>İleri</Text>
              <Ionicons name="arrow-forward" size={16} color={colors.onInk} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );

  // Ekran kopyaları süsleme sayılır: ekran okuyucu yalnız kartı okur
  const pager = (
    <View style={{ flex: 1, minWidth: 0 }} onLayout={(e) => setBox({ w: Math.round(e.nativeEvent.layout.width), h: Math.round(e.nativeEvent.layout.height) })}
      aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <ScrollView ref={scroller} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={32} style={{ flex: 1 }}>
        {STEPS.map((s) => (
          <View key={s.id} style={{ width: pw, overflow: 'hidden' }}>
            <View style={[styles.page, { marginTop: -Math.max(0, s.need + 28 - (box.h || height)) }, home(s.id) && (desktop ? styles.pageHomeWide : styles.pageHome)]}>
              <Scene id={s.id} sidebar={desktop} />
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );

  return (
    <Modal visible={shown !== null} animationType={anim.current} onRequestClose={back} statusBarTranslucent>
      <Pulse.Provider value={pulse}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} />
          {twoPane ? (
            <View style={{ flex: 1, flexDirection: 'row' }}>
              <View style={styles.rail}>{card}</View>
              {pager}
            </View>
          ) : (
            <>
              {pager}
              <View style={styles.cardWrap}>{card}</View>
            </>
          )}
        </SafeAreaView>
        {sees && <FamilySeesPage plan={plan} training={training} onBack={() => setSees(false)} />}
      </Pulse.Provider>
    </Modal>
  );
}

// Danışanlar sayfasının kopyaları (tek sütun, ortada); ötekiler danışan / takvim ekranı
const home = (id: StepId) => id === 'invite' || id === 'board' || id === 'done';

// null: henüz okunmadı
function useReduceMotion() {
  const [reduce, setReduce] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    const asked = AccessibilityInfo.isReduceMotionEnabled?.();
    if (!asked) setReduce(false);
    else asked.then((v) => { if (live) setReduce(!!v); }).catch(() => { if (live) setReduce(false); });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => setReduce(!!v));
    return () => { live = false; sub?.remove?.(); };
  }, []);
  return reduce;
}

// Hedefin çevresindeki hale yavaşça nabız atar; hareket azaltma açıksa sabit
function usePulse(on: boolean) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!on) { v.setValue(1); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 0.25, duration: 900, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(v, { toValue: 1, duration: 900, useNativeDriver: Platform.OS !== 'web' }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [on, v]);
  return v;
}

/* ---------- Yapı taşları: aydınlık (Lit) değilse her renk karartılır ---------- */

const Lit = createContext(false);
const Pulse = createContext<Animated.Value | null>(null);
type Icon = keyof typeof Ionicons.glyphMap;
type Ink = typeof colors.ink;

function T({ children, s = 14, w = '500', c = colors.text, n, style }: {
  children: React.ReactNode; s?: number; w?: '400' | '500' | '600' | '700' | '800'; c?: Ink; n?: number; style?: StyleProp<TextStyle>;
}) {
  const lit = useContext(Lit);
  return <Text numberOfLines={n} style={[{ fontSize: s, fontWeight: w, color: c }, !lit && { opacity: DIM_TEXT }, style]}>{children}</Text>;
}
function Ico({ name, size = 18, c = colors.ink }: { name: Icon; size?: number; c?: Ink }) {
  const lit = useContext(Lit);
  return <Ionicons name={name} size={size} color={c} style={lit ? undefined : { opacity: DIM_TEXT }} />;
}
// bg verilmezse beyaz kart; null: zeminsiz (perde de yok)
function Box({ bg = colors.card, line, style, children }: { bg?: Ink | null; line?: Ink; style?: StyleProp<ViewStyle>; children?: React.ReactNode }) {
  const lit = useContext(Lit);
  const f = StyleSheet.flatten(style) ?? {};
  const radii = {
    borderRadius: f.borderRadius, borderTopLeftRadius: f.borderTopLeftRadius, borderTopRightRadius: f.borderTopRightRadius,
    borderBottomLeftRadius: f.borderBottomLeftRadius, borderBottomRightRadius: f.borderBottomRightRadius,
  };
  return (
    <View style={[bg ? { backgroundColor: bg } : null, !!line && { borderWidth: 1, borderColor: line }, style]}>
      {!lit && !!bg && <View pointerEvents="none" style={[StyleSheet.absoluteFill, radii, { backgroundColor: colors.scrim }]} />}
      {children}
    </View>
  );
}
const Round = ({ icon, bg }: { icon: Icon; bg?: Ink }) => <Box bg={bg} style={styles.round}><Ico name={icon} /></Box>;
// telefon düzeninde sol üstteki menü düğmesi (çekmeceyi açar; eski geri okunun yerinde)
const MenuButton = () => <Box style={[styles.round, styles.menuBtn]}><Ico name="menu" size={22} /></Box>;
const Glow = ({ children }: { children: React.ReactNode }) => <Lit.Provider value>{children}</Lit.Provider>;

// Hedef: aydınlık kalır; arkasında altın çerçeve ve nabız atan hale. r = içindeki öğenin köşe yarıçapı
function Spot({ r = 14, style, children }: { r?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const pulse = useContext(Pulse);
  return (
    <View style={style}>
      <Animated.View pointerEvents="none" style={[styles.halo, { borderRadius: r + 11, opacity: pulse ?? 1 }]}>
        <View style={[StyleSheet.absoluteFill, { borderRadius: r + 11, backgroundColor: colors.gold, opacity: 0.38 }]} />
      </Animated.View>
      <View pointerEvents="none" style={[styles.ring, { borderRadius: r + 4 }]} />
      <Glow>{children}</Glow>
    </View>
  );
}

const Cta = ({ label, icon }: { label: string; icon?: Icon }) => (
  <Box bg={colors.ink} style={styles.cta}>
    {!!icon && <Ico name={icon} c={colors.onInk} />}
    <T s={15} w="700" c={colors.onInk}>{label}</T>
  </Box>
);
const Field = ({ children }: { children: string }) => <T s={13} w="600" style={{ marginTop: 4 }}>{children}</T>;
const Input = ({ value, ghost, style }: { value: string; ghost?: boolean; style?: StyleProp<ViewStyle> }) => (
  <Box bg={colors.inset} style={[styles.input, style]}><T s={15} c={ghost ? colors.muted : colors.text} n={1}>{value}</T></Box>
);
const Sec = ({ children }: { children: string }) => <T s={11} w="700" c={colors.muted} style={styles.sec}>{children}</T>;
const Label = ({ children }: { children: string }) => <T s={13} w="600" c={colors.muted} style={{ marginTop: 6 }}>{children}</T>;

function Scene({ id, sidebar }: { id: StepId; sidebar: boolean }) {
  const body = (() => {
    if (id === 'invite') return <InviteScene sidebar={sidebar} />;
    if (id === 'board') return <BoardScene sidebar={sidebar} />;
    if (id === 'session') return <SessionScene sidebar={sidebar} />;
    if (id === 'done') return <DoneScene sidebar={sidebar} />;
    const active = id === 'routine' ? 'Ev Rutinleri' : id === 'behavior' ? 'Davranışlar ve Olaylar' : 'Rapor';
    return (
      <ClientFrame active={active} sidebar={sidebar}>
        {id === 'routine' ? <RoutineScene /> : id === 'behavior' ? <BehaviorScene /> : <ReportScene narrow={!sidebar} />}
      </ClientFrame>
    );
  })();
  if (!sidebar) return body;
  // geniş düzen: solda uygulamanın dar yan paneli (yazı işareti, Danışanlar · Takvim · Hesap)
  return (
    <View style={{ flexDirection: 'row', gap: 16 }}>
      <AppPanel active={id === 'session' ? 'Takvim' : 'Danışanlar'} />
      <View style={{ flex: 1, minWidth: 0 }}>{body}</View>
    </View>
  );
}

const APP_NAV: [string, Icon][] = [['Danışanlar', 'people-outline'], ['Takvim', 'calendar-outline'], ['Hesap', 'person-circle-outline']];
function AppPanel({ active }: { active: string }) {
  return (
    <Box style={styles.appPanel}>
      <T s={17} w="800" style={{ paddingHorizontal: 8, marginBottom: 8, letterSpacing: -0.3 }}>moyo</T>
      {APP_NAV.map(([label, icon]) => {
        const on = label === active;
        return (
          <Box key={label} bg={on ? colors.inset : null} style={styles.nav}>
            <Ico name={icon} size={16} c={on ? colors.ink : colors.muted} />
            <T s={13} w={on ? '700' : '500'} n={1} style={{ flexShrink: 1 }}>{label}</T>
          </Box>
        );
      })}
    </Box>
  );
}

/* ---------- 1 · Davet: ana ekran › "Aileyi davet et" penceresi ---------- */

function InviteScene() {
  return (
    <Box style={[styles.sheet, { gap: 8 }]}>
      <View style={styles.sheetHead}>
        <Round icon="close" bg={colors.inset} />
        <T s={17} w="700">Aileyi davet et</T>
      </View>
      <T s={13} c={colors.muted}>Davet senin adınla e-postayla gider. Davet 3 gün geçerli.</T>
      <Label>Ebeveynin e-postası</Label>
      <Input value="ayse@ornek.com" />
      <Label>Çocuğun adı (isteğe bağlı)</Label>
      <Input value="Ör. Efe" ghost />
      <Spot r={14} style={{ marginTop: 14 }}><Cta label="E-posta gönder" /></Spot>
    </Box>
  );
}

/* ---------- 2 · Ana ekrandaki pano: Ebeveynden yeni · Sessiz kalanlar ---------- */

function HomeHead({ sidebar }: { sidebar: boolean }) {
  return (
    <View style={styles.head}>
      {!sidebar && <MenuButton />}
      <View style={{ flex: 1, gap: 2 }}>
        <T s={12} w="700" c={colors.muted} style={{ letterSpacing: 1 }}>Moyo Mercek</T>
        <T s={21} w="700">Mavi Çocuk ve Aile Merkezi</T>
      </View>
      <Round icon="notifications-outline" />
    </View>
  );
}

function ClientRow({ name, parent, chip, seen, small }: { name: string; parent: string; chip?: [Icon, string]; seen?: boolean; small?: string }) {
  return (
    <Box style={styles.row}>
      <Box bg={colors.inset} style={styles.initial}><T s={16} w="700">{name[0]}</T></Box>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <T s={15} w="600">{name}</T>
        <T s={13} n={1}>Ebeveyn: {parent}</T>
        {!!chip && (
          <View style={[styles.inline, { gap: 8, rowGap: 4, flexWrap: 'wrap' }]}>
            <Box bg={colors.inset} style={styles.reason}>
              <Ico name={chip[0]} size={12} />
              <T s={11.5} w="600" style={{ flexShrink: 1 }}>{chip[1]}</T>
            </Box>
            {seen && <T s={12} w="700" style={{ textDecorationLine: 'underline' }}>Gördüm</T>}
          </View>
        )}
        {!!small && <T s={12} c={colors.muted} n={1}>{small}</T>}
      </View>
      <Ico name="chevron-forward" c={colors.faint} />
    </Box>
  );
}

function BoardScene({ sidebar }: { sidebar: boolean }) {
  return (
    <View style={{ gap: 8 }}>
      <HomeHead sidebar={sidebar} />
      <Box style={styles.member}>
        <Ico name="calendar-outline" size={20} />
        <View style={{ flex: 1 }}>
          <T s={15} w="700">Takvim</T>
          <T s={12} c={colors.muted}>Bugün 2 seans</T>
        </View>
        <Ico name="chevron-forward" c={colors.muted} />
      </Box>
      <Label>Danışanlar (3)</Label>
      <Spot r={16} style={{ marginTop: 4 }}>
        <Box bg={colors.bg} style={styles.board}>
          <Sec>Ebeveynden yeni · 1</Sec>
          <ClientRow name="Nazlı" parent="Ayşe" chip={['pulse-outline', '2 davranış kaydı · bugün']} seen />
          <Sec>Sessiz kalanlar · 1</Sec>
          <ClientRow name="Arda" parent="Mehmet" chip={['moon-outline', '9 gündür kayıt yok']} small="Uzman: Mert Aydın" />
        </Box>
      </Spot>
      <View style={{ marginTop: 6, gap: 6 }}>
        <Sec>Diğer danışanlar · 1</Sec>
        <ClientRow name="Ece" parent="Zeynep" small="Ebeveyn onayı: 3 Kasım 2026" />
      </View>
    </View>
  );
}

/* ---------- Danışan ekranı: geniş düzende sol menü (Planla · Takip), dar düzende altta yüzen çubuk ---------- */

const PLAN = ['Seanslar', 'Notlar', 'Rapor', 'Danışan Bilgileri'];
const WATCH = ['Davranışlar ve Olaylar', 'Ev Rutinleri', 'Gelişim'];
const NAV_ICON: Record<string, Icon> = {
  Seanslar: 'calendar-outline', Notlar: 'create-outline', Rapor: 'print-outline', 'Danışan Bilgileri': 'person-circle-outline',
  'Davranışlar ve Olaylar': 'locate-outline', 'Ev Rutinleri': 'repeat-outline', Gelişim: 'grid-outline',
};

// Dar düzendeki alt çubuk (1 Aralık 2026): Rapor Gelişim'in içinde
const BAR: [string, Icon, Icon][] = [
  ['Rutin', 'repeat-outline', 'repeat'], ['Davranış', 'locate-outline', 'locate'], ['Gelişim', 'grid-outline', 'grid'], ['Notlar', 'create-outline', 'create'],
];
const BAR_OF: Record<string, string> = { 'Ev Rutinleri': 'Rutin', 'Davranışlar ve Olaylar': 'Davranış', Rapor: 'Gelişim' };

function ClientFrame({ active, sidebar, children }: { active: string; sidebar: boolean; children: React.ReactNode }) {
  const head = (
    <View style={styles.head}>
      {!sidebar && <MenuButton />}
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <View style={styles.inline}>
          <T s={19} w="700">Nazlı</T>
          {!sidebar && <Ico name="chevron-down" size={14} c={colors.muted} />}
        </View>
        <T s={12} c={colors.muted} n={1}>8 yaş · Ebeveyn: Ayşe</T>
      </View>
      <Round icon="notifications-outline" />
    </View>
  );
  if (sidebar) {
    // açık bölüm aydınlık (çerçevesiz): nerede olduğun görünür
    const item = (label: string) => {
      const on = label === active;
      const body = (
        <Box key={label} bg={on ? colors.inset : null} style={styles.nav}>
          <Ico name={NAV_ICON[label]} size={16} c={on ? colors.ink : colors.muted} />
          <T s={13} w={on ? '700' : '500'} style={{ flexShrink: 1 }}>{label}</T>
        </Box>
      );
      return on ? <Glow key={label}>{body}</Glow> : body;
    };
    return (
      <View style={{ flexDirection: 'row', gap: 16 }}>
        <Box style={styles.side}>
          <View style={[styles.inline, { paddingHorizontal: 6 }]}>
            <Ico name="chevron-back" size={14} />
            <T s={12} w="600">Tüm Danışanlar</T>
          </View>
          <Box bg={colors.inset} style={styles.switch}>
            <T s={14} w="700">Nazlı</T>
            <Ico name="chevron-down" size={14} c={colors.muted} />
          </Box>
          {([['Planla', PLAN], ['Takip', WATCH]] as [string, string[]][]).map(([g, items]) => (
            <View key={g} style={{ gap: 2 }}>
              <T s={10.5} w="700" c={colors.muted} style={styles.group}>{g}</T>
              {items.map(item)}
            </View>
          ))}
        </Box>
        <View style={{ flex: 1, minWidth: 0, gap: 10 }}>{head}{children}</View>
      </View>
    );
  }
  const on = BAR_OF[active];
  return (
    <View style={{ gap: 10 }}>
      {head}
      {children}
      <Box style={styles.bar}>
        {BAR.map(([label, icon, iconOn]) => {
          const cell = (
            <Box key={label} bg={label === on ? colors.inset : null} style={styles.barItem}>
              <Ico name={label === on ? iconOn : icon} size={19} c={label === on ? colors.ink : colors.muted} />
              <T s={10.5} w={label === on ? '700' : '500'} c={label === on ? colors.ink : colors.muted} n={1}>{label}</T>
            </Box>
          );
          return label === on ? <Glow key={label}>{cell}</Glow> : cell;
        })}
      </Box>
    </View>
  );
}

/* ---------- 3 · Ev Rutinleri: "+ Aileye öner" ---------- */

// Rutin kartı (Ev Rutinleri, 2 Aralık 2026): son 7 günün kutuları (v onaylandı, n işaretlenmedi) ve son 4 haftanın oranı
const WEEK: { title: string; rate: string; cells: string }[] = [
  { title: 'Yatağını topla', rate: '%82', cells: 'vnvvvvv' },
  { title: 'Dişlerini fırçala', rate: '%96', cells: 'vvvvvvv' },
];

function RoutineScene() {
  return (
    <>
      <View style={[styles.inline, { gap: 10, rowGap: 14, flexWrap: 'wrap', marginTop: 2 }]}>
        <Box style={styles.add}>
          <Ico name="download-outline" size={15} />
          <T s={13} w="600">İndir (CSV)</T>
        </Box>
        <Box style={styles.add}>
          <Ico name="paper-plane-outline" size={15} />
          <T s={13} w="600">Gönderilenler (1)</T>
        </Box>
        <Spot r={20}>
          <Box bg={colors.ink} style={styles.add}>
            <Ico name="add" c={colors.onInk} />
            <T s={14} w="700" c={colors.onInk}>Aileye öner</T>
          </Box>
        </Spot>
      </View>
      <Box style={styles.cardBox}>
        <View style={[styles.weekRow, { gap: 10 }]}>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <T s={15} w="700" n={1}>Sabah rutini</T>
            <T s={11} c={colors.muted}>2 adım, her gün</T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T s={18} w="800">%93</T>
            <T s={11} c={colors.muted}>son 7 gün</T>
          </View>
        </View>
        {WEEK.map((r) => (
          <View key={r.title} style={[styles.weekRow, { gap: 10 }]}>
            <T s={13} w="600" n={1} style={{ flex: 1, minWidth: 0 }}>{r.title}</T>
            <View style={{ flexDirection: 'row', gap: 3 }}>
              {r.cells.split('').map((k, i) => (k === 'v'
                ? <Box key={i} bg={colors.ok} style={styles.day} />
                : <Box key={i} bg={null} line={colors.faint} style={[styles.day, { borderStyle: 'dashed' }]} />))}
            </View>
            <T s={12} w="700" style={{ width: 36, textAlign: 'right' }}>{r.rate}</T>
          </View>
        ))}
      </Box>
    </>
  );
}

/* ---------- 4 · Davranışlar ve Olaylar: hedef davranış ekle ---------- */

function BehaviorCard({ title, sub }: { title: string; sub: string }) {
  return (
    <Box style={styles.bcard}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T s={15} w="700">{title}</T>
        <T s={12} c={colors.muted}>{sub}</T>
      </View>
      <Ico name="chevron-forward" c={colors.faint} />
    </Box>
  );
}

// 3 Aralık 2026 düzeni: hap sekmeler, satırlar; ekleme telefonda yüzen "+", geniş ekranda sekme satırındaki düğme
function BehaviorScene() {
  const { desktop } = useLayout();
  const pill = (label: string, n: number, on?: boolean) => (
    <Box bg={on ? colors.ink : colors.card} style={styles.bpill}>
      <T s={13} w={on ? '700' : '600'} c={on ? colors.onInk : colors.text} n={1}>{label}</T>
      <T s={12} w="700" c={on ? colors.onInk : colors.muted}>{n}</T>
    </Box>
  );
  return (
    <>
      <View style={[styles.inline, { gap: 8 }, desktop ? { paddingRight: 12, marginVertical: 4 } : { overflow: 'hidden' }]}>
        {pill('Hedef davranışlar', 2, true)}
        {pill('Diğer olaylar', 9)}
        {desktop && <View style={{ flex: 1 }} />}
        {desktop && <Spot r={14}><Box bg={colors.ink} style={[styles.cta, { height: 40, paddingHorizontal: 16 }]}><T s={14} w="700" c={colors.onInk}>+ Hedef davranış ekle</T></Box></Spot>}
      </View>
      <BehaviorCard title="Ekranı kapatırken ağlama" sub="Başlangıç: 3 Kas · 4 olay" />
      <BehaviorCard title="Kardeşine vurma" sub="Başlangıç: 10 Kas · 6 olay" />
      {!desktop && (
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 4 }}>
          <Spot r={28}><Box style={styles.bfab}><Ico name="add" size={30} c={colors.ink} /></Box></Spot>
        </View>
      )}
    </>
  );
}

/* ---------- 5 · Takvim: "+ Seans" → "Yeni seans" penceresi (ücret) ---------- */

function SessionScene({ sidebar }: { sidebar: boolean }) {
  return (
    <View style={{ gap: 12 }}>
      <View style={styles.head}>
        {!sidebar && <MenuButton />}
        <View style={{ flex: 1, minWidth: 0 }}>
          <T s={19} w="700">Takvim</T>
          <T s={12} c={colors.muted} n={1}>26 Kasım 2026, Perşembe</T>
        </View>
        <Round icon="settings-outline" />
        <Spot r={18}><Box bg={colors.ink} style={styles.pill}><T s={13} w="700" c={colors.onInk}>+ Seans</T></Box></Spot>
      </View>
      {/* "+ Seans"a dokununca açılan pencere */}
      <Box style={styles.sheet}>
        <View style={styles.sheetHead}>
          <Round icon="close" bg={colors.inset} />
          <T s={17} w="700">Yeni seans</T>
        </View>
        <Field>Danışan</Field>
        <Box bg={colors.inset} style={[styles.input, styles.inline, { gap: 8 }]}>
          <Ico name="person-outline" size={16} />
          <T s={15} style={{ flex: 1 }}>Nazlı</T>
          <T s={13} w="700" style={{ textDecorationLine: 'underline' }}>Değiştir</T>
        </Box>
        <Field>Tarih ve saat</Field>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Input value="26.11.2026" style={{ flex: 1 }} />
          <Input value="15:00" style={{ width: 86 }} />
        </View>
        <Field>Ücret (TL)</Field>
        <Input value="450" />
        <T s={12} c={colors.muted}>Aile de Moyo'da görür.</T>
      </Box>
    </View>
  );
}

/* ---------- 6 · Rapor: "Yazdır / PDF" ile aç, sonra "Aileye gönder" ---------- */

function ReportScene({ narrow }: { narrow: boolean }) {
  return (
    <>
      {narrow && (
        <View style={[styles.inline, { gap: 8 }]}>
          <Box style={styles.bpill}><T s={13} w="600" n={1}>Özet</T></Box>
          <Glow><Box bg={colors.ink} style={styles.bpill}><T s={13} w="700" c={colors.onInk} n={1}>Rapor</T></Box></Glow>
        </View>
      )}
      <Label>Davranış trendi · son 12 hafta</Label>
      <Box style={styles.cardBox}>
        <T s={13} n={2}>Özet ve öneriler, hedef davranışlar, rutin adımları, strateji ve tepki.</T>
        <Cta label="Yazdır / PDF" />
      </Box>
      <Label>Raporu aileye gönder</Label>
      <Box style={styles.cardBox}>
        <T s={13} n={2}>Rapor ailenin Moyo uygulamasına gider.</T>
        <Input value="Davranış trendi · son 12 hafta" />
        <Spot r={14}><Cta label="Aileye gönder" /></Spot>
      </Box>
    </>
  );
}

/* ---------- 7 · Kapanış: örnek aile Deniz ---------- */

function DoneScene({ sidebar }: { sidebar: boolean }) {
  return (
    <View style={{ gap: 8 }}>
      <HomeHead sidebar={sidebar} />
      <Label>Danışanlar (3)</Label>
      <ClientRow name="Nazlı" parent="Ayşe" chip={['pulse-outline', '2 davranış kaydı · bugün']} seen />
      <Spot r={16} style={{ marginTop: 8 }}>
        <Box line={colors.faint} style={[styles.row, styles.flat, { borderStyle: 'dashed' }]}>
          <Box bg={colors.inset} style={styles.initial}><T s={16} w="700">D</T></Box>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <View style={[styles.inline, { gap: 8 }]}>
              <T s={15} w="600">Deniz</T>
              <Box bg={colors.inset} style={styles.tag}><T s={11} w="700">Örnek aile</T></Box>
            </View>
            <T s={12} c={colors.muted}>Gerçek değil; ekranların nasıl görüneceğini gösterir</T>
          </View>
          <Ico name="chevron-forward" c={colors.faint} />
        </Box>
      </Spot>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 1040, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24 },
  pageHome: { maxWidth: 600 },
  pageHomeWide: { maxWidth: 780 },   // yan panel + 600'lük ana ekran
  rail: { width: 420, paddingLeft: 32, paddingRight: 8, justifyContent: 'center' },
  cardWrap: { paddingHorizontal: 16, paddingBottom: 16, paddingTop: 4, alignItems: 'center' },
  card: { width: '100%', maxWidth: 520, backgroundColor: colors.card, borderRadius: 22, padding: 18, gap: 10, ...shadow.sheet },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  count: { fontSize: 12, fontWeight: '700', color: colors.amber, backgroundColor: colors.amberBg, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3, overflow: 'hidden' },
  skip: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' },
  skipText: { fontSize: 14, fontWeight: '600', color: colors.muted },
  seesText: { fontSize: 14, fontWeight: '700', color: colors.text, textDecorationLine: 'underline' },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  line: { fontSize: 15, lineHeight: 21, color: colors.muted },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 },
  buttons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8, flexGrow: 1, flexShrink: 1 },
  next: { height: 46, paddingHorizontal: 16, borderRadius: 23, backgroundColor: colors.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  nextText: { color: colors.onInk, fontSize: 14, fontWeight: '700' },
  ghost: { height: 46, paddingHorizontal: 14, borderRadius: 23, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center' },
  ghostText: { color: colors.text, fontSize: 14, fontWeight: '700' },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.faint },
  dotOn: { width: 18, backgroundColor: colors.ink },

  halo: { position: 'absolute', left: -11, top: -11, right: -11, bottom: -11 },
  ring: { position: 'absolute', left: -4, top: -4, right: -4, bottom: -4, backgroundColor: colors.gold },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 2 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  round: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  menuBtn: { width: 44, height: 44, borderRadius: 22, ...shadow.card },
  appPanel: { width: 150, borderRadius: 16, paddingHorizontal: 8, paddingVertical: 14, gap: 2, alignSelf: 'flex-start', ...shadow.card },
  cta: { height: 50, borderRadius: 25, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  input: { height: 46, borderRadius: 12, paddingHorizontal: 12, justifyContent: 'center' },
  sec: { letterSpacing: 0.8, textTransform: 'uppercase' },
  member: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: 14, ...shadow.card },
  board: { borderRadius: 16, padding: 10, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, ...shadow.card },
  flat: { boxShadow: 'none' } as object,
  initial: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  reason: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, flexShrink: 1 },
  tag: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  side: { width: 196, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 14, gap: 4, alignSelf: 'flex-start', ...shadow.card },
  switch: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, marginVertical: 6 },
  group: { textTransform: 'uppercase', letterSpacing: 0.6, paddingHorizontal: 10, marginTop: 8, marginBottom: 2 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10 },
  bar: { alignSelf: 'center', width: '88%', maxWidth: 420, height: 60, borderRadius: 30, padding: 5, flexDirection: 'row', gap: 2, marginTop: 4, ...shadow.float },
  barItem: { flex: 1, minWidth: 0, borderRadius: 25, alignItems: 'center', justifyContent: 'center', gap: 2 },
  add: { height: 40, borderRadius: 20, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6, ...shadow.card },
  pill: { height: 36, borderRadius: 18, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  cardBox: { borderRadius: 16, padding: 14, gap: 10, ...shadow.card },
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  cell: { width: 26, alignItems: 'center' },
  day: { width: 13, height: 13, borderRadius: 4 },
  bcard: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, padding: 14, ...shadow.card },
  bpill: { height: 36, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, flexShrink: 0 },
  bfab: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', ...shadow.float },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomLeftRadius: 16, borderBottomRightRadius: 16, padding: 16, gap: 8, ...shadow.sheet },
});
