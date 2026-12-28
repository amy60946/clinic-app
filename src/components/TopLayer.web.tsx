import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { Modal } from './KeyboardSpace';

// Web: kilit sayfanın sonuna ayrı katman olarak eklenir; altındaki her şey (açık pencereler dahil) görünmez, odak alamaz,
// ekran okuyucuya kapanır. Öğeler silinmez: yazılmakta olan metin kalır.
export default function TopLayer({ children }: { children: React.ReactNode }) {
  const ref = useRef<View>(null);
  useEffect(() => {
    let top = ref.current as unknown as HTMLElement | null;
    while (top?.parentElement && top.parentElement !== document.body) top = top.parentElement;
    const hidden = new Map<HTMLElement, string>();
    const hide = () => {
      for (const el of Array.from(document.body.children) as HTMLElement[]) {
        if (el === top || hidden.has(el) || el.tagName === 'SCRIPT') continue;
        hidden.set(el, el.style.display);
        el.style.display = 'none';
        el.inert = true;
      }
    };
    hide();
    const seen = new MutationObserver(hide);   // kilitliyken eklenen katman da gizlenir
    seen.observe(document.body, { childList: true });
    return () => { seen.disconnect(); hidden.forEach((d, el) => { el.style.display = d; el.inert = false; }); };
  }, []);
  return <Modal visible animationType="none" onRequestClose={() => {}}><View ref={ref} style={{ flex: 1 }}>{children}</View></Modal>;
}
