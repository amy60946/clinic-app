import { pushSwitch } from '../lib/notificationState';
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { View, Text, FlatList, Pressable, StyleSheet, Alert, Platform } from 'react-native';
import { Toggle } from '../components/Toggle';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, pageBg } from '../theme';
import { IconButton, ReadError } from '../components/ui';
import { useNotifications } from '../lib/notificationsContext';
import { inWorkspace } from '../lib/notificationTap';
import { AppNotification, notificationChildren, pushEnabled, pushPermission, setPushEnabled, subscribePush, pushResult } from '../lib/notifications';
import { coverScreen } from '../lib/errorLog';
import { track, trackCover } from '../lib/track';
import { Modal } from '../components/KeyboardSpace';
import { inColumn, PAGE_EDGES, PageEnd } from '../lib/pageEdges';

const ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  abc_event: 'pulse-outline', clinic_shared: 'person-add-outline', clinic_revoked: 'lock-closed-outline',
  suggestion_decided: 'checkmark-done-outline', team_joined: 'people-outline', client_assigned: 'person-outline', admin_message: 'megaphone-outline',
  invite_claimed: 'person-add-outline', invite_expired: 'time-outline', invite_declined: 'close-circle-outline', invite_child_updated: 'create-outline',
  kvkk_answered: 'document-text-outline', records_kept: 'time-outline',
  nudge: 'bulb-outline',   // hatırlatma ve ipucu (sunucu motoru; ortak akislar.md 25)
  // seans (ortak akislar.md 20, 20.1): dokununca o seans açılır
  session_change_requested: 'time-outline', session_family_cancelled: 'close-circle-outline',
};

// Danışan ekranında birden çok çocuklu bildirim (kardeşler) yalnız bu çocuğun adıyla gösterilir
function titleFor(n: AppNotification, childId?: string, childName?: string) {
  if (!childId || notificationChildren(n).length < 2) return n.title;
  if (n.kind === 'abc_event') return `Yeni davranış kaydı: ${childName || 'bu danışan'}`;
  if (n.kind === 'clinic_shared') return `Yeni paylaşım: ${childName || 'bu danışan'}`;
  return n.title;
}

// Bildirim nereye götürür (danışan sekmesi): ClientScreen'deki sekme kimlikleriyle aynı
export function notificationTab(kind: string): 'suggestions' | 'summary' | 'behaviors' {
  // eski davranış kaydı (abc_event): Davranış Kayıtları bölümü kalktı (10 Kasım 2026), Davranışlar ve Olaylar açılır
  if (kind === 'abc_event') return 'behaviors';
  if (kind === 'suggestion_decided') return 'suggestions';
  if (kind === 'behavior_incident') return 'behaviors';
  return 'summary';
}

export const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'şimdi';
  if (m < 60) return `${m} dk`;
  if (m < 1440) return `${Math.round(m / 60)} sa`;
  const d = Math.round(m / 1440);
  return d < 7 ? `${d} g` : new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
};

// Bildirim kutusu (ParentApp'in Bildirimler ekranıyla aynı düzen). Ana ekrandan açılınca bütün danışanlar;
// danışan ekranından açılınca yalnız o çocuğun bildirimleri (aynı ailenin diğer çocukları dahil edilmez).
export default function NotificationsSheet({ visible, onClose, onOpen, childId, childName, clinicId }: {
  visible: boolean;
  onClose: () => void;
  onOpen: (n: AppNotification) => void;
  childId?: string;
  childName?: string;
  clinicId?: string | null;   // danışan sayfasında: yalnız seçili hesabın bildirimleri (aynı çocuk iki hesapta olabilir)
}) {
  const { items, failed, markRead, remove, reload } = useNotifications();
  const [iosPush, setPush] = useState(true);
  const { enabled, disabled } = pushSwitch(useSyncExternalStore(subscribePush, pushResult));
  const push = Platform.OS === 'ios' ? iosPush : enabled;
  useEffect(() => (visible ? trackCover('notifications', { scope: childId ? 'child' : 'all' }) : undefined), [visible, childId]);
  useEffect(() => (visible ? coverScreen('notifications') : undefined), [visible]);
  // Telefonun izni kapalıysa anahtar açık görünmez
  useEffect(() => {
    if (Platform.OS !== 'ios' || !visible) return;
    Promise.all([pushEnabled(), pushPermission()]).then(([on, p]) => setPush(on && p !== 'denied')).catch(() => {});
  }, [visible]);

  const list = childId ? items.filter((n) => notificationChildren(n).includes(childId) && inWorkspace(n, clinicId)) : items;
  const listUnread = list.filter((n) => !n.readAt).map((n) => n.id);

  const togglePush = async (on: boolean) => {
    setPush(on);
    const r = await setPushEnabled(on);
    if (on && r === 'denied') {
      setPush(false);
      Alert.alert('İzin gerekli', 'Cihazın Ayarlar › Leikki Mercek › Bildirimler bölümünden izin ver, sonra tekrar aç.');
    }
  };

  const open = (n: AppNotification) => {
    if (!n.readAt) markRead([n.id]);
    track('notification.open', { kind: n.kind });
    onOpen(n);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe} edges={PAGE_EDGES}>
        <View style={styles.column}>
          <View style={styles.header}>
            <IconButton name="close" onPress={onClose} label="Kapat" />
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Bildirimler</Text>
              {!!childId && <Text style={styles.cap}>{childName || 'Bu danışan'}</Text>}
            </View>
            <Pressable accessibilityRole="button" onPress={() => markRead(childId ? listUnread : undefined)} disabled={!listUnread.length} hitSlop={8}>
              <Text style={[styles.link, !listUnread.length && { color: colors.faint }]}>Tümü okundu</Text>
            </Pressable>
          </View>

          <View style={styles.line}>
          <View style={styles.setting}>
            <Ionicons name="notifications-outline" size={20} color={colors.ink} />
            <View style={{ flex: 1 }}>
              <Text style={styles.h}>Cihaza bildirim gönder</Text>
              <Text style={styles.cap}>{
                disabled
                  ? Platform.OS === 'web'
                    ? 'Bu tarayıcıda anlık bildirim yok. Bildirimler uygulamadaki zilde görünür.'
                    : 'Anlık bildirimler şu anda kullanılamıyor. Bildirimler uygulamadaki zilde görünür.'
                  : 'Kapalıyken bildirimler yalnız burada görünür.'
              }</Text>
            </View>
            <Toggle value={push} disabled={disabled} onValueChange={togglePush} trackColor={{ true: colors.ink }} accessibilityLabel="Cihaza bildirim gönder" />
          </View>
          </View>

          <FlatList keyboardShouldPersistTaps="handled"
            data={list}
            keyExtractor={(n) => String(n.id)}
            contentContainerStyle={{ paddingVertical: 20, gap: 12, flexGrow: 1 }}
            ListFooterComponent={PageEnd}
            ListEmptyComponent={<View style={styles.line}>{failed ? <ReadError text="Bildirimler okunamadı. Bağlantını kontrol edip yeniden dene." onRetry={() => { reload(); }} /> :
              <Text style={styles.empty}>
                {childId ? `${childName || 'Bu danışan'} için henüz bildirim yok.` : 'Henüz bildirim yok. Aile yeni bir çocuk paylaştığında, davranış kaydı girdiğinde ya da önerine karar verdiğinde burada görünür.'}
              </Text>}</View>
            }
            renderItem={({ item: n }) => (
              <View style={styles.line}>
              <Pressable accessibilityRole="button" onPress={() => open(n)} onLongPress={() => remove(n.id)} style={[styles.row, !n.readAt && styles.unread]}
                accessibilityHint="Dokununca ilgili sayfa açılır, uzun basınca silinir">
                <Ionicons name={ICON[n.kind] ?? 'notifications-outline'} size={20} color={colors.ink} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.h, !n.readAt && { fontWeight: '700' }]}>{titleFor(n, childId, childName)}</Text>
                  {!!n.body && <Text style={styles.cap}>{n.body}</Text>}
                </View>
                <Text style={styles.cap}>{ago(n.createdAt)}</Text>
                {!n.readAt && <View style={styles.dot} />}
                <Ionicons name="chevron-forward" size={16} color={colors.faint} />
              </Pressable>
              </View>
            )}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, ...pageBg },
  column: { flex: 1 },
  line: { ...inColumn(760), paddingHorizontal: 20 },
  header: { ...inColumn(760), flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  title: { fontSize: 17, fontWeight: '700', color: colors.ink },
  link: { fontSize: 13, fontWeight: '600', color: colors.ink },
  setting: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: colors.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: colors.card },
  unread: { backgroundColor: colors.inset },
  h: { fontSize: 14, fontWeight: '600', color: colors.ink },
  cap: { fontSize: 12, color: colors.muted, marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gold },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 40, lineHeight: 20, paddingHorizontal: 20 },
});
