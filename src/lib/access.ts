// Dosya açma ve dışa aktarma bildirimi (ortak sozlesme/uzman-guvenligi.md §3). Kayıtta ad ya da içerik yoktur; ekranda gösterilmez.
import { Platform } from 'react-native';
import { supabase } from './supabase';
import { getWorkspace } from './workspace';
import { createOpener } from './accessCore';

export const platform = Platform.OS === 'ios' ? ((Platform as { isPad?: boolean }).isPad ? 'ipad' : 'iphone') : Platform.OS === 'android' ? 'android' : 'web';
const missing = (e: { code?: string }) => e.code === 'PGRST202' || e.code === '42883';

const opener = createOpener(async (link) => {
  const { data, error } = await supabase.rpc('clinic_child_open', { p_link_id: link, p_platform: platform });
  if (error) { if (missing(error)) return 'absent'; throw error; }
  const until = Date.parse(String(data));
  return { until: Number.isFinite(until) ? until : 0 };
});

let user = '';
supabase.auth.onAuthStateChange((_e, s) => { const id = s?.user.id ?? ''; if (id !== user) { user = id; opener.clear(); links.clear(); } });

// Bazı veriler çocuk kimliğiyle okunur; bağ, danışan listesinden bilinir
const links = new Map<string, string>();
export const knowLinks = (list: { child_id: string; link_id: string }[]) => { for (const c of list) links.set(c.child_id, c.link_id); };

// fresh: ekran yeni açıldı (her açılış bildirilir; sunucu 5 dakika içindeki tekrarı tek satır sayar)
export const openFile = (linkId: string, fresh = false) => opener.open(`${user}|${getWorkspace() ?? ''}|${linkId}`, linkId, fresh);
export const openChild = (childId: string) => { const l = links.get(childId); return l ? openFile(l) : Promise.resolve(); };

// Dışa aktarma sunucuya yazılamadan başlamaz; işlev henüz yoksa eskisi gibi sürer
export async function reportExport(linkId: string | null | undefined, kind: 'pdf' | 'csv' | 'print' | 'share') {
  if (!linkId) return;
  const { error } = await supabase.rpc('clinic_access_export', { p_link_id: linkId, p_kind: kind, p_platform: platform });
  if (error && !missing(error)) throw error;
}
