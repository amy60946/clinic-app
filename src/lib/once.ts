import { useCallback, useEffect, useRef, useState } from 'react';

// Aynı işlem sürerken ikinci dokunuş yok sayılır (25 Aralık 2026 taraması): bağlantı yavaşken şablon ya da modül düğmesine iki kez
// basınca aynı kayıt iki kez eklenebiliyordu. `key` farklıysa işler birbirini beklemez.
export function createOnce() {
  const running = new Set<string>();
  return async <T,>(key: string, fn: () => Promise<T> | T): Promise<T | undefined> => {
    if (running.has(key)) return undefined;
    running.add(key);
    try { return await fn(); } finally { running.delete(key); }
  };
}
export function useOnce() {
  const [once] = useState(createOnce);
  return once;
}

// Formu kaydet ve kapat: pencere kayıt bitince kapanır; `save` false dönerse (bağlantı koptu) pencere ve yazılanlar ekranda kalır.
// Süren kayıtta ikinci dokunuş yok sayılır. Kayıt sürerken pencere elle kapatıldıysa bitince bir şey kapatılmaz (o arada açılan
// başka pencere kapanmasın).
export function useSubmit(onClose: () => void) {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const close = useRef(onClose);
  close.current = onClose;
  const open = useRef(true);
  useEffect(() => { open.current = true; return () => { open.current = false; }; }, []);
  const submit = useCallback(async (save: () => unknown) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try { if ((await save()) !== false && open.current) close.current(); } finally { running.current = false; setBusy(false); }
  }, []);
  return { busy, submit };
}
