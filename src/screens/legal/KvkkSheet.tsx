import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, Alert, Keyboard, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, glass, pageBg } from '../../theme';
import { Card, Label, Input, Cta, IconButton, Notice, InlineLink, ReadError } from '../../components/ui';
import { useOnce } from '../../lib/once';
import {
  KvkkKind, KvkkRequest, KVKK_KINDS, KVKK_NEEDS_DETAIL, KVKK_STATUS, kvkkNo, myKvkkRequests, createKvkkRequest, openLegal,
} from '../../lib/legal';
import { errorText } from '../../lib/errors';
import { inColumn, PAGE_EDGES, PageEnd } from '../../lib/pageEdges';

const dateText = (iso: string) => new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
const kindLabel = (k: string) => KVKK_KINDS.find((x) => x.kind === k)?.label ?? 'Başvuru';

// Ayarlar › Yasal ve gizlilik › KVKK başvurusu (hukuk/50-uygulama-ici-metinler.md 4; LegalSheet içinde açılır):
// kvkk_request_create('clinic', tür, açıklama), "Başvurularım" my_kvkk_requests(). Başvuru hesaba bağlıdır; yanıt e-postayla
// gider (bildirim kvkk_answered).
export function KvkkBody({ email, onBack }: { email: string; onBack: () => void }) {
  const [list, setList] = useState<KvkkRequest[] | null | undefined>(undefined);
  const [kind, setKind] = useState<KvkkKind | null>(null);
  const [detail, setDetail] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ id: string; due_at: string } | null>(null);

  const [lost, setLost] = useState(false);
  const load = useCallback(() => { myKvkkRequests().then((l) => { setList(l); setLost(false); }).catch(() => { setList((cur) => cur ?? []); setLost(true); }); }, []);
  useEffect(load, [load]);

  const page = useRef<ScrollView>(null);
  const once = useOnce();
  const submit = () => once('kvkk', async () => {
    if (!kind) return Alert.alert('Ne istediğini seç.');
    if (KVKK_NEEDS_DETAIL.includes(kind) && detail.trim().length < 5) return Alert.alert('Talebini kısaca yaz.');
    setBusy(true);
    try {
      setDone(await createKvkkRequest(kind, detail.trim()));
      setKind(null);
      setDetail('');
      load();
      Keyboard.dismiss(); page.current?.scrollTo({ y: 0, animated: true });   // onay kutusu sayfanın başında
    } catch (e) {
      Alert.alert('Başvuru gönderilemedi', errorText(e));
    } finally {
      setBusy(false);
    }
  });

  const hint = kind ? KVKK_KINDS.find((x) => x.kind === kind)?.hint : undefined;
  return (
    <SafeAreaView style={styles.safe} edges={PAGE_EDGES}>
      <View style={styles.column}>
        <View style={styles.header}>
          <IconButton name="chevron-back" onPress={onBack} label="Geri" />
          <Text style={styles.title}>KVKK başvurusu</Text>
        </View>
        <ScrollView ref={page} keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets>
          <View style={{ ...inColumn(680), padding: 20, paddingBottom: 60, gap: 4 }}>
          {list === undefined ? <ActivityIndicator color={colors.ink} style={{ marginTop: 24 }} />
            : list === null ? <Notice icon="time-outline" text="Başvuru formu henüz açık değil." />
            : (
              <>
                <Text style={styles.body}>
                  Kişisel verilerinle ilgili taleplerini buradan iletebilirsin. En geç 30 gün içinde, ücretsiz yanıt veririz. Yanıt {email} adresine gelir.{' '}
                  <InlineLink onPress={() => openLegal('kvkk-basvuru')}>Başvuru usulü</InlineLink>
                </Text>

                {done && (
                  <Card style={{ ...styles.status, backgroundColor: colors.okBg }}>
                    <Ionicons name="checkmark-circle" size={22} color={colors.ok} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.statusTitle}>Başvurun alındı.</Text>
                      <Text style={styles.small}>Başvuru no: {kvkkNo(done.id)}</Text>
                      <Text style={styles.small}>
                        En geç {dateText(done.due_at)} tarihine kadar {email} adresine yanıt vereceğiz. Durumunu "Başvurularım"dan izleyebilirsin.
                      </Text>
                    </View>
                  </Card>
                )}

                <Label>Ne istiyorsun?</Label>
                <View style={{ gap: 8 }}>
                  {KVKK_KINDS.map((x) => (
                    <Pressable key={x.kind} onPress={() => setKind(x.kind)} accessibilityRole="radio" aria-checked={kind === x.kind}
                      style={[styles.option, kind === x.kind ? glass.cardEdge : glass.card, kind === x.kind && styles.optionOn]}>
                      <Ionicons name={kind === x.kind ? 'radio-button-on' : 'radio-button-off'} size={20} color={kind === x.kind ? colors.ink : colors.faint} />
                      <Text style={[styles.optionText, { flex: 1 }]}>{x.label}</Text>
                    </Pressable>
                  ))}
                </View>
                {!!hint && <Text style={[styles.small, { marginTop: 8 }]}>{hint}</Text>}

                <Label>{kind && KVKK_NEEDS_DETAIL.includes(kind) ? 'Açıklama' : 'Açıklama (isteğe bağlı)'}</Label>
                <Input value={detail} onChangeText={setDetail} multiline maxLength={2000} accessibilityLabel="Açıklama"
                  placeholder="Talebini kısaca yaz. Gerekmedikçe sağlık bilgisi ya da başka birinin kişisel bilgisini yazma." />
                <Text style={[styles.small, { marginTop: 8 }]}>
                  Başvurun hesabına bağlıdır; kimliğini ayrıca kanıtlaman gerekmez. Bazı taleplerde e-posta adresine bir doğrulama bağlantısı gönderebiliriz.
                </Text>
                <View style={{ marginTop: 12 }}><Cta label="Başvuruyu gönder" onPress={submit} busy={busy} disabled={!kind} /></View>

                {lost && <View style={{ marginTop: 16 }}><ReadError text="Önceki başvuruların okunamadı." onRetry={load} /></View>}
                {list.length > 0 && (
                  <>
                    <Label>Başvurularım</Label>
                    <View style={styles.list}>
                      {list.map((r, i) => (
                        <View key={r.id} style={[styles.row, i > 0 && styles.rowLine]}>
                          <Text style={styles.optionText}>{kindLabel(r.kind)}</Text>
                          <Text style={styles.small}>
                            No {kvkkNo(r.id)} · {dateText(r.received_at)} · {KVKK_STATUS[r.status] ?? r.status}
                            {r.status === 'received' || r.status === 'in_progress' ? ` · son gün ${dateText(r.due_at)}` : ''}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </>
                )}
              </>
            )}
          <PageEnd />
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, ...pageBg },
  column: { flex: 1 },
  header: { ...inColumn(680), flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  title: { fontSize: 17, fontWeight: '700', color: colors.ink },
  body: { fontSize: 14, color: colors.text, lineHeight: 20, marginBottom: 8 },
  small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
  status: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 8 },
  statusTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: 'transparent', paddingHorizontal: 12, paddingVertical: 11 },
  optionOn: { borderColor: colors.ink, borderWidth: 1.5 },
  optionText: { fontSize: 14, fontWeight: '600', color: colors.text },
  list: { backgroundColor: colors.card, borderRadius: radius.md, overflow: 'hidden' },
  row: { gap: 2, paddingHorizontal: 16, paddingVertical: 12 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
});
