import { supabase } from './supabase';
import { SAMPLE_LINK } from './sample';

// Paylaşımdaki ailenin ebeveynleri (kaydı kimin girdiği adıyla görünsün). İşlev yoksa danışan satırındaki adlar.
export type Parent = { id: string | null; name: string };
export async function loadParents(linkId: string, fallback: string): Promise<Parent[]> {
  if (linkId === SAMPLE_LINK) return [];
  const { data, error } = await supabase.rpc('clinic_link_parents', { p_link: linkId });
  if (!error && Array.isArray(data) && data.length) return (data as { user_id: string; name: string }[]).map((x) => ({ id: x.user_id, name: x.name }));
  return fallback.split(/,\s*/).map((s) => s.trim()).filter(Boolean).map((name) => ({ id: null, name }));
}
