// Ailesi silinen danışandan kalan kendi notların: panonun altında bölüm, dokununca yalnız okunur döküm + yazdır / PDF (yasal karar 5)
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, glass } from '../theme';
import BottomSheet from '../components/BottomSheet';
import { Cta, Label, Notice, ReadError, Second } from '../components/ui';
import { loadKeptRecord, reportKeptExport } from '../lib/kept';
import { countText, keptName, leftLabel, longDate, sessionHead, type KeptRecord, type KeptRow } from '../lib/keptCore';
import { buildNotesDocument } from '../lib/notesHtml';
import { printReport } from '../lib/printHtml';
import { errorText } from '../lib/errors';
import { track } from '../lib/track';

export function KeptSection({ rows, onOpen, failed, onRetry }: { rows: KeptRow[]; onOpen: (id: string) => void; failed?: boolean; onRetry: () => void }) {
  if (failed && !rows.length) return <View testID="kept-error" style={{ marginTop: 16 }}><ReadError text="Silinen ailelerden kalan notların okunamadı." onRetry={onRetry} /></View>;
  if (!rows.length) return null;
  const now = new Date();
  return (
    <View testID="kept-section">
      <Label>{`Silinen ailelerden notların (${rows.length})`}</Label>
      <View style={styles.list}>
        {rows.map((r, i) => (
          <Pressable key={r.id} onPress={() => onOpen(r.id)} accessibilityRole="button" testID="kept-row"
            style={({ pressed }) => [styles.row, i > 0 && styles.line, pressed && { backgroundColor: colors.inset }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.name} numberOfLines={1}>{keptName(r)}</Text>
              <Text style={styles.small}>{countText(r)}</Text>
            </View>
            <Text style={styles.left}>{leftLabel(r.keep_until, now)}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.muted} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function KeptSheet({ id, clinician, onClose }: { id: string; clinician: string; onClose: () => void }) {
  const [rec, setRec] = useState<KeptRecord | null | undefined>(undefined);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    setNote('');
    loadKeptRecord(id).then(setRec).catch((e) => setNote(errorText(e)));
  }, [id]);
  useEffect(() => { load(); track('kept.open'); }, [load]);
  const print = async () => {
    if (!rec || busy) return;
    setBusy(true); setNote('');
    try { await reportKeptExport(rec.id); track('report.print', { report: 'notes', view: 'kept' }); await printReport(buildNotesDocument(rec, { clinician, prepared: new Date().toISOString() })); }
    catch (e) { setNote(errorText(e)); } finally { setBusy(false); }
  };
  const sessions = rec?.sessions ?? [];
  const full = rec && (rec.notes.length || rec.goals.length || sessions.length);
  return (
    <BottomSheet title={rec ? keptName(rec) : 'Notların'} sub={rec ? leftLabel(rec.keep_until, new Date()) : undefined} onClose={onClose} testID="kept-sheet"
      footer={full ? <View style={styles.foot}><Cta label="Yazdır / PDF kaydet" onPress={print} busy={busy} /></View> : undefined}>
      {!!note && <Notice icon="alert-circle-outline" text={note} />}
      {rec === undefined && (note ? <Second label="Tekrar dene" onPress={load} /> : <ActivityIndicator color={colors.ink} style={{ marginVertical: 24 }} />)}
      {rec === null && <Text style={styles.body}>Bu kayıtlar silindi.</Text>}
      {!!rec && (
        <>
          <Text style={styles.body}>{`Aile ${rec.reason === 'child_deleted' ? 'çocuğun profilini' : 'hesabını'} ${longDate(rec.deleted_at)} günü sildi. Kendi notların ${longDate(rec.keep_until)} gününe kadar yalnız okunur, sonra silinir. Saklaman gerekenleri yazdır ya da PDF olarak kaydet.`}</Text>
          {!full && <Text style={styles.small}>Bu danışan için notun yok.</Text>}
          {rec.notes.length > 0 && <Label>{`Notlar (${rec.notes.length})`}</Label>}
          {rec.notes.map((n, i) => <Item key={i} head={[longDate(n.created_at), n.author].filter(Boolean).join(' · ')} lines={[n.body]} />)}
          {sessions.length > 0 && <Label>{`Seanslar (${sessions.length})`}</Label>}
          {sessions.map((s, i) => (
            <Item key={i} head={sessionHead(s)}
              lines={[s.observation && `Gözlem: ${s.observation}`, s.worked && `Çalışılan: ${s.worked}`, s.next_step && `Sonraki adım: ${s.next_step}`]} />
          ))}
          {rec.goals.length > 0 && <Label>{`Davranış hedefleri (${rec.goals.length})`}</Label>}
          {rec.goals.map((g, i) => (
            <Item key={i} head={g.title} lines={[g.description, ...g.ratings.map((x) => `${longDate(x.week)}: ${x.rating > 0 ? '+' : ''}${x.rating}${x.note ? ` · ${x.note}` : ''}`)]} />
          ))}
        </>
      )}
    </BottomSheet>
  );
}

function Item({ head, lines }: { head: string; lines: (string | null | undefined | false)[] }) {
  return (
    <View style={styles.item}>
      <Text style={styles.head}>{head}</Text>
      {lines.filter(Boolean).map((l, i) => <Text key={i} style={styles.body} selectable>{l}</Text>)}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: colors.card, borderRadius: 16, overflow: 'hidden', ...glass.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 60 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  name: { fontSize: 16, fontWeight: '600', color: colors.text },
  small: { fontSize: 14, lineHeight: 20, color: colors.muted },
  left: { fontSize: 14, color: colors.muted },
  foot: { paddingHorizontal: 16, paddingVertical: 12 },
  item: { backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 6, marginBottom: 8, ...glass.card },
  head: { fontSize: 14, fontWeight: '600', color: colors.muted },
  body: { fontSize: 15, lineHeight: 22, color: colors.text },
});
