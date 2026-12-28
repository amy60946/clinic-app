import { supabase } from './supabase';
import { isAbsent } from './probe';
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
  const { data, error } = await supabase.rpc('clinic_kept_record', { p_id: id });
  if (error) throw error;
  return (data ?? null) as KeptRecord | null;
}
