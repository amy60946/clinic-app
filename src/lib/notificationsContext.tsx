import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { supabase } from './supabase';
import { AppNotification, notificationChildren, registerForPush, setBadge, toNotification } from './notifications';
import { mergeReload } from './mergeReload';
import { inWorkspace } from './notificationTap';
import { byText } from './trCase';

// Uygulama içi bildirim kutusu: sunucunun yazdığı satırlar (notifications, app='clinic') + Realtime ile anında yenileri
type Ctx = {
  items: AppNotification[];
  failed: boolean;          // hiç okunamadı: "bildirim yok" denmez
  unread: number;
  unreadByChild: (clinicId: string | null | undefined) => Record<string, number>;   // seçili hesabın bildirimleri (çocuk başına)
  markRead: (ids?: number[]) => void;
  remove: (id: number) => void;
  reload: () => Promise<void>;
  enablePush: () => void;   // uzman hesabı doğrulanınca: cihaz bildirimi izni ve kaydı (oturum başına bir kez)
};

const NotifCtx = createContext<Ctx | null>(null);

export function NotificationsProvider({ userId, children }: { userId: string; children: React.ReactNode }) {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [failed, setFailed] = useState(false);
  const known = useRef(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const reload = useCallback(async () => {
    const initial = itemsRef.current;
    const { data, error } = await supabase.from('notifications').select('*')
      .eq('user_id', userId).eq('app', 'clinic').order('created_at', { ascending: false }).limit(100);
    if (error || !data) { if (!known.current) setFailed(true); return; }
    known.current = true; setFailed(false);
    const rows = data.map(toNotification);
    // Okuma sürerken canlı gelen ya da okunan bildirim eski yanıtla ezilmez
    setItems((cur) => (cur === initial ? rows : mergeReload(rows, initial, cur).sort((a, b) => byText(b.createdAt, a.createdAt))));
  }, [userId]);

  // Cihaz bildirimi izni girişte, hesabın uzman hesabı olduğu anlaşılınca istenir (HomeScreen çağırır). Oturum açılır açılmaz
  // istenince uzman hesabı olmayan kişiye kayıt ekranının üstünde izin soruluyordu; iOS bu izni yalnız bir kez sorar.
  const asked = useRef<string | null>(null);
  const enablePush = useCallback(() => {
    if (asked.current === userId) return;
    asked.current = userId;
    registerForPush();
  }, [userId]);

  useEffect(() => {
    setItems([]); known.current = false; setFailed(false);
    reload();
    const channel = supabase
      .channel(`notif:${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, (p) => {
        const n = toNotification(p.new);
        if ((p.new as { app?: string }).app !== 'clinic') return;
        setItems((prev) => (prev.some((x) => x.id === n.id) ? prev : [n, ...prev]));
      })
      .subscribe();
    // Ön plana dönünce eşitle (arka plandayken kaçan olaylar); web'de Realtime yoksa da arada bir yenile
    // Bildirim izni telefon ayarlarından sonradan açılırsa anahtar da kaydolsun (sistem penceresi burada açılmaz).
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') { reload(); registerForPush({ prompt: false }); } });
    const timer = setInterval(reload, 60_000);
    return () => { supabase.removeChannel(channel); sub.remove(); clearInterval(timer); };
  }, [userId, reload]);

  const unread = useMemo(() => items.filter((n) => !n.readAt).length, [items]);
  const unreadByChild = useCallback((clinicId: string | null | undefined) => {
    const out: Record<string, number> = {};
    items.forEach((n) => { if (!n.readAt && inWorkspace(n, clinicId)) notificationChildren(n).forEach((c) => { out[c] = (out[c] ?? 0) + 1; }); });
    return out;
  }, [items]);
  useEffect(() => { setBadge(unread); }, [unread]);

  const markRead = useCallback((ids?: number[]) => {
    const at = new Date().toISOString();
    setItems((prev) => prev.map((n) => (!n.readAt && (!ids || ids.includes(n.id)) ? { ...n, readAt: at } : n)));
    supabase.rpc('mark_notifications_read', { p_ids: ids ?? null }).then(({ error }) => { if (error) reload(); });
  }, [reload]);

  const remove = useCallback((id: number) => {
    setItems((prev) => prev.filter((n) => n.id !== id));
    supabase.from('notifications').delete().eq('id', id).then(({ error }) => { if (error) reload(); });
  }, [reload]);

  const value = useMemo(() => ({ items, failed, unread, unreadByChild, markRead, remove, reload, enablePush }), [items, failed, unread, unreadByChild, markRead, remove, reload, enablePush]);
  return <NotifCtx.Provider value={value}>{children}</NotifCtx.Provider>;
}

export const useNotifications = () => {
  const v = useContext(NotifCtx);
  if (!v) throw new Error('NotificationsProvider eksik');
  return v;
};
