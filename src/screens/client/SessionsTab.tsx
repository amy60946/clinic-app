import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Notice, SmallButton } from '../../components/ui';
import type { Client, Member } from '../../lib/clinic';
import { observations, addDays } from '../../lib/metrics';
import {
  DEFAULT_SETTINGS, KIND_LABEL, STATUS_META, RESPONSE_LABEL, attendance, hasNote, isOfferLeftover, splitThisMonth, shortDay, trDay, timeRange,
  type Session, type SessionRecord, type SessionSettings, feeText } from '../../lib/sessionCore';
import { SessionsNotInstalled, loadOpenRequests } from '../../lib/sessions';
import { useCached } from '../../lib/cached';
import { dataFrom, linkSessionsKey, loadLinkSessionsFull, SESSION_STATIC_KEY, loadSessionStatic, type LinkSessions, type SessionStatic } from '../../lib/clientCache';

const NO_RECORDS: Record<string, SessionRecord> = {};
import SessionSheet, { type SessionPreset } from '../calendar/SessionSheet';
import SessionDetailSheet from '../calendar/SessionDetailSheet';
import { StatusChip, s } from '../calendar/parts';
import type { ClientCtx, Tab } from './ClientScreen';
import { errorText, NOT_READY } from '../../lib/errors';
import { byText } from '../../lib/trCase';

// Danışan › Seanslar (ortak akislar.md 20, 5): iki sayaç (seans yapıldı / yapılmadı), son 10 hafta, her seansın ara döneminde evden gelenler.
// Paket, bekleme listesi ve geç iptal yok (kullanıcı kararı 23 Kasım 2026).
export default function SessionsTab({ client, me, data, today, team, clients, onOpenTab }: ClientCtx & {
  team: Member[]; clients: Client[]; onOpenTab: (t: Tab) => void;
}) {
  // Seanslar ("Sıradaki seans" şeridiyle ortak) ve takvim ayarları bellekte ("Moyo Mercek: G2"): pencere yeniden açılınca liste
  // beklemeden görünür, yenisi arkada okunur
  const linked = useCached<LinkSessions>(linkSessionsKey(client.link_id), () => loadLinkSessionsFull(client.link_id));
  const fixed = useCached<SessionStatic>(SESSION_STATIC_KEY, loadSessionStatic);
  const sessions: Session[] | null = linked.data && fixed.data ? linked.data.sessions : null;
  const records = linked.data?.records ?? NO_RECORDS;
  const settings: SessionSettings = fixed.data?.settings ?? DEFAULT_SETTINGS;
  const missing = !linked.data && (linked.error instanceof SessionsNotInstalled || fixed.error instanceof SessionsNotInstalled);
  const [form, setForm] = useState<{ editing?: Session | null; preset?: SessionPreset | null } | null>(null);
  const [detail, setDetail] = useState<Session | null>(null);
  const [open, setOpen] = useState<{ up?: boolean; past?: boolean }>({});
  const [more, setMore] = useState(false);   // yaklaşanlarda bu aydan sonrakiler
  const now = new Date();

  const reloadLinked = linked.reload, reloadFixed = fixed.reload;
  const load = useCallback(async () => { await Promise.all([reloadLinked(), reloadFixed()]); }, [reloadLinked, reloadFixed]);
  // okunamadıysa (tablolar var ama hata) eskisi gibi uyarı; her hata bir kez
  const failure = [linked.error, fixed.error].find((e) => e && !(e instanceof SessionsNotInstalled)) ?? null;
  useEffect(() => { if (failure) Alert.alert('Yüklenemedi', errorText(failure)); }, [failure]);

  const att = useMemo(() => (sessions ? attendance(sessions, now) : null), [sessions]); // eslint-disable-line react-hooks/exhaustive-deps
  // her yapılan seansın ara dönemi: önceki yapılandan bu seansa kadar rutin oranı ve davranış kaydı sayısı
  const rows = useMemo(() => {
    if (!sessions) return [];
    const asc = [...sessions].sort((a, b) => byText(a.starts_at, b.starts_at));
    let prevDone: string | null = null;
    return asc.map((x) => {
      const d = trDay(x.starts_at);
      const from = prevDone ?? addDays(d, -14), to = addDays(d, -1);
      const o = Date.parse(x.starts_at) <= now.getTime() && to >= from && from >= dataFrom(trDay(now.toISOString())) ? observations(data.tasks, data.completions, from, to) : null;
      const abc = data.abc.filter((e) => { const z = trDay(e.occurred_at); return z >= from && z <= to; }).length;
      if (x.status === 'done') prevDone = d;
      // verisi okunmamış eski aralıkta oran yazılmaz ("%0" değil)
      return { x, rate: o?.rate ?? null, abc: o ? abc : null };
    }).reverse();
  }, [sessions, data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ailenin yanıt bekleyen saat önerileri: satırda işaretlenir (önce yalnız seans açılınca görünüyordu)
  const [asked, setAsked] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    let on = true;
    const ids = (sessions ?? []).filter((x) => Date.parse(x.starts_at) > Date.now()).map((x) => x.id);
    loadOpenRequests(ids).then((q) => { if (on) setAsked(new Set(q.map((r) => r.session_id))); }).catch(() => {});
    return () => { on = false; };
  }, [sessions]);

  const upcoming = rows.filter((r) => Date.parse(r.x.starts_at) > now.getTime()).reverse();
  const past = rows.filter((r) => Date.parse(r.x.starts_at) <= now.getTime()).slice(0, 30);
  const dayOf = (r: (typeof rows)[number]) => `${shortDay(trDay(r.x.starts_at))}, ${timeRange(r.x)}`;
  // yaklaşanlarda önce bu ayın seansları; kalanı "Dahasını göster (n)" (kullanıcı geri bildirimi 7 Aralık 2026)
  const upSplit = splitThisMonth(upcoming, (r) => r.x.starts_at, now, (r) => asked.has(r.x.id));
  const groups = [
    { key: 'up' as const, title: 'Yaklaşan seanslar', list: upcoming, hint: upcoming.length ? `Sıradaki: ${dayOf(upcoming[0])}` : '' },
    { key: 'past' as const, title: 'Geçmiş seanslar', list: past, hint: past.length ? `Son: ${dayOf(past[0])}` : '' },
  ].filter((g) => g.list.length);

  if (missing) return <Notice icon="alert-circle-outline" text={NOT_READY} />;
  if (!sessions || !att) return <ActivityIndicator color={colors.ink} style={{ marginTop: 30 }} />;

  return (
    <View style={{ gap: 12, marginTop: 6 }}>
      <View style={[s.row, { flexWrap: 'wrap', gap: 8 }]}>
        <Tile n={String(att.done)} t="Seans yapıldı" />
        <Tile n={String(att.missed)} t="Seans yapılmadı" />
      </View>
      {/* "Sonraki seansı aç" kalktı (7 Aralık 2026): en yakın seans "Yaklaşan seanslar"ın ilk satırı */}
      <View style={[s.row, { flexWrap: 'wrap' }]}>
        <SmallButton label="+ Seans" onPress={() => setForm({ preset: { link_id: client.link_id } })} />
      </View>

      {rows.length === 0 && <View style={s.card}><Text style={s.small}>Henüz seans yok. "+ Seans" ile ilk seansı planla.</Text></View>}
      {/* Yaklaşan ve geçmiş seanslar açılır kapanır iki başlık altında (kullanıcı geri bildirimi 2 Aralık 2026, Moyo Mercek geri bildirim 6).
          Yaklaşan açık gelir; geçmiş, yaklaşan seans yoksa açık gelir. Kapalı başlıkta sayı ve en yakın seansın günü yazar. */}
      {groups.map((g) => {
        const isOpen = open[g.key] ?? (g.key === 'up' || !upcoming.length);
        return (
          <View key={g.key} style={[s.card, { paddingVertical: 0, gap: 0, paddingBottom: isOpen ? 8 : 0 }]}>
            <Pressable onPress={() => setOpen((o) => ({ ...o, [g.key]: !isOpen }))} accessibilityRole="button" aria-expanded={isOpen}
              accessibilityLabel={`${g.title}, ${g.list.length} seans`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[s.body, { fontWeight: '700', color: colors.text }]}>{g.title} <Text style={{ fontWeight: '500', color: colors.muted }}>· {g.list.length}</Text></Text>
                {!isOpen && <Text style={s.small} numberOfLines={1}>{g.hint}</Text>}
              </View>
              <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
            </Pressable>
        {isOpen && (g.key === 'up' && !more ? upSplit.shown : g.list).map(({ x, rate, abc }) => (
          <Pressable accessibilityRole="button" key={x.id} onPress={() => setDetail(x)} style={[s.row, { paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.line, alignItems: 'flex-start' }]}>
            {/* 375 px telefonda 128 + 140 + durum çipi ekrandan taşıyordu (5 Kasım 2026) */}
            <View style={{ width: 100 }}>
              <Text style={[s.body, { fontWeight: '600' }]}>{shortDay(trDay(x.starts_at))}</Text>
              <Text style={s.small}>{timeRange(x)}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'baseline' }}>
                <Text style={[s.body, { flexShrink: 1 }]} numberOfLines={1}>{KIND_LABEL[x.kind]}</Text>
                {!!feeText(x.fee) && <Text style={[s.body, { flexShrink: 0 }]}>{feeText(x.fee)}</Text>}
              </View>
              {asked.has(x.id) && <Text style={[s.small, { color: colors.amber, fontWeight: '600' }]}>Aile yeni saat öneriyor</Text>}
              <Text style={s.small}>
                {[x.status === 'done' && (hasNote(records[x.id]) ? 'Not yazıldı' : 'Not yok'), x.family_response && x.status === 'planned' && !asked.has(x.id) && RESPONSE_LABEL[x.family_response],
                  rate !== null && `arada evde: rutin\u00a0%${rate}`, abc !== null && `${abc}\u00a0davranış kaydı`].filter(Boolean).join(', ')}
              </Text>
            </View>
            <StatusChip status={x.status} by={x.cancelled_by} />
          </Pressable>
        ))}
            {isOpen && g.key === 'up' && !more && upSplit.more.length > 0 && (
              <Pressable onPress={() => setMore(true)} accessibilityRole="button" accessibilityLabel={`Dahasını göster, ${upSplit.more.length} seans`}
                style={({ pressed }) => [{ minHeight: 44, justifyContent: 'center', borderTopWidth: 1, borderTopColor: colors.line }, pressed && { opacity: 0.6 }]}>
                <Text style={[s.body, { fontWeight: '600', color: colors.ink }]}>{`Dahasını göster (${upSplit.more.length})`}</Text>
              </Pressable>
            )}
          </View>
        );
      })}

      <SessionSheet open={!!form} me={me} team={team} clients={clients.length ? clients : [client]} settings={settings}
        editing={form?.editing} preset={form?.preset} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(); }} />
      <SessionDetailSheet session={detail} client={client} me={me} team={team}
        onClose={() => setDetail(null)} onChanged={load}
        onEdit={(x) => { setDetail(null); setTimeout(() => setForm({ editing: x }), 250); }}
        onOpenClient={(_c, t) => { setDetail(null); onOpenTab(t); }} />
    </View>
  );
}

const Tile = ({ n, t }: { n: string; t: string }) => (
  <View style={s.tile}><Text style={s.tileNum}>{n}</Text><Text style={s.small}>{t}</Text></View>
);
