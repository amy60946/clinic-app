import { supabase } from './supabase';
import { isAbsent } from './probe';
import { platform } from './access';
import type { KeptRecord, KeptRow } from './keptCore';

// null = sunucu güncellemesi yok: bölüm hiç görünmez. Başka hata atılır.
export async function loadKept(): Promise<KeptRow[] | null> {
  const { data, error } = await supabase.rpc('clinic_kept_list');
  if (isAbsent(error)) return null;
  if (error) throw error;
  return (data ?? []) as KeptRow[];
}
// null = süresi dolmuş, silinmiş
export async function loadKeptRecord(id: string): Promise<KeptRecord | null> {
  const { data, error } = await supabase.rpc('clinic_kept_record', { p_id: id, p_platform: platform });
  if (error) throw error;
  return (data ?? null) as KeptRecord | null;
}
// Yazdırma sunucuya yazılamadan başlamaz (erişim kaydı); içerikte ad ya da not yoktur
export async function reportKeptExport(id: string): Promise<void> {
  const { error } = await supabase.rpc('clinic_kept_export', { p_id: id, p_kind: 'print', p_platform: platform });
  if (error && !isAbsent(error)) throw error;
}
