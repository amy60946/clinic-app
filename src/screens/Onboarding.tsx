import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  View, Text, Pressable, ScrollView, StyleSheet, Platform, Animated, AccessibilityInfo, useWindowDimensions,
  NativeSyntheticEvent, NativeScrollEvent, StyleProp, TextStyle, ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, shadow, glass, pageBg } from '../theme';
import { track } from '../lib/track';
import { useLayout } from '../lib/layout';
import { FamilySeesPage } from './HelpSheet';
import { Modal } from '../components/KeyboardSpace';

// "Nasıl kullanılır?" turu (kullanıcı isteği 24 Kasım 2026: soru-yanıt sayfası yerine, Moyo'nun (ParentApp) tanıtımı biçiminde
// kullanarak gösteren görsel tur: adım adım, az ve net yazı, "n / N"). Her adım uygulamanın bugünkü ekranının sade kopyasıdır;
// ekran karartılır, dokunulacak tek yer altın çerçeveyle aydınlık kalır; kartta birkaç kelimelik başlık + tek kısa cümle,
// "n / N", Geri / İleri, Atla. Dokunmatik ekranda yana kaydırılır; web'de ok tuşları da çalışır.
// Altı özellik, sırayla: davet · Danışanlar panosu · Ev Rutinleri (rutin önerme) · Davranışlar ve Olaylar (hedef davranış) ·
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
const WideScene = createContext(false);   // çizim geniş düzende mi (HelpTour belirler)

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
  // Geniş çizim (yan panel + bölüm menüsü + içerik) dar pencereye sığmaz: 1280 pt altında telefon çizimi gösterilir.
  const wideScene = desktop && width >= 1280;

  useEffect(() => { if (visible) { setIndex(0); setSees(false); } }, [visible]);
  // alan değişince (döndürme, pencere boyu) açık adım yerinde kalsın
  useEffect(() => { scroller.current?.scrollTo({ x: index * pw, animated: false }); }, [pw]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (i: number) => {
    if (i < 0 || i >= N) return;
    scroller.current?.scrollTo({ x: i * pw, animated: reduce === false });
    setIndex(i);
    moving.current = { to: i, until: Date.now() + 800 };
  };
  // Düğmeyle geçerken kaydırmanın ara konumları adımı geri almasın (iki kez hızlı "İleri")
  const moving = useRef({ to: 0, until: 0 });
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, pw));
    if (i !== moving.current.to && Date.now() < moving.current.until) return;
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
      <ScrollView ref={scroller} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} onScrollBeginDrag={() => { moving.current.until = 0; }} scrollEventThrottle={32} style={{ flex: 1 }}>
        {STEPS.map((s) => (
          <View key={s.id} style={{ width: pw, overflow: 'hidden' }}>
            <View style={[styles.page, { marginTop: -Math.max(0, s.need + 28 - (box.h || height)) }, home(s.id) && (wideScene ? styles.pageHomeWide : styles.pageHome), twoPane && styles.pageWide]}>
              <WideScene.Provider value={wideScene}><Scene id={s.id} sidebar={wideScene} /></WideScene.Provider>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );

  return (
    <Modal visible={shown !== null} animationType={anim.current} onRequestClose={back} statusBarTranslucent>
      <Pulse.Provider value={pulse}>
        <SafeAreaView style={{ flex: 1, ...pageBg }} edges={['top', 'bottom']}>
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
  <Box bg={colors.ink} style={[styles.cta, glass.ink]}>
    {!!icon && <Ico name={icon} c={colors.onInk} />}
    <T s={15} w="700" c={colors.onInk}>{label}</T>
  </Box>
);
const Field = ({ children }: { children: string }) => <T s={13} w="600" style={{ marginTop: 4 }}>{children}</T>;
const Input = ({ value, ghost, style }: { value: string; ghost?: boolean; style?: StyleProp<ViewStyle> }) => (
  <Box bg={colors.inset} style={[styles.input, style]}><T s={15} c={ghost ? colors.muted : colors.text} n={1}>{value}</T></Box>
);
const Label = ({ children }: { children: string }) => <T s={13} w="600" c={colors.muted} style={{ marginTop: 6 }}>{children}</T>;

function Scene({ id, sidebar }: { id: StepId; sidebar: boolean }) {
  const body = (() => {
    if (id === 'invite') return <InviteScene sidebar={sidebar} />;
    if (id === 'board') return <BoardScene sidebar={sidebar} />;
    if (id === 'session') return <SessionScene sidebar={sidebar} />;
    if (id === 'done') return <DoneScene sidebar={sidebar} />;
    const active = id === 'routine' ? 'Rutin' : id === 'behavior' ? 'Davranış' : 'Rapor';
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

// Uygulamanın yan paneli (SidePanel, 7 Aralık 2026): "moyo Mercek", Danışanlar · Takvim · Hesap, altında "Hızlı erişim"
const APP_NAV: [string, Icon, string][] = [['Danışanlar', 'people-outline', '3'], ['Takvim', 'calendar-outline', 'Bugün 1'], ['Hesap', 'person-circle-outline', '']];
function AppPanel({ active }: { active: string }) {
  return (
    <Box bg={null} style={styles.appPanel}>
      <View style={[styles.inline, { paddingHorizontal: 8, marginBottom: 10 }]}>
        <T s={18} w="800" style={{ letterSpacing: -0.3 }}>moyo</T>
        <T s={18} w="400">Mercek</T>
      </View>
      {APP_NAV.map(([label, icon, note]) => {
        const on = label === active;
        return (
          <Box key={label} bg={on ? colors.card : null} style={styles.nav}>
            <Ico name={icon} size={16} c={on ? colors.ink : colors.muted} />
            <T s={13} w={on ? '700' : '500'} n={1} style={{ flexShrink: 1, flexGrow: 1 }}>{label}</T>
            {!!note && <T s={11} c={colors.muted} n={1}>{note}</T>}
          </Box>
        );
      })}
      <View style={[styles.inline, { paddingHorizontal: 10, marginTop: 14, marginBottom: 2 }]}>
        <T s={11.5} w="600" c={colors.muted} style={{ flexGrow: 1 }}>Hızlı erişim</T>
        <Ico name="chevron-up" size={12} c={colors.muted} />
      </View>
      {['Nazlı', 'Arda'].map((n) => (
        <View key={n} style={styles.nav}>
          <T s={11} w="600" c={colors.muted} style={{ width: 16 }}>{n[0]}</T>
          <T s={13} n={1} style={{ flexShrink: 1 }}>{n}</T>
        </View>
      ))}
    </Box>
  );
}

/* ---------- Danışanlar sayfasının başı: menü düğmesi (telefon), zil, başlık; altında "n danışan" + yuvarlak davet düğmesi ---------- */

function PageHead({ sidebar }: { sidebar: boolean }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.head}>
        {!sidebar && <MenuButton />}
        <View style={{ flex: 1 }} />
        <Box style={[styles.round, styles.menuBtn]}><Ico name="notifications-outline" size={20} /></Box>
      </View>
      <T s={28} w="700" style={{ letterSpacing: -0.5 }}>Danışanlar</T>
    </View>
  );
}

// "Aileyi davet et" (yalnız simge, ClientBoard headerAction)
const InviteButton = () => <Box bg={colors.ink} style={[styles.inviteBtn, glass.ink]}><Ico name="person-add" size={20} c={colors.onInk} /></Box>;

function CountHead({ spot }: { spot?: boolean }) {
  return (
    <View style={[styles.head, { marginTop: 6 }]}>
      <T s={13} w="600" c={colors.muted} style={{ flex: 1 }}>3 danışan</T>
      {spot ? <Spot r={22}><InviteButton /></Spot> : <InviteButton />}
    </View>
  );
}

/* ---------- 1 · Davet: Danışanlar › yuvarlak davet düğmesi → "Aileyi davet et" penceresi ---------- */

function InviteScene({ sidebar }: { sidebar: boolean }) {
  return (
    <View style={{ gap: 8 }}>
      <PageHead sidebar={sidebar} />
      <CountHead spot />
      {/* düğmeye dokununca açılan pencere */}
      <Box style={[styles.sheet, { gap: 8, marginTop: 12 }]}>
        <View style={styles.sheetHead}>
          <Round icon="close" bg={colors.inset} />
          <T s={17} w="700">Aileyi davet et</T>
        </View>
        <T s={13} c={colors.muted}>Davet senin adınla e-postayla gider. Davet 3 gün geçerli.</T>
        <Label>Ebeveynin adı soyadı</Label>
        <Input value="Ayşe Yılmaz" />
        <Label>Ebeveynin e-postası</Label>
        <Input value="ayse@ornek.com" />
        <Label>Çocuğun adı (isteğe bağlı)</Label>
        <Input value="Ör. Efe" ghost />
        <View style={{ marginTop: 14 }}><Cta label="E-posta gönder" /></View>
      </Box>
    </View>
  );
}

/* ---------- 2 · Danışanlar panosu: Ebeveynden yeni · Sessiz kalanlar ---------- */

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

// Bölüm başlığı: "Ebeveynden yeni · 1" + (i) (ClientBoard SectionHead)
const Sec = ({ children }: { children: string }) => (
  <View style={[styles.inline, { marginTop: 4 }]}>
    <T s={13} w="600" c={colors.muted}>{children}</T>
    <Ico name="information-circle-outline" size={15} c={colors.muted} />
  </View>
);

function BoardScene({ sidebar }: { sidebar: boolean }) {
  return (
    <View style={{ gap: 8 }}>
      <PageHead sidebar={sidebar} />
      <CountHead />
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

/* ---------- Danışan ekranı: geniş düzende bölüm menüsü tek kart (Planla · Takip), dar düzende altta yüzen çubuk ---------- */

const PLAN = ['Seanslar', 'Notlar', 'Danışan Bilgileri'];
const WATCH = ['Rutin', 'Davranış', 'Gelişim', 'Rapor'];
const NAV_ICON: Record<string, Icon> = {
  Seanslar: 'calendar-outline', Notlar: 'create-outline', Rapor: 'print-outline', 'Danışan Bilgileri': 'person-circle-outline',
  Davranış: 'locate-outline', Rutin: 'repeat-outline', Gelişim: 'grid-outline',
};

// Dar düzendeki alt çubuk (1 Aralık 2026): Rapor Gelişim'in içinde
const BAR: [string, Icon, Icon][] = [
  ['Rutin', 'repeat-outline', 'repeat'], ['Davranış', 'locate-outline', 'locate'], ['Gelişim', 'grid-outline', 'grid'], ['Notlar', 'create-outline', 'create'],
];
const BAR_OF: Record<string, string> = { Rapor: 'Gelişim' };

function ClientFrame({ active, sidebar, children }: { active: string; sidebar: boolean; children: React.ReactNode }) {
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
            <Ico name="chevron-back" size={14} c={colors.muted} />
            <T s={12} w="500" c={colors.muted} style={{ flexGrow: 1 }}>Tüm danışanlar</T>
            <Ico name="menu" size={15} c={colors.muted} />
          </View>
          <View style={{ paddingHorizontal: 6, marginTop: 8, gap: 4 }}>
            <T s={16} w="700">Nazlı</T>
            <T s={11.5} c={colors.muted}>8 yaş · Ebeveyn: Ayşe</T>
          </View>
          {([['Planla', PLAN], ['Takip', WATCH]] as [string, string[]][]).map(([g, items]) => (
            <View key={g} style={{ gap: 2 }}>
              <T s={12} w="600" c={colors.muted} style={styles.group}>{g}</T>
              {items.map(item)}
            </View>
          ))}
        </Box>
        <View style={{ flex: 1, minWidth: 0, gap: 10 }}>
          <View style={[styles.head, { justifyContent: 'flex-end' }]}><Round icon="notifications-outline" /></View>
          {children}
        </View>
      </View>
    );
  }
  const on = BAR_OF[active];
  return (
    <View style={{ gap: 10 }}>
      {/* telefon: menü düğmesi · ad + küçük ok (Danışan Bilgileri) · zil */}
      <View style={styles.head}>
        <MenuButton />
        <View style={[styles.inline, { flex: 1, minWidth: 0, justifyContent: 'center' }]}>
          <T s={17} w="700" n={1} style={{ flexShrink: 1 }}>Nazlı</T>
          <Ico name="chevron-down" size={14} c={colors.muted} />
        </View>
        <Box style={[styles.round, styles.menuBtn]}><Ico name="notifications-outline" size={20} /></Box>
      </View>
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

/* ---------- 3 · Ev Rutinleri: "Önerdiklerin" · "+ Aileye öner", rutin kartları ---------- */

// Rutin kartı (Ev Rutinleri, 2 Aralık 2026): son 7 günün kutuları (v onaylandı, n işaretlenmedi) ve son 4 haftanın oranı
const WEEK: { title: string; rate: string; cells: string }[] = [
  { title: 'Yatağını topla', rate: '%82', cells: 'vnvvvvv' },
  { title: 'Dişlerini fırçala', rate: '%96', cells: 'vvvvvvv' },
];

function RoutineScene() {
  return (
    <>
      <View style={[styles.inline, { gap: 10, justifyContent: 'flex-end', marginTop: 2 }]}>
        <Box style={styles.add}>
          <Ico name="paper-plane-outline" size={15} />
          <T s={13} w="600" n={1}>Önerdiklerin (1)</T>
        </Box>
        <Spot r={20}>
          <Box bg={colors.ink} style={[styles.add, glass.ink]}>
            <Ico name="add" c={colors.onInk} />
            <T s={14} w="700" c={colors.onInk} n={1}>Aileye öner</T>
          </Box>
        </Spot>
      </View>
      <T s={12} c={colors.muted} style={{ marginTop: 4 }}>1 rutin · 2 adım</T>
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

function BehaviorCard({ title, sub, value }: { title: string; sub: string; value: string }) {
  return (
    <Box style={styles.bcard}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T s={15} w="700" style={{ flexShrink: 1 }}>{title}</T>
        <T s={12} c={colors.muted}>{sub}</T>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <T s={17} w="800">{value}</T>
        <T s={11} c={colors.muted}>son hafta</T>
      </View>
      <Ico name="chevron-forward" c={colors.faint} />
    </Box>
  );
}

// 3 Aralık 2026 düzeni: hap sekmeler (telefonda Arşiv sağ kenardan taşar), satırlar; ekleme telefonda yüzen "+", geniş ekranda sekme satırındaki düğme
function BehaviorScene() {
  const desktop = useContext(WideScene);
  const pill = (label: string, n: number, on?: boolean) => (
    <Box bg={on ? colors.ink : colors.card} style={[styles.bpill, on ? glass.ink : glass.control]}>
      <T s={13} w={on ? '700' : '600'} c={on ? colors.onInk : colors.text} n={1}>{label}</T>
      <T s={12} w="700" c={on ? colors.onInk : colors.muted}>{n}</T>
    </Box>
  );
  return (
    <>
      <View style={[styles.inline, { gap: 8 }, desktop ? { paddingRight: 12, marginVertical: 4 } : { overflow: 'hidden', marginRight: -20 }]}>
        {pill('Hedef davranışlar', 2, true)}
        {pill('Diğer olaylar', 9)}
        {pill('Arşiv', 1)}
        {desktop && <View style={{ flex: 1 }} />}
        {desktop && <Spot r={14}><Box bg={colors.ink} style={[styles.cta, glass.ink, { height: 40, paddingHorizontal: 16 }]}><T s={14} w="700" c={colors.onInk}>+ Hedef davranış ekle</T></Box></Spot>}
      </View>
      <BehaviorCard title="Ekranı kapatırken ağlama" sub="ABC · Süre · azaltılacak" value="6,5 dk" />
      <BehaviorCard title="Kardeşine vurma" sub="Sıklık · azaltılacak" value="7 olay" />
      {!desktop && (
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 4 }}>
          <Spot r={28}><Box bg={colors.ink} style={styles.bfab}><Ico name="add" size={30} c={colors.onInk} /></Box></Spot>
        </View>
      )}
    </>
  );
}

/* ---------- 5 · Takvim: "+ Seans" → "Yeni seans" penceresi (ücret) ---------- */

const NewSession = () => (
  <Box bg={colors.ink} style={[styles.pill, glass.ink]}>
    <View style={styles.inline}><Ico name="add" size={17} c={colors.onInk} /><T s={14} w="700" c={colors.onInk}>Seans</T></View>
  </Box>
);

function SessionScene({ sidebar }: { sidebar: boolean }) {
  return (
    <View style={{ gap: 12 }}>
      {sidebar ? (
        // geniş düzen: başlık · görünüm seçici (Gün · Hafta · Ay · Liste) · "+ Seans"
        <View style={styles.head}>
          <T s={22} w="700" n={1} style={{ flexShrink: 1 }}>7–13 Aralık</T>
          <View style={{ flex: 1 }} />
          <Box bg={colors.inset} style={styles.seg}>
            {['Gün', 'Hafta', 'Ay', 'Liste'].map((v) => (
              <Box key={v} bg={v === 'Hafta' ? colors.card : null} style={styles.segItem}>
                <T s={13} w={v === 'Hafta' ? '600' : '500'} c={v === 'Hafta' ? colors.ink : colors.muted}>{v}</T>
              </Box>
            ))}
          </Box>
          <Spot r={18}><NewSession /></Spot>
        </View>
      ) : (
        // telefon: menü düğmesi · görünüm düğmesi; altta yüzen "+ Seans"
        <>
          <View style={styles.head}>
            <MenuButton />
            <View style={{ flex: 1 }} />
            <Box style={[styles.pill, styles.inline, glass.control]}>
              <Ico name="list-outline" size={16} />
              <T s={14} w="700">Liste</T>
              <Ico name="chevron-down" size={13} c={colors.muted} />
            </Box>
          </View>
          <View style={{ gap: 2 }}>
            <T s={26} w="700" style={{ letterSpacing: -0.5 }}>7–13 Aralık</T>
            <T s={13} c={colors.muted}>Bu hafta 1 seans</T>
          </View>
          <Box style={styles.cardBox}>
            <View style={styles.head}>
              <T s={14} w="700" style={{ flex: 1 }}>Çar 9 Ara</T>
              <T s={13} w="700">+ ekle</T>
            </View>
            <View style={[styles.head, { gap: 12 }]}>
              <View style={{ width: 3, alignSelf: 'stretch', borderRadius: 2, backgroundColor: colors.ink }} />
              <T s={14} w="700">15:00</T>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T s={14} w="700" n={1}>Nazlı</T>
                <T s={12} c={colors.muted} n={1}>Bireysel seans</T>
              </View>
            </View>
          </Box>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
            <Spot r={18}><NewSession /></Spot>
          </View>
        </>
      )}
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
        <Input value="9 Aralık 2026, Çarşamba" />
        <Input value="15:00" />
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
          <Box style={[styles.bpill, glass.control]}><T s={13} w="600" n={1}>Özet</T></Box>
          <Glow><Box bg={colors.ink} style={[styles.bpill, glass.ink]}><T s={13} w="700" c={colors.onInk} n={1}>Rapor</T></Box></Glow>
        </View>
      )}
      <View style={[styles.head, { alignItems: 'flex-start' }]}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T s={20} w="700">Davranış trendi</T>
          <T s={12} c={colors.muted}>Nazlı · 8 yaş · 12 hafta</T>
        </View>
        <Box style={[styles.add, { paddingHorizontal: 16 }]}>
          <T s={13} w="700" n={1}>{Platform.OS === 'web' ? 'Yazdır / PDF' : 'Yazdır / paylaş'}</T>
        </Box>
      </View>
      <Box style={styles.cardBox}>
        <T s={14} w="700">Özet ve öneriler</T>
        <View style={[styles.weekRow, { gap: 12 }]}>
          <T s={12} w="600" c={colors.muted} style={{ width: 56 }}>Olumlu</T>
          <T s={13} style={{ flex: 1, minWidth: 0, textDecorationLine: 'underline' }}>Sabah rutini</T>
        </View>
        <View style={[styles.weekRow, { gap: 12 }]}>
          <T s={12} w="600" c={colors.muted} style={{ width: 56 }}>Seansta</T>
          <T s={13} style={{ flex: 1, minWidth: 0 }}>Kayıtları aileyle birlikte gözden geçirin.</T>
        </View>
      </Box>
      <Label>Raporu aileye gönder</Label>
      <Box style={styles.cardBox}>
        <T s={13} n={2}>Ailenin Moyo uygulamasına raporun aile sürümü gider.</T>
        <Spot r={14}><Cta label="Aileye gönder" /></Spot>
      </Box>
    </>
  );
}

/* ---------- 7 · Kapanış: örnek aile Deniz (mor: örnek aileye ait) ---------- */

function DoneScene({ sidebar }: { sidebar: boolean }) {
  return (
    <View style={{ gap: 8 }}>
      <PageHead sidebar={sidebar} />
      <CountHead />
      <ClientRow name="Nazlı" parent="Ayşe" chip={['pulse-outline', '2 davranış kaydı · bugün']} seen />
      <Spot r={16} style={{ marginTop: 8 }}>
        <Box bg={colors.sampleBg} line={colors.sampleEdge} style={[styles.row, styles.flat]}>
          <Box bg={colors.card} style={styles.initial}><T s={16} w="700" c={colors.sampleFg}>D</T></Box>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <View style={[styles.inline, { gap: 8 }]}>
              <T s={15} w="600">Deniz</T>
              <Box bg={colors.card} style={styles.tag}><T s={11} w="700" c={colors.sampleFg}>Örnek</T></Box>
            </View>
            <T s={12} c={colors.muted} style={{ flexShrink: 1 }}>Gerçek değil; ekranların nasıl görüneceğini gösterir</T>
          </View>
          <Ico name="chevron-forward" c={colors.sampleFg} />
        </Box>
      </Spot>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 1040, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24 },
  pageHome: { maxWidth: 600 },
  pageHomeWide: { maxWidth: 820 },   // yan panel + 600'lük Danışanlar sayfası
  pageWide: { paddingRight: 36 },     // geniş ekran: sağ kenardaki hedefin halesi pencere kenarına değmesin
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
  next: { height: 46, paddingHorizontal: 16, borderRadius: 23, ...glass.ink, backgroundColor: colors.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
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
  appPanel: { width: 184, paddingHorizontal: 4, paddingVertical: 10, gap: 2, alignSelf: 'flex-start' },
  inviteBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  seg: { flexDirection: 'row', borderRadius: 12, padding: 3, gap: 2 },
  segItem: { borderRadius: 9, paddingHorizontal: 12, paddingVertical: 6 },
  cta: { height: 50, borderRadius: 25, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  input: { height: 46, borderRadius: 12, paddingHorizontal: 12, justifyContent: 'center' },
  board: { borderRadius: 16, padding: 10, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, ...glass.cardEdge },
  flat: { boxShadow: 'none' } as object,
  initial: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  reason: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, flexShrink: 1 },
  tag: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  side: { width: 196, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 14, gap: 4, alignSelf: 'flex-start', ...glass.card },
  group: { paddingHorizontal: 10, marginTop: 10, marginBottom: 2 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10 },
  bar: { alignSelf: 'center', width: '88%', maxWidth: 420, height: 60, borderRadius: 30, padding: 5, flexDirection: 'row', gap: 2, marginTop: 4, ...glass.tab },
  barItem: { flex: 1, minWidth: 0, borderRadius: 25, alignItems: 'center', justifyContent: 'center', gap: 2 },
  add: { height: 40, borderRadius: 20, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6, ...shadow.card },
  pill: { height: 40, borderRadius: 20, paddingHorizontal: 14, gap: 6, alignItems: 'center', justifyContent: 'center' },
  cardBox: { borderRadius: 16, padding: 14, gap: 10, ...glass.card },
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  cell: { width: 26, alignItems: 'center' },
  day: { width: 13, height: 13, borderRadius: 4 },
  bcard: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, padding: 14, ...glass.card },
  bpill: { height: 36, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, flexShrink: 0 },
  bfab: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', ...glass.inkFloat },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomLeftRadius: 16, borderBottomRightRadius: 16, padding: 16, gap: 8, ...shadow.sheet },
});
