// Çalışma alanı seçiminin durumu (saf; testi tests/workspaceState.test.mjs). Her geçişte `turn` artar: aynı seçime (ör. klinikten
// ayrılınca varsayılan → varsayılan) yapılan geçiş de ana ekranı ve belleği baştan kurar, eski danışan listesi ekranda kalmaz.
export type WorkspaceState = { id: string | null; turn: number };
export const switchWorkspace = (prev: WorkspaceState, id: string | null): WorkspaceState => ({ id, turn: prev.turn + 1 });
export const workspaceKey = (s: WorkspaceState): string => `${s.id ?? 'default'}:${s.turn}`;
// Yalnız uygulama içi istek başlığı (supabase.ts siler, ağa çıkmaz): isteğin ait olduğu alan, '' = varsayılan
export const WS_PIN = 'x-moyo-ws-pin';
