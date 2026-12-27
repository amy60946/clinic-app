// Hesap seçici ve ekibe katılma istekleri (ortak akislar.md 21). Kullanıcıya görünen ad "hesap" (kullanıcı kararı 5 Kasım 2026):
// "Bireysel hesap" (kendi danışanları) + "Ekip hesabı" (kliniğin ekibine kabul edilince sistem açar; klinik adı klinikten gelir,
// altında uzmanın adı). Burada klinik kurulmaz ve ad verilmez (kendi kliniği: Hesap › Klinik ve ekip › "Kendi kliniğini kur").
// 7 Aralık 2026'dan beri Hesap › profil kartındaki düğmeden açılır (çekmece ve web paneli yalnız gösterir).
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, Alert, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, glass } from '../theme';
import { Card, SmallButton, InfoText, ReadError } from '../components/ui';
import BottomSheet from '../components/BottomSheet';
import {
  ClinicianMe, Workspace, MyRequest, listWorkspaces, openPersonalWorkspace, myTeamRequests, respondTeamRequest,
} from '../lib/clinic';
import { useWorkspace } from '../lib/workspace';
import { useNotifications } from '../lib/notificationsContext';
import { track } from '../lib/track';
import { errorText } from '../lib/errors';
import { useOnce } from '../lib/once';
import { upperTr } from '../lib/trCase';

export const PERSONAL_LABEL = 'Bireysel hesap';
export const TEAM_LABEL = 'Ekip hesabı';

const roleText = (w: Workspace) => (w.role === 'owner' ? `Sahip · ${w.members} uzman` : `Ekip üyesi · ${w.members} uzman`);

const initialsOf = (name: string) =>
  upperTr(name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('')) || '?';

// Hesap seçici (yeni görünüm, 7 Aralık 2026): Hesap › profil kartındaki düğmeden alttan açılır. Seçili hesapta onay işareti.
// visible false iken hiçbir şey çizilmez (BottomSheet açıkken bağlanır, kapanınca çıkar).
export function WorkspaceSheet({ visible, me, onClose }: { visible: boolean; me: ClinicianMe; onClose: () => void }) {
  if (!visible) return null;
  return <WorkspaceSheetBody me={me} onClose={onClose} />;
}

function WorkspaceSheetBody({ me, onClose }: { me: ClinicianMe; onClose: () => void }) {
  const { switchTo } = useWorkspace();
  const [list, setList] = useState<Workspace[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [lost, setLost] = useState(false);
  const read = useCallback(() => { setLost(false); listWorkspaces().then(setList).catch(() => setLost(true)); }, []);
  useEffect(read, [read]);
  const go = (w: Workspace) => {
    onClose();
    if (w.clinic_id === me.clinic_id) return;
    track('workspace.switch', { personal: w.personal });
    switchTo(w.clinic_id);
  };
  const openPersonal = async () => {
    setBusy(true);
    try {
      const id = await openPersonalWorkspace();
      track('workspace.create', { kind: 'personal' });
      onClose();
      switchTo(id);
    } catch (e) { Alert.alert('Açılamadı', errorText(e)); } finally { setBusy(false); }
  };
  const personal = list?.filter((w) => w.personal) ?? [];
  const teams = list?.filter((w) => !w.personal) ?? [];
  const item = (w: Workspace) => {
    const on = w.clinic_id === me.clinic_id;
    const title = w.personal ? me.name : w.name;
    const sub = [w.personal ? 'Kendi danışanların' : roleText(w), !w.access && 'üyelik etkin değil'].filter(Boolean).join(' · ');
    return (
      <Pressable key={w.clinic_id} onPress={() => go(w)} accessibilityRole="radio" aria-checked={on}
        accessibilityLabel={`${w.personal ? PERSONAL_LABEL : TEAM_LABEL}: ${title}. ${sub}`}
        style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.inset }]}>
        {w.personal
          ? <View style={[styles.avatar, { borderRadius: 20 }]}><Text style={styles.avatarText}>{initialsOf(me.name)}</Text></View>
          : <View style={styles.avatar}><Ionicons name="business-outline" size={20} color={colors.ink} /></View>}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.itemTitle} numberOfLines={2}>{title}</Text>
          <Text style={styles.itemSub} numberOfLines={2}>{sub}</Text>
        </View>
        {on && <Ionicons name="checkmark" size={24} color={colors.ink} />}
      </Pressable>
    );
  };
  return (
    <BottomSheet title="Hesap" onClose={onClose} maxWidth={640} testID="account-sheet">
      <View style={{ paddingBottom: 8 }}>
        {lost ? <ReadError text="Hesapların okunamadı. Bağlantını kontrol edip yeniden dene." onRetry={read} /> : list === null ? <ActivityIndicator color={colors.ink} style={{ marginVertical: 24 }} /> : (
          <>
            <Text style={styles.label}>{PERSONAL_LABEL}</Text>
            {personal.map(item)}
            {!personal.length && (
              <Pressable onPress={openPersonal} disabled={busy} accessibilityRole="button"
                style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.inset }]}>
                <View style={[styles.avatar, { borderRadius: 20 }]}>
                  {busy ? <ActivityIndicator color={colors.ink} size="small" /> : <Ionicons name="add" size={22} color={colors.ink} />}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.itemTitle}>Bireysel hesabını aç</Text>
                  <Text style={styles.itemSub}>Kendi adına çalıştığın aileler için; kliniklerden ayrı.</Text>
                </View>
              </Pressable>
            )}
            <Text style={[styles.label, { marginTop: 16 }]}>{TEAM_LABEL}</Text>
            {teams.map(item)}
            {!teams.length && (
              <View style={[styles.item, { alignItems: 'flex-start' }]}>
                <View style={[styles.avatar, styles.avatarEmpty]}><Ionicons name="business-outline" size={20} color={colors.muted} /></View>
                <View style={{ flex: 1, minWidth: 0, paddingTop: 10 }}>
                  <InfoText small text="Henüz klinik daveti yok"
                    detail={['Bir kliniğin davetini kabul ettiğinde hesap burada görünür; o kliniğin danışanlarıyla buradan çalışırsın. Klinik seni Hesap sayfasındaki kişisel kodunla davet eder.']} />
                </View>
              </View>
            )}
            <Text style={[styles.itemSub, { marginTop: 12, fontSize: 13 }]}>Danışanlar, davetler, notlar ve seanslar seçili hesaba aittir; hesaplar birbirini görmez.</Text>
          </>
        )}
      </View>
    </BottomSheet>
  );
}

// Ana ekranda üstte: bekleyen ekibe katılma istekleri
export function TeamRequestsCard({ me, reloadKey, onAccepted }: { me: ClinicianMe; reloadKey: number; onAccepted: (r: MyRequest) => void }) {
  const [list, setList] = useState<MyRequest[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const { items, markRead } = useNotifications();
  const once = useOnce();
  const [lost, setLost] = useState(false);
  const read = useCallback(() => {
    setLost(false);
    if (me.requests) myTeamRequests().then(setList).catch(() => setLost(true)); else setList([]);
  }, [me.requests]);
  useEffect(read, [read, reloadKey]);
  if (lost && !list.length) return <View style={{ marginBottom: 12 }}><ReadError text="Bekleyen ekip davetin okunamadı." onRetry={read} /></View>;
  if (!list.length) return null;
  const answer = (r: MyRequest, accept: boolean) => once(r.id, async () => {
    setBusy(r.id);
    try {
      const out = await respondTeamRequest(r.id, accept);
      track('team.respond', { accept });
      if (out.error === 'seat_full') Alert.alert('Kliniğin koltukları dolu', 'Klinik sahibine haber ver; koltuk açılınca isteği yeniden göndersin.');
      else if (out.error) Alert.alert('İstek artık geçerli değil');
      setList((l) => l.filter((x) => x.id !== r.id));
      const seen = items.filter((n) => n.kind === 'team_request' && !n.readAt && n.data?.request_id === r.id).map((n) => n.id);
      if (seen.length) markRead(seen);
      if (accept && out.status === 'accepted') onAccepted(r);
    } catch (e) { Alert.alert('Yanıtlanamadı', errorText(e)); } finally { setBusy(null); }
  });
  return (
    <View style={{ gap: 8, marginTop: 12 }}>
      {list.map((r) => (
        <Card key={r.id} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <Ionicons name="people-outline" size={20} color={colors.ink} />
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>{`${r.clinic} seni ekibine eklemek istiyor`}</Text>
              {!!r.by && <Text style={styles.small}>{`Gönderen: ${r.by}${r.by_title ? ` (${r.by_title})` : ''}`}</Text>}
              <Text style={styles.small}>{`Ekipte ${r.members} uzman`}</Text>
            </View>
          </View>
          <Text style={styles.small}>Kabul edersen bu kliniğin danışanları ayrı bir ekip hesabında açılır; bireysel hesabın ayrı kalır.</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable onPress={() => answer(r, true)} disabled={busy === r.id} accessibilityRole="button"
              style={({ pressed }) => [styles.primary, (pressed || busy === r.id) && { opacity: 0.8 }]}>
              {busy === r.id ? <ActivityIndicator color={colors.onInk} size="small" /> : <Text style={styles.primaryText}>Kabul et</Text>}
            </Pressable>
            <SmallButton label="Reddet" busy={busy === r.id} onPress={() => answer(r, false)} />
          </View>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginTop: 4, marginBottom: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 8, paddingHorizontal: 4, borderRadius: 12 },
  avatar: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.inset, alignItems: 'center', justifyContent: 'center' },
  avatarEmpty: { backgroundColor: 'transparent', borderWidth: 1, borderStyle: 'dashed', borderColor: colors.faint },
  avatarText: { fontSize: 14, fontWeight: '600', color: colors.text },
  itemTitle: { fontSize: 16, fontWeight: '600', color: colors.text, lineHeight: 22 },
  itemSub: { fontSize: 14, color: colors.muted, lineHeight: 18 },
  small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  primary: { ...glass.ink, backgroundColor: colors.ink, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 8, minWidth: 96, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: colors.onInk, fontSize: 13, fontWeight: '700' },
});
