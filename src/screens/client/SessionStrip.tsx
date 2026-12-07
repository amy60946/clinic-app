import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../../theme';
import { stripSummary, shortDay, timeRange, trDay, isOfferLeftover, type StripSummary } from '../../lib/sessionCore';
import { loadLinkSessions, loadRecords, loadOpenRequests, sessionChangesSupported } from '../../lib/sessions';

// "Sıradaki seans" şeridi (30112026 listesi, Moyo Mercek: 5.b, seçenek A): telefon ve iPad görünümünde danışan sayfasının her
// bölümünün üstünde. Seans danışanın verisi değil, bir zaman bilgisi: alt çubukta yer tutmaz, burada görünür; dokununca seans
// listesi alttan açılır. Seans tabloları sunucuda yoksa (eski sunucu) hiç görünmez.
export default function SessionStrip({ linkId, reloadKey, onOpen }: { linkId: string; reloadKey: number; onOpen: () => void }) {
  const [sum, setSum] = useState<StripSummary | null>(null);
  const [asks, setAsks] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const ss = (await loadLinkSessions(linkId)).filter((x) => !isOfferLeftover(x));
        const recs = await loadRecords(ss.filter((x) => x.status === 'done').map((x) => x.id)).catch(() => ({}));
        const s = stripSummary(ss, recs, new Date());
        if (!live) return;
        setSum(s);
        if (s.next && (await sessionChangesSupported())) {
          const r = await loadOpenRequests([s.next.id]).catch(() => []);
          if (live) setAsks(r.length > 0);
        } else if (live) setAsks(false);
      } catch {
        if (live) setSum(null);   // seans tabloları yok ya da okunamadı: şerit görünmez
      }
    })();
    return () => { live = false; };
  }, [linkId, reloadKey]);

  if (!sum) return null;
  // başlık kısa, gün ve saat alt satırda (dar ekranda başlıkta kesiliyordu)
  // aile yeni saat öneriyorsa başlık yalnız bunu söyler (uzun başlıkta "öneriyor" kesiliyordu); seans alt satırda
  const title = asks ? 'Aile yeni saat öneriyor' : sum.next ? 'Sıradaki seans' : 'Planlı seans yok';
  const sub = [sum.next ? `${asks ? 'Sıradaki seans: ' : ''}${shortDay(trDay(sum.next.starts_at))} · ${timeRange(sum.next)}` : '', sum.past ? `${sum.past} yapılan seans` : '',
    sum.due ? `${sum.due} notu bekliyor` : '', !sum.next && !sum.past ? 'Seans planlamak için dokun' : ''].filter(Boolean).join(' · ');
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${title}${sub ? `. ${sub}` : ''}. Seanslar`}
      style={({ pressed }) => [styles.strip, pressed && { opacity: 0.85 }]}>
      <View style={[styles.icon, asks && { backgroundColor: '#FFF3D6' }]}>
        <Ionicons name={asks ? 'time' : 'calendar-outline'} size={18} color={asks ? '#9A6B00' : colors.navy} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={[styles.title, asks && { color: '#7A5600' }]} numberOfLines={1}>{title}</Text>
        {!!sub && <Text style={styles.sub} numberOfLines={2}>{sub}</Text>}
      </View>
      {sum.due > 0 && <View style={styles.dot} />}
      <Ionicons name="chevron-forward" size={18} color={colors.faint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 14 },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.today, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 14.5, fontWeight: '700', color: colors.navy },
  sub: { fontSize: 12.5, color: colors.muted },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#D9A21B' },
});
