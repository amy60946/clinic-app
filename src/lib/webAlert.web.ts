// Web önizlemesinde Alert.alert hiçbir şey göstermez (react-native-web).
// Uyarı ve onay pencerelerini telefondakine benzer bir kutuyla gösterir.
import { Alert, AlertButton } from 'react-native';
import { colors } from '../theme';   // web'de var(--mm-…): kutu görünüm seçimine uyar

let alertId = 0;

function show(title: string, message?: string, buttons?: AlertButton[]) {
  if (typeof document === 'undefined') return;
  const list: AlertButton[] = buttons?.length ? buttons : [{ text: 'Tamam' }];
  // Uzun mesaj (ör. hesap silme uyarısı, hukuk/50 §5.2): ortalı açık gri küçük yazı okunmuyor; kutu genişler, yazı sola hizalı ve
  // koyu olur, gövde kendi içinde kayar (küçük ekranda düğmeler hep görünür). Kısa mesajlar telefondaki uyarı gibi kalır.
  const long = (message?.length ?? 0) > 240;
  const overlay = document.createElement('div');
  overlay.style.cssText =
    `position:fixed;inset:0;background:${colors.scrim};display:flex;align-items:center;justify-content:center;` +
    `z-index:99999;padding:${long ? 20 : 32}px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif`;
  const box = document.createElement('div');
  box.setAttribute('role', 'alertdialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', title || message || 'Uyarı');
  box.tabIndex = -1;
  box.style.cssText = long
    ? `background:${colors.card};border-radius:16px;width:100%;max-width:400px;max-height:100%;overflow:hidden;text-align:left;display:flex;flex-direction:column`
    : `background:${colors.card};border-radius:16px;width:100%;max-width:280px;overflow:hidden;text-align:center`;
  const body = document.createElement('div');
  body.style.cssText = long ? 'padding:20px 20px 16px;overflow-y:auto;flex:1 1 auto;min-height:0' : 'padding:20px 18px 16px';
  const h = document.createElement('div');
  h.textContent = title;
  h.style.cssText = `font-size:15px;font-weight:700;color:${colors.text}`;
  body.appendChild(h);
  if (message) {
    const p = document.createElement('div');
    p.id = `clinic-alert-message-${++alertId}`;
    box.setAttribute('aria-describedby', p.id);
    p.textContent = message;
    p.style.cssText = long
      ? `font-size:14px;line-height:20px;color:${colors.text};margin-top:8px`
      : `font-size:13px;line-height:18px;color:${colors.muted};margin-top:6px`;
    body.appendChild(p);
  }
  box.appendChild(body);
  const row = document.createElement('div');
  row.style.cssText = `display:flex;flex:none;flex-direction:${list.length > 2 ? 'column' : 'row'};border-top:1px solid ${colors.line}`;
  const previous = document.activeElement;
  const cancel = list.find(b => b.style === 'cancel');
  const safe = cancel ?? list.find(b => b.style !== 'destructive');
  const actions: HTMLButtonElement[] = [];
  // React Native Web Modal, document üzerinde odağı geri alır ve Escape'i keyup'ta işler.
  const keepFocus = (event: FocusEvent) => {
    if (event.target instanceof Node && box.contains(event.target)) event.stopPropagation();
  };
  const close = (button?: AlertButton) => {
    window.removeEventListener('focus', keepFocus, true);
    overlay.remove();
    if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    button?.onPress?.();
  };
  box.onkeydown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      window.addEventListener('keyup', (up) => {
        if (up.key === 'Escape') up.stopPropagation();
      }, { capture: true, once: true });
      close(cancel);
    } else if (event.key === 'Tab') {
      event.preventDefault();
      const index = actions.findIndex(btn => btn === document.activeElement);
      const next = index < 0 ? (event.shiftKey ? actions.length - 1 : 0) : index + (event.shiftKey ? -1 : 1);
      actions[(next + actions.length) % actions.length].focus();
    }
  };
  list.forEach((b, i) => {
    const btn = document.createElement('button');
    btn.textContent = b.text ?? 'Tamam';
    const color = b.style === 'destructive' ? colors.danger : colors.text;
    const sep = i === 0 ? '' : list.length > 2 ? `border-top:1px solid ${colors.line};` : `border-left:1px solid ${colors.line};`;
    btn.style.cssText =
      `flex:1;padding:13px 8px;border:0;${sep}background:${colors.card};cursor:pointer;font-size:15px;` +
      `font-weight:${b.style === 'cancel' ? 400 : 700};color:${color};font-family:inherit`;
    btn.onclick = () => close(b);
    actions.push(btn);
    row.appendChild(btn);
  });
  box.appendChild(row);
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  window.addEventListener('focus', keepFocus, true);
  (safe ? actions[list.indexOf(safe)] : box).focus();
}

// Not: colors.* web'de CSS değişkeni metnidir; burada yalnız DOM stiline yazıldığı için kullanılabilir.
(Alert as unknown as { alert: typeof show }).alert = show;

export {};
