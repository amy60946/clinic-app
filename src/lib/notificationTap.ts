// Bildirime dokunma ve çalışma alanı kuralları (saf; testi tests/notificationTap.test.mjs).
// Telefon son dokunulan bildirimi uygulama açık kaldıkça saklar. Ana ekran hesap (çalışma alanı) değişince ya da çıkıştan sonra
// yeniden kurulduğu için aynı dokunuş yeniden işlenmemeli: kapı ekranın değil uygulamanın ömrünce tutulur.
type Tapped = { notification: { date: number; request: { identifier: string } } };
export function createTapGate() {
  const seen = new Set<string>();
  return (r: Tapped): boolean => {
    const k = `${r.notification.request.identifier}|${r.notification.date}`;   // hatırlatmalar aynı kimlikle yeniden planlanabilir
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  };
}

// Aynı çocuk uzmanın hem bireysel hem ekip hesabında olabilir: başka hesabın bildirimi bu hesapta okunmuş sayılmaz, burada açılmaz.
// Hesabı yazmayan eski bildirim her hesapta sayılır.
export const inWorkspace = (n: { data?: unknown }, clinicId: string | null | undefined): boolean => {
  const id = (n.data as { clinic_id?: unknown } | null | undefined)?.clinic_id;
  return typeof id !== 'string' || !clinicId || id === clinicId;
};

// Seçili hesap geçersizse (uzman ayrıldı / çıkarıldı) varsayılan hesaba dönülür; bekleyen dokunuş o geçersiz hesabınsa bırakılır
export const keepAfterInvalid = <T extends { data?: unknown }>(pending: T | null, invalidId: string): T | undefined =>
  (pending && (pending.data as { clinic_id?: unknown } | null | undefined)?.clinic_id !== invalidId ? pending : undefined);
