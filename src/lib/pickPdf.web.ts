// Web: tarayıcının dosya seçicisi (yalnız PDF). Dokunuş anında çağrılmalı.
export type PickedPdf = { name: string; size: number; body: ArrayBuffer };

export function pickPdf(): Promise<PickedPdf | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/pdf,.pdf';
    input.addEventListener('cancel', () => resolve(null));   // pencere kapatılınca beklemede kalmasın
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return resolve(null);
      try {
        resolve({ name: f.name, size: f.size, body: await f.arrayBuffer() });
      } catch (error) {
        reject(error);
      }
    };
    input.click();
  });
}
