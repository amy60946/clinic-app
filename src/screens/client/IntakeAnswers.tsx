import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../../theme';
import { Card, Label } from '../../components/ui';
import { supabase } from '../../lib/supabase';
import { useCached } from '../../lib/cached';
import { useClientConfig, INTAKE_FLAG } from '../../lib/clientConfig';
import { intakeView, type IntakeRow } from '../../lib/childProfile';
import data from '../../data/intakeQuestions.json';

// Danışan Bilgileri › ebeveynin tanışma yanıtları. Uzaktan ayar kapalıyken sunucuya istek bile gitmez; sunucu null döndürürse
// (onay v3 yok), hata olursa ya da okunurken hiçbir şey çizilmez. Bellek anahtarı "client:<bağ>|": paylaşım bitince dropClient siler.
export default function IntakeAnswers({ linkId, childId }: { linkId: string; childId: string }) {
  const on = useClientConfig().flag(INTAKE_FLAG);
  const { data: view, error } = useCached(on ? `client:${linkId}|intake` : null, async () => {
    const r = await supabase.rpc('clinic_child_profile', { p_child: childId });
    if (r.error) throw r.error;
    return intakeView(r.data, data.questions);
  });
  if (!on || error || !view) return null;
  const date = view.updatedAt && new Date(view.updatedAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <>
      <Label>Ebeveynin tanışma yanıtları</Label>
      <Card style={{ gap: 12 }}>
        <Text style={styles.small}>{`Ebeveyn kurulumda yanıtladı${date ? ` · son yanıt ${date}` : ''}. Yanıtlamadığı sorular burada yer almaz.`}</Text>
        {view.about.map((r) => <Answer key={r.key} r={r} />)}
        {view.week.length > 0 && <Text style={styles.head}>Yanıtladığı günden önceki hafta</Text>}
        {view.week.map((r) => <Answer key={r.key} r={r} />)}
      </Card>
    </>
  );
}

function Answer({ r }: { r: IntakeRow }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={styles.small}>{r.label}</Text>
      <Text style={styles.body}>{r.values.join(', ')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { fontSize: 13, fontWeight: '700', color: colors.text, marginTop: 4 },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
});
