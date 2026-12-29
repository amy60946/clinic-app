import { supabase } from './supabase';
import { openFile } from './access';
import { isAbsent } from './probe';

// Önceki uzmandan devralınan kayıtlar (ebeveyn rızasıyla, salt okunur, önceki uzman adsız; ortak akislar.md 11): sunucu adı,
// unvanı, kliniği ve kimlikleri döndürmez; metinde geçen adlar "[önceki uzman]". Sunucu hedef ve programları da döndürür; Takip Planı
// çıktığı için burada okunmaz.
export type InheritedNote = { body: string; created_at: string };
export type InheritedSuggestion = {
  title: string; emoji: string; skill: string; category: string | null; description: string; note: string;
  recurring: boolean; status: string; created_at: string; decided_at: string | null;
};
export type InheritedRecord = {
  key: string; label: string; from: string; to: string | null; notes: InheritedNote[]; suggestions: InheritedSuggestion[];
};
type RawRecord = { n: number; label: string; from: string; to: string | null; notes: InheritedNote[]; suggestions: InheritedSuggestion[] };

export async function loadInherited(linkId: string): Promise<InheritedRecord[]> {
  await openFile(linkId);
  const { data, error } = await supabase.rpc('clinic_inherited_records', { p_link_id: linkId });
  if (error && !isAbsent(error)) throw new Error(error.message);
  if (error || !Array.isArray(data)) return [];
  return (data as RawRecord[]).map((r) => ({ key: `h${r.n}`, label: r.label, from: r.from, to: r.to, notes: r.notes ?? [], suggestions: r.suggestions ?? [] }));
}
