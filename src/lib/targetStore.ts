// Sayısal hedeflerin sunucusu (ortak 20261222180000_report_targets; rapor.md §15). Aile bu tabloyu okuyamaz.
import { supabase } from './supabase';
import { track } from './track';
import { probeOnce } from './probe';
import type { TTarget } from './trendCore';
import type { TargetTopic } from './reportTargets';

export const targetsSupported = probeOnce(() => supabase.from('clinic_report_targets').select('id, task_id').limit(1));

const COLS = 'id, behavior_id, routine_id, task_id, measure, bound, value, streak_weeks, review_on';

// Tablo yoksa (SQL uygulanmadı) null: alan ve ek görünmez. Okunamayan veri hatadır (boş sayılmaz).
export async function loadTargets(linkId: string): Promise<TTarget[] | null> {
  const { data, error } = await supabase.from('clinic_report_targets').select(COLS).eq('link_id', linkId).order('created_at');
  if (error) {
    // sütun yoksa (adımsız ilk hâl) da özellik kapalı sayılır
    if (['42P01', 'PGRST205', '42703', 'PGRST204'].includes(error.code ?? '')) return null;
    throw error;
  }
  return ((data ?? []) as unknown as TTarget[]).map((x) => ({ ...x, value: Number(x.value) }));
}

export async function saveTarget(link: { clinic_id: string; link_id: string }, topic: TargetTopic, d: Pick<TTarget, 'value' | 'streak_weeks' | 'review_on'>, id?: string) {
  const key = `${topic.kind}_id` as const;
  const body = { measure: topic.measure, bound: topic.bound, ...d };
  // Var olan hedef kimliğiyle güncellenir (günü geçmiş hedefin öteki alanları da düzeltilebilsin)
  // Yeni hedef yalnız eklenir: ekipten biri aynı konuya bu arada hedef yazdıysa onunki sessizce ezilmez
  const { data, error } = id ? await supabase.from('clinic_report_targets').update(body).eq('id', id).select('id')
    : await supabase.from('clinic_report_targets').insert({ clinic_id: link.clinic_id, link_id: link.link_id, [key]: topic.id, ...body }).select('id');
  if (error?.code === '23505') throw new Error('Bu konuya ekibinden biri hedef yazmış. Sayfayı yenileyip onun hedefini düzelt.');
  if (error) throw error;
  if (!data?.length) throw new Error('Bu hedef silinmiş. Sayfayı yenileyip yeniden ekle.');
  track('report.target_save', { kind: topic.kind, weeks: d.streak_weeks });
}

export async function deleteTarget(id: string) {
  const { error } = await supabase.from('clinic_report_targets').delete().eq('id', id);
  if (error) throw error;
  track('report.target_delete', {});
}
