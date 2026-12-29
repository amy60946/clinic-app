// Yalnız telefonda çalışan ÖRNEK derleme için (mağaza videosu ve ekran denemesi; yayın derlemesine girmez, ana koddan çağrılmaz).
// Önizlemenin deneme veritabanı tarayıcı deposu ister: burada bellekte karşılığı var, uygulama kapanınca veri baştan kurulur.
// Örnek uzman giriş yapmış açılır, veri tanıtım çekimlerininkiyle aynıdır. Kurulum: tools/store-shots/README.md "Telefonda örnek uygulama".
import AsyncStorage from '@react-native-async-storage/async-storage';

const m = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => m.get(k) ?? null,
  // uygulamanın kendi işaretleri (ipucu görüldü vb.) telefonda AsyncStorage'dan okunur
  setItem: (k: string, v: string) => { m.set(k, String(v)); if (k.startsWith('clinic')) AsyncStorage.setItem(k, String(v)).catch(() => {}); },
  removeItem: (k: string) => { m.delete(k); if (k.startsWith('clinic')) AsyncStorage.removeItem(k).catch(() => {}); },
  clear: () => m.clear(),
};
const { supabase } = require('./src/lib/supabase');
const data = require('./cekim/data');
const giris = () => supabase.auth.signInWithPassword({ email: 'uzman@clinicapp.app', password: '12345678' });
giris();                       // veritabanını kurar ve belleğe yazar
require('./cekim/editdb')();
data.extra({ more: true });
data.flags('demo-clinician');
giris();                       // yeni veriden bildirimleri türetir
data.readNotifications();
