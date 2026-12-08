import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Alert, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../../theme';
import { Card, Label, Cta, SmallButton, InfoText } from '../../components/ui';
import { ClinicianMe, Member } from '../../lib/clinic';
import { FamilyInvite, InviteStats, STATUS_TEXT, INVITE_HELP, loadInviteList, inviteStats, revokeInvite, leftText, ageGroupLabel } from '../../lib/invites';
import { useCached } from '../../lib/cached';
import { useNotifications } from '../../lib/notificationsContext';
import InviteSheet, { SheetInvite, PLAN_IN_INVITE } from './InviteSheet';
import { errorText } from '../../lib/errors';
import { FAMILY_LIMIT_TEXT, PRO, FAMILY_LIMIT_TITLE, FAMILY_FULL_TEXT } from '../../lib/billing';
import { track } from '../../lib/track';

// "Aileyi davet et" (e-postayla) + davetlerim (durum, e-posta durumu, yeniden gönder, iptal) + sahip için ekip istatistiği (ortak akislar.md 10).
// 30 Kasım 2026 (Moyo Mercek: 16): ana ekranda yalnız davet kartı (part="invite"); Davetlerim listesi ve ekip istatistiği Ayarlar'da (part="list").
// Moyo Mercek: 3: satırda e-posta yerine uzmanın yazdığı ebeveyn adı; e-posta yalnız davetin kendi penceresinde.
const TONE: Record<string, { bg: string; fg: string }> = {
  sent: { bg: colors.inset, fg: colors.ink },
  opened: { bg: colors.inset, fg: colors.ink },
  claimed: { bg: colors.amberBg, fg: colors.amber },
  shared: { bg: colors.okBg, fg: colors.ok },
  expired: { bg: colors.inset, fg: colors.muted },
  revoked: { bg: colors.inset, fg: colors.muted },
  declined: { bg: colors.dangerBg, fg: colors.danger },
};

let lastOpenKey = 0;

export default function InvitesCard({ me, team, part, reloadKey, openKey, openCode, onChanged, onCount, onItems, onInviteSent, onOpenList, canInvite = true, onPremium, compact }: {
  me: ClinicianMe; team: Member[]; reloadKey?: number; openKey?: number; onChanged: () => void;
  compact?: boolean;   // Moyo Mercek: 8 (30112026): kart yok; davet başlıktaki yuvarlak düğmeden (openKey), burada yalnız bekleyen davet satırı
  part: 'invite' | 'list';         // invite: ana ekrandaki davet kartı · list: Ayarlar'daki Davetlerim
  onOpenList?: () => void;         // davet kartındaki "Davetlerim" bağlantısı (Ayarlar'ı açar)
  canInvite?: boolean;             // ücretsiz planın aile sınırı dolduysa false (clinic_plan_status; Moyo Mercek 17)
  onPremium?: () => void;          // sınırdan sonraki aile: üyelik ekranı
  onCount?: (n: number) => void;   // ana ekrandaki "Başlarken": ilk davet gönderildi mi
  openCode?: string | null;        // openKey ile birlikte: yeni davet yerine bu (açık) davetin penceresi ("süresi doluyor" hatırlatması)
  onItems?: (list: FamilyInvite[] | null) => void;   // yüklenen liste (hatırlatma planı aynı listeyi kullanır, yeniden okumaz)
  onInviteSent?: () => void;       // yeni davet gönderildi ve pencere kapandı (bildirim izni açıklaması)
}) {
  // Önce eldeki liste, arkada yenileme ("Moyo Mercek: G2"): ana ekrana dönünce kart beklemeden çizilir; ana ekranın hatırlatma
  // planı aynı okumayı kullanır. undefined: henüz okunmadı · null: sunucuda yok ya da okunamadı (eski davranış)
  const inv = useCached<FamilyInvite[] | null>('invites', loadInviteList);
  const items: FamilyInvite[] | null | undefined = inv.data !== undefined ? inv.data : inv.error ? null : undefined;
  // ekip istatistiği yalnız Davetlerim'de görünür; liste ile birlikte istenir (önce listeden sonra okunuyordu)
  const st = useCached<InviteStats[]>(part === 'list' ? 'invite-stats' : null, () => inviteStats(30));
  const stats = items ? st.data ?? [] : [];
  const [sheet, setSheet] = useState<{ open: boolean; existing?: SheetInvite | null }>({ open: false });
  const [all, setAll] = useState(false);
  const owner = me.role === 'owner';
  // dışarıdan aç (karşılama anketi, "Başlarken", örnek aile turu). Her istek bir kez: kart yeniden yüklenince
  // (danışandan ana ekrana dönüş) aynı anahtarla pencere tekrar açılmaz
  const [wantCode, setWantCode] = useState<string | null>(null);
  const sent = useRef(false);
  useEffect(() => {
    if (!openKey || openKey <= lastOpenKey) return;
    lastOpenKey = openKey;
    if (openCode) setWantCode(openCode);   // liste yüklenince o davet aranır
    else setSheet({ open: true, existing: null });
  }, [openKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const reloadList = inv.reload, reloadStats = st.reload;
  const load = useCallback(async () => { await Promise.all([reloadList(), reloadStats()]); }, [reloadList, reloadStats]);
  // açılışta okumayı useCached yapar; reloadKey değişince (davet bildirimi) yeniden
  const firstKey = useRef(reloadKey);
  useEffect(() => { if (reloadKey !== firstKey.current) { firstKey.current = reloadKey; load(); } }, [reloadKey, load]);
  useEffect(() => {
    if (items === undefined) return;
    onItems?.(items);
    if (items) onCount?.(items.length);
  }, [items]); // eslint-disable-line react-hooks/exhaustive-deps
  // davet bildirimi gelince (aile kabul etti / reddetti / süre doldu) liste yenilenir; kalan süre dakikada bir güncellenir
  const { items: notes } = useNotifications();
  const lastInviteNote = notes.find((n) => n.kind.startsWith('invite_'))?.id;
  const seenNote = useRef(lastInviteNote);
  useEffect(() => {
    if (lastInviteNote === seenNote.current) return;   // açılışta değil, yeni bildirimde
    seenNote.current = lastInviteNote;
    load();
  }, [lastInviteNote, load]);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60_000); return () => clearInterval(t); }, []);
  // "süresi doluyor" hatırlatmasına dokunuldu: davet hâlâ açıksa onun penceresi (yeniden gönder), değilse yeni davet
  useEffect(() => {
    if (!wantCode || items === undefined) return;
    const i = items?.find((x) => x.code === wantCode && (x.status === 'sent' || x.status === 'opened'));
    setWantCode(null);
    setSheet({ open: true, existing: i ? sheetOf(i) : null });
  }, [wantCode, items]);

  const revoke = (i: FamilyInvite) => Alert.alert('Davet iptal edilsin mi?', 'Bağlantı ve kod çalışmaz; davete eklediğin taslak plan silinir.', [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'İptal et', style: 'destructive', onPress: () => revokeInvite(i.code).then(load).catch((e) => Alert.alert('İptal edilemedi', errorText(e))) },
  ]);

  const shown = items ? (all ? items : items.slice(0, 4)) : [];
  const mine = stats.find((s) => s.clinician_id === me.id);
  const waiting = items ? items.filter((i) => ['sent', 'opened', 'claimed'].includes(i.status)).length : 0;
  return (
    <>
      {part === 'invite' && compact && waiting > 0 && !!onOpenList && (
        <Pressable onPress={onOpenList} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Davetlerim: ${waiting} yanıt bekliyor`}
          style={({ pressed }) => [styles.waitRow, pressed && { opacity: 0.7 }]}>
          <Ionicons name="mail-outline" size={15} color={colors.muted} />
          <Text style={[styles.small, { flex: 1 }]}>{`${waiting} davet yanıt bekliyor`}</Text>
          <Ionicons name="chevron-forward" size={15} color={colors.faint} />
        </Pressable>
      )}
      {part === 'invite' && !compact && (
        <>
          <Label>Aileyi davet et</Label>
          <Card style={{ gap: 12 }}>
            <InfoText text="Aileye e-postayla davet gönder; ebeveyn onaylayınca çocuk danışan listene eklenir." detail={INVITE_HELP} />
            <Cta label="Aileyi davet et" onPress={() => {
              if (canInvite || !onPremium) return setSheet({ open: true, existing: null });
              track('plan.family_limit', { from: 'card' });
              Alert.alert(FAMILY_LIMIT_TITLE, FAMILY_LIMIT_TEXT, [{ text: 'Vazgeç', style: 'cancel' }, { text: `${PRO.acc} gör`, onPress: onPremium }]);
            }} />
            {!canInvite && <Text style={styles.small}>{FAMILY_FULL_TEXT}</Text>}
            {!!items && items.length > 0 && !!onOpenList && (
              <Pressable onPress={onOpenList} hitSlop={8} accessibilityRole="button" style={{ alignSelf: 'flex-start' }}>
                <Text style={styles.link}>{waiting > 0 ? `Davetlerim · ${waiting} yanıt bekliyor` : 'Davetlerim'}</Text>
              </Pressable>
            )}
          </Card>
        </>
      )}

      {part === 'list' && (
        <Text style={styles.section}>{items && items.length > 0 ? `Davetlerim (${items.length})` : 'Davetlerim'}</Text>
      )}
      {part === 'list' && !!items && items.length === 0 && (
        <Card><Text style={styles.small}>Henüz davet göndermedin. Yeni davet: Danışanlar › Aileyi davet et.</Text></Card>
      )}
      {part === 'list' && mine && mine.sent > 0 && (
        <Text style={[styles.small, { marginBottom: 8 }]}>Son 30 gün: {mine.sent} davet · {mine.claimed} kayıt · {mine.shared} paylaşım{mine.expired ? ` · ${mine.expired} kullanılmadı` : ''}</Text>
      )}
      {part === 'list' && !!items && items.length > 0 && (
        <>
          <View style={{ gap: 8 }}>
            {shown.map((i) => {
              const open = ['sent', 'opened', 'claimed'].includes(i.status);
              const tone = TONE[i.status] ?? TONE.sent;
              const child = [i.child_name, ageGroupLabel(i.child_age_group)].filter(Boolean).join(', ');
              // ad yazılmamış eski davet: çocuğun adı varsa o, yoksa gönderildiği gün (e-posta listede gösterilmez)
              const who = [i.parent_name || (child ? '' : `Adsız davet · ${sentDay(i.created_at)}`), child].filter(Boolean).join(' · ');
              const sheet = sheetOf(i);
              return (
                <Card key={i.code} style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={[styles.title, { flex: 1 }]} numberOfLines={1}>{who}</Text>
                    <View style={[styles.chip, { backgroundColor: tone.bg }]}><Text style={[styles.chipText, { color: tone.fg }]}>{STATUS_TEXT[i.status]}</Text></View>
                  </View>
                  <Text style={styles.small}>
                    {i.code}
                    {i.status === 'sent' || i.status === 'opened' ? ` · ${leftText(i.expires_at)}` : ''}
                    {owner && i.clinician_id !== me.id ? ` · ${i.clinician}` : ''}
                    {i.email_status === 'sent' ? ' · e-posta gönderildi' : i.email_status === 'failed' ? ' · e-posta gönderilemedi' : i.channel ? ` · ${CH[i.channel] ?? i.channel}` : ''}
                    {i.has_plan ? ' · plan hazır' : ''}
                  </Text>
                  {open && (
                    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                      {i.status !== 'claimed' && (
                        <SmallButton label={PLAN_IN_INVITE ? 'Yeniden gönder / plan' : 'Yeniden gönder'} onPress={() => setSheet({ open: true, existing: sheet })} />
                      )}
                      {PLAN_IN_INVITE && i.status === 'claimed' && (
                        <SmallButton label="Plan" onPress={() => setSheet({ open: true, existing: sheet })} />
                      )}
                      <SmallButton label="İptal" danger onPress={() => revoke(i)} />
                    </View>
                  )}
                  {i.status === 'claimed' && <Text style={styles.small}>Ebeveyn kayıt oldu; çocuğunu paylaşınca danışan listende görünür.</Text>}
                </Card>
              );
            })}
          </View>
          {items.length > 4 && (
            <Pressable onPress={() => setAll((v) => !v)} hitSlop={8} style={{ marginTop: 8, alignSelf: 'flex-start' }}>
              <Text style={styles.link}>{all ? 'Daha az göster' : `Tümünü göster (${items.length})`}</Text>
            </Pressable>
          )}
        </>
      )}

      {part === 'list' && owner && team.length > 1 && stats.length > 0 && (
        <>
          <Label>Ekibin davetleri (son 30 gün)</Label>
          <Card style={{ gap: 8 }}>
            {stats.map((s) => (
              <View key={s.clinician_id} style={styles.statRow}>
                <Text style={[styles.body, { flexGrow: 1, minWidth: 140 }]} numberOfLines={1}>{s.clinician || 'Adsız'}</Text>
                <Text style={styles.small}>{s.sent} davet · {s.claimed} kayıt · {s.shared} paylaşım · {s.expired} kullanılmadı</Text>
              </View>
            ))}
          </Card>
        </>
      )}

      <InviteSheet visible={sheet.open} existing={sheet.existing} onPremium={onPremium} clinicId={me.clinic_id} clinicianName={[me.name, me.title].filter(Boolean).join(', ')}
        workspaceName={(me.workspaces ?? 1) > 1 ? (me.personal ? 'bireysel hesabın' : me.clinic) : undefined}
        blocked={me.role === 'member' && me.members_can_invite === false}
        onSent={() => { sent.current = true; }}
        onClose={() => {
          setSheet({ open: false }); load(); onChanged();
          if (sent.current) { sent.current = false; onInviteSent?.(); }
        }} />
    </>
  );
}

const sheetOf = (i: FamilyInvite): SheetInvite => ({
  code: i.code, token: i.token, expires_at: i.expires_at, parent_name: i.parent_name, parent_email: i.parent_email,
  child_name: i.child_name, child_age_group: i.child_age_group, email_status: i.email_status,
});

const sentDay = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) : '');

const CH: Record<string, string> = { whatsapp: 'WhatsApp', email: 'e-posta', sms: 'SMS', copy: 'kopyalandı', other: 'paylaşıldı' };

const styles = StyleSheet.create({
  waitRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14, minHeight: 40, marginBottom: 10 },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  section: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: 28, marginBottom: 8 },
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  link: { fontSize: 13, fontWeight: '600', color: colors.ink },
  chip: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { fontSize: 12, fontWeight: '700' },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
});
