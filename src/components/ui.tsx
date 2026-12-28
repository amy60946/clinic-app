import React, { useState } from 'react';
import { Platform, View, Text, TextInput, Pressable, ScrollView, StyleSheet, ActivityIndicator, TextInputProps, ViewStyle, GestureResponderEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { hScrollGuard } from '../lib/tabSwipe';
import { tap, tick } from '../lib/haptics';
import { colors, radius, Difficulty, difficultyMeta, glass, shadow } from '../theme';

// ParentApp'in bileşenleriyle aynı görünüm (src/components/ui.tsx, src/screens/AuthScreens.tsx)

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style?.backgroundColor ? glass.cardEdge : glass.card, style]}>{children}</View>;
}

// Büyük harfe çevirme ve harf aralığı yok: Türkçe "i/İ" bozuluyordu (ParentApp ile aynı düzeltme)
export const Label = ({ children }: { children: string }) => (
  <Text style={styles.label}>{children}</Text>
);

const WEB_NO_OUTLINE = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

// `inset`: beyaz kartın içindeki alan (gri dolgu); verilmezse gri sayfanın üstündeki beyaz alan.
export function Input({ secure, inset, inputRef, ...props }: TextInputProps & { secure?: boolean; inset?: boolean; inputRef?: React.Ref<TextInput> }) {
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);
  return (
    // Odak: tarayıcının köşeli çerçevesi yerine alanın kendi çerçevesi koyulaşır (yuvarlak köşeyle uyumlu)
    <View style={[styles.inputWrap, inset && { backgroundColor: colors.inset }, focused && { borderColor: colors.ink }]}>
      <TextInput
        ref={inputRef}
        {...props}
        accessibilityLabel={props.accessibilityLabel ?? props.placeholder}
        onFocus={(e) => { setFocused(true); props.onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); props.onBlur?.(e); }}
        secureTextEntry={secure && hidden}
        placeholderTextColor={colors.muted}
        // çok satırlı alan boşken yer tutucunun iki satırı kadar, ilk harfte tek satıra inip sayfayı zıplatmasın
        style={[styles.input, props.multiline && { minHeight: 76, textAlignVertical: 'top' }, WEB_NO_OUTLINE]}
      />
      {secure && (
        <Pressable accessibilityRole="button" onPress={() => setHidden((h) => !h)} hitSlop={10} accessibilityLabel={hidden ? 'Şifreyi göster' : 'Şifreyi gizle'}>
          <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={18} color={colors.muted} />
        </Pressable>
      )}
    </View>
  );
}

export function Cta({ label, onPress, busy, disabled, style, testID }: {
  label: string; onPress: () => void; busy?: boolean; disabled?: boolean; style?: ViewStyle; testID?: string;
}) {
  return (
    <Pressable style={[styles.cta, busy && { opacity: 0.7 }, disabled && { opacity: 0.4 }, style]} onPress={() => { tap(); onPress(); }}
      disabled={busy || disabled} accessibilityRole="button" aria-disabled={!!(busy || disabled)} testID={testID}>
      {busy ? <ActivityIndicator color={colors.onInk} /> : <Text style={styles.ctaText}>{label}</Text>}
    </Pressable>
  );
}

// İkincil düğme: ana düğmeyle aynı yükseklik, beyaz zemin, lacivert çerçeve (yan yana iki düğme eşit genişlikte)
export function Second({ label, onPress, busy, disabled }: { label: string; onPress: () => void; busy?: boolean; disabled?: boolean }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} disabled={busy || disabled} accessibilityRole="button" aria-disabled={!!(busy || disabled)}
      style={({ pressed }) => [styles.second, (disabled && !busy) && { opacity: 0.45 }, pressed && { opacity: 0.8 }]}>
      {busy ? <ActivityIndicator color={colors.navy} /> : <Text style={styles.secondText} numberOfLines={1}>{label}</Text>}
    </Pressable>
  );
}

export function LinkText({ children, onPress }: { children: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 6 }}>
      <Text style={styles.link}>{children}</Text>
    </Pressable>
  );
}

export function Notice({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={styles.notice}>
      <Ionicons name={icon} size={22} color={colors.navy} />
      <Text style={{ flex: 1, fontSize: 13, color: colors.navy, lineHeight: 19 }}>{text}</Text>
    </View>
  );
}

// Okunamayan veri "yok" gibi görünmesin: boş durum yerine bu satır çizilir
export function ReadError({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <View style={[styles.notice, { flexWrap: 'wrap' }]} accessibilityLiveRegion="polite">
      <Ionicons name="alert-circle-outline" size={22} color={colors.navy} />
      <Text style={{ flexGrow: 1, flexShrink: 1, flexBasis: 160, fontSize: 13, color: colors.navy, lineHeight: 19 }}>{text}</Text>
      <SmallButton label="Yeniden dene" onPress={onRetry} />
    </View>
  );
}

export function Segmented<T extends string>({
  options, value, onChange,
}: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.seg}>
      {options.map((o) => (
        <Pressable accessibilityRole="radio" aria-checked={value === o.id} key={o.id} onPress={() => { if (o.id !== value) tick(); onChange(o.id); }} style={[styles.segItem, value === o.id && styles.segActive]}>
          <Text style={{ fontSize: 13, fontWeight: value === o.id ? '700' : '500', color: value === o.id ? colors.navy : colors.muted }}>
            {o.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

// ParentApp ile aynı açma/kapama düğmesi. `label` zorunlu: yanındaki yazı ayrı durur, adsız anahtar ekran okuyucuda yalnız "açık / kapalı" okunur.
export function Toggle({ value, onChange, disabled, label, testID }: {
  value: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string; testID?: string;
}) {
  return (
    <Pressable
      hitSlop={8}
      onPress={() => { tick(); onChange(!value); }}
      disabled={disabled}
      accessibilityRole="switch"
      aria-checked={value}
      aria-disabled={!!disabled}
      accessibilityLabel={label}
      testID={testID}
      style={{ width: 46, height: 28, borderRadius: 14, backgroundColor: value ? colors.ink : colors.faint, padding: 3, justifyContent: 'center' }}
    >
      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: value ? colors.onInk : colors.white, alignSelf: value ? 'flex-end' : 'flex-start' }} />
    </Pressable>
  );
}

export function DifficultyBadge({ d, coins }: { d: Difficulty; coins: number }) {
  const c = d === 'easy' ? colors.easy : d === 'medium' ? colors.medium : colors.hard;
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={{ fontSize: 11, fontWeight: '600', color: c.fg }}>{difficultyMeta[d].label} · {coins}</Text>
      <View style={styles.coin} />
    </View>
  );
}

export function IconButton({ name, onPress, label, size = 20 }: {
  name: keyof typeof Ionicons.glyphMap; onPress?: (e: GestureResponderEvent) => void; label: string; size?: number;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress && ((e) => { tap(); onPress(e); })} accessibilityLabel={label} hitSlop={8} style={styles.iconBtn}>
      <Ionicons name={name} size={size} color={colors.navy} />
    </Pressable>
  );
}

// Yatay kaydırılan seçim çubuğu (ParentApp "Görev Oluştur" kategori çipleriyle aynı görünüm). Telefonda alt satıra kaymaz.
export function ChipBar<T extends string>({ options, value, onChange, inset = 0 }: {
  options: { id: T; label: string; icon?: keyof typeof Ionicons.glyphMap }[]; value: T; onChange: (v: T) => void;
  inset?: number; // kaydırma alanı ekran kenarına kadar uzanırken ilk/son çipin kenardan boşluğu
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" {...hScrollGuard}
      contentContainerStyle={{ gap: 8, paddingVertical: 4, paddingHorizontal: inset, alignItems: 'center' }}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable key={o.id} onPress={() => { if (o.id !== value) tick(); onChange(o.id); }} accessibilityRole="tab" aria-selected={on}
            style={[styles.chip, on && { ...glass.ink, backgroundColor: colors.navy, borderColor: colors.navy }]}>
            {o.icon && <Ionicons name={o.icon} size={16} color={on ? colors.onInk : colors.navy} />}
            <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '600', color: on ? colors.onInk : colors.navy }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// Küçük düğme (ikincil eylem)
export function SmallButton({ label, onPress, danger, busy }: { label: string; onPress: (e: GestureResponderEvent) => void; danger?: boolean; busy?: boolean }) {
  return (
    <Pressable onPress={(e) => { tap(); onPress(e); }} disabled={busy} hitSlop={6} accessibilityRole="button"
      style={[styles.small, danger && { borderColor: colors.danger }, busy && { opacity: 0.6 }]}>
      <Text style={{ fontSize: 13, fontWeight: '600', color: danger ? colors.danger : colors.navy }}>{label}</Text>
    </Pressable>
  );
}

// Kısa metin + "i": dokununca ayrıntı yerinde açılır (Alert web'de görünmediği için açılır kutu)
export function InfoText({ text, detail, small }: { text: string; detail: string[]; small?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <Text style={[styles.infoText, small && styles.infoSmall]}>{text}</Text>
        <Pressable onPress={() => setOpen((v) => !v)} hitSlop={13} accessibilityRole="button"
          accessibilityLabel={open ? 'Açıklamayı kapat' : 'Nasıl çalışır?'} aria-expanded={open}>
          <Ionicons name={open ? 'information-circle' : 'information-circle-outline'} size={small ? 18 : 22} color={colors.navy} />
        </Pressable>
      </View>
      {open && (
        <View style={styles.infoBox}>
          {detail.map((d) => (
            <View key={d} style={{ flexDirection: 'row', gap: 8 }}>
              {detail.length > 1 && <Text style={styles.infoDetail}>•</Text>}
              <Text style={[styles.infoDetail, { flex: 1 }]}>{d}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

// Onay kutusu satırı: önceden işaretli gelmez; metindeki bağlantılar (InlineLink) kutuyu değiştirmez
// `label`: kutunun ekran okuyucudaki adı (kutu yazıdan ayrı bir düğmedir; adsız kalırsa yalnız "onay kutusu" okunur)
export function CheckRow({ checked, onToggle, children, small, label }: { checked: boolean; onToggle: () => void; children: React.ReactNode; small?: boolean; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: small ? 8 : 10 }}>
      <Pressable onPress={onToggle} hitSlop={12} accessibilityRole="checkbox" aria-checked={checked} accessibilityLabel={label}>
        <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={small ? 18 : 22} color={checked ? colors.navy : colors.muted} />
      </Pressable>
      <Text style={[styles.checkText, small && styles.checkSmall]} onPress={onToggle}>{children}</Text>
    </View>
  );
}

export function InlineLink({ children, onPress }: { children: string; onPress: () => void }) {
  return (
    <Text style={styles.inlineLink} accessibilityRole="link" onPress={(e) => { e?.stopPropagation?.(); onPress(); }}>{children}</Text>
  );
}

export function Empty({ text }: { text: string }) {
  return <Text style={{ fontSize: 13, color: colors.muted, lineHeight: 19, paddingVertical: 8 }}>{text}</Text>;
}

// Ölçüler 30112026 listesinde (Moyo Mercek: 7, "daha ferah") büyüdü: kart içi 20, bölüm başlığı üstte 28, küçük düğme 18 × 10,
// çip 44, simge düğmesi 40, ana düğme 52 (yeni görünüm, 7 Aralık 2026: hap biçiminde, siyah; kartlarda dar gölge).
const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  coin: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.pearl, borderWidth: 1, borderColor: colors.pearlEdge },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...shadow.card },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 18,
    borderRadius: radius.pill, ...glass.control, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line,
  },
  seg: { flexDirection: 'row', flexWrap: 'wrap', ...glass.control, backgroundColor: colors.segTrack, borderRadius: radius.sm, padding: 3 },
  segItem: { flexGrow: 1, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8 },
  segActive: { backgroundColor: colors.card, ...shadow.card },
  small: { borderWidth: 1, borderColor: colors.line, ...glass.control, backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: 18, paddingVertical: 10 },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: 20 },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginTop: 28, marginBottom: 12 },
  inputWrap: {
    // ince çerçeve: beyaz pencerelerde (SheetFrame) alan zeminden ayrılsın
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line,
    paddingHorizontal: 14,
  },
  input: { flex: 1, paddingVertical: 14, fontSize: 15, color: colors.navy },
  cta: { height: 52, borderRadius: 26, ...glass.ink, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  ctaText: { color: colors.onInk, fontSize: 15, fontWeight: '700' },
  second: { ...glass.control, height: 48, borderRadius: 24, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.faint, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  secondText: { color: colors.navy, fontSize: 15, fontWeight: '700' },
  link: { fontSize: 13, fontWeight: '600', color: colors.navy },
  notice: { flexDirection: 'row', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 20, alignItems: 'center', ...glass.card },
  infoText: { flex: 1, fontSize: 14, color: colors.text, lineHeight: 20 },
  infoSmall: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  infoBox: { backgroundColor: colors.bg, borderRadius: radius.sm, padding: 14, gap: 8 },
  infoDetail: { fontSize: 13, color: colors.text, lineHeight: 19 },
  checkText: { flex: 1, fontSize: 13, color: colors.text, lineHeight: 20 },
  checkSmall: { fontSize: 12, lineHeight: 17, color: colors.muted },
  inlineLink: { fontWeight: '700', color: colors.navy, textDecorationLine: 'underline' },
});
