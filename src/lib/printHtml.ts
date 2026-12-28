import { Alert, Platform } from 'react-native';
import * as Print from 'expo-print';
import { printClosed } from './printClosed';

// Raporu yazdır / PDF (Davranış trendi, Seans öncesi hazırlık). Web'de rapor sayfanın üstünde bir pencerede açılır; "Yazdır / PDF" tarayıcının yazdırma penceresini getirir
// ("PDF olarak kaydet" oradan). iPad'de sistem yazdırma/paylaşma (expo-print).
function showWebReport(html: string): Promise<void> {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:99998;background:rgba(15,27,61,.45);display:flex;flex-direction:column;padding:16px;gap:10px';
  const bar = document.createElement('div');
  bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
  const btn = (label: string, primary: boolean) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = `border:0;border-radius:999px;padding:10px 18px;font-size:14px;font-weight:700;cursor:pointer;${primary ? 'background:#0F1B3D;color:#fff' : 'background:#fff;color:#0F1B3D'}`;
    bar.appendChild(b);
    return b;
  };
  const print = btn('Yazdır / PDF', true);
  const close = btn('Kapat', false);
  const frame = document.createElement('iframe');
  frame.style.cssText = 'flex:1;border:0;border-radius:12px;background:#fff;width:100%';
  // Rapor içinde betik çalışmaz (kaçış hatası olsa bile oturum anahtarına erişemez); yazdırma çalışır
  frame.setAttribute('sandbox', 'allow-same-origin allow-modals');
  frame.srcdoc = html;
  overlay.append(bar, frame);
  document.body.appendChild(overlay);
  print.onclick = () => {
    try { frame.contentWindow?.focus(); frame.contentWindow?.print(); } catch {
      Alert.alert('Yazdırılamadı', 'Bu sayfada yazdırma kapalı. Raporu tarayıcıda Leikki Mercek\'in kendi adresinden aç.');
    }
  };
  return new Promise((done) => { close.onclick = () => { overlay.remove(); done(); }; });
}
export async function printReport(html: string): Promise<void> {
  if (Platform.OS === 'web') return showWebReport(html);
  try {
    await Print.printAsync({ html });
  } catch (e) {
    // iOS: yazdırma / paylaşma penceresi yazdırmadan kapatılınca expo-print bunu hata olarak döndürür. Rapor açılmıştır; hata değildir.
    if (printClosed(e)) return;
    throw e;
  }
}

