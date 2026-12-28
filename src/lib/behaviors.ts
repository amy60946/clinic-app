// Davranışlar ve olaylar (kullanıcı isteği 9 Kasım 2026: rakibin "Target behaviors & reported incidents" ekranlarına sadık;
// mevcut "Davranış hedefi" (clinic_goals) ile BİRLEŞTİRİLMEDİ).
// Uzman hedef davranışı tanımlar (ad, açıklama, stratejiler, ebeveyn kaydı, kayıt türü); ebeveyn olay bildirir (ParentApp).
// Durum alanı arayüzden kalktı (kullanıcı kararı 23 Kasım 2026); sütun durur, yeni kayıtta sunucunun varsayılanı (baselining) kalır.
// Sunucu: ortak/supabase/migrations/20261110110000_target_behaviors.sql (clinic_target_behaviors, behavior_incidents). Uzman olayları yalnız okur.
// Ebeveynin Moyo'daki "Davranış kaydı" (abc_events) da bu bölümde, "Diğer bildirilen olaylar"da görünür (23 Kasım 2026; okuma clinic.ts).
// Kayıt türü çoklu seçim (kullanıcı kararı 23 Kasım 2026; ortak migrations/20261123100000_mercek_updates.sql, veritabani.md 40.3):
// uygulama yalnız log_types yazar, sunucu tetikleyicisi log_type'ı ilk türe eşitler. Sütun yoksa (eski sunucu) eski log_type ile.
import { supabase } from './supabase';
import { openFile } from './access';
import { track } from './track';
import { behaviorTypes, normLogTypes, cleanOptions } from './behaviorRows';
import { fetchAll } from './fetchAll';
import { byText } from './trCase';
import { ROW_GONE } from './errors';

export type BehaviorStatus = 'baselining' | 'stable' | 'improving' | 'regressing' | 'mastered';
export type LogType = 'frequency' | 'abc' | 'duration';
// Rapor Aşama 2 (ortak proposed/20261202110000_report_phase2.sql, veritabani.md 48): yön, tetikleyici ve sonuç listeleri,
// müdahale işareti, "bugün olmadı". Sütun ya da tablo yoksa (SQL uygulanmadı) alanlar gizlenir, eski davranış sürer.
export type Direction = 'decrease' | 'increase';
export const DIRECTIONS: { key: Direction; label: string; hint: string }[] = [
  { key: 'decrease', label: 'Azaltılacak', hint: 'Raporda azalma olumlu yazılır (ör. ağlama, vurma)' },
  { key: 'increase', label: 'Artırılacak', hint: 'Raporda artış olumlu yazılır (ör. sırasını beklemek, yardım istemek)' },
];
export type PhaseKind = 'intervention' | 'change';
export type BehaviorPhase = {
  id: string; behavior_id: string; link_id: string; starts_on: string; label: string; kind: PhaseKind; task_id: string | null; created_at: string;
  task_ids: string[];   // bağlı rutin adımları (sıra korunur); sunucu listeyi tutmuyorsa tek adım (task_id)
};
// Bir döneme en çok kaç adım bağlanır (sunucu: clinic_behavior_phases_guard; en büyük rutin 12 adım)
export const PHASE_TASK_MAX = 12;
export const phaseTaskIds = (p: { task_id: string | null; task_ids?: string[] | null }): string[] =>
  (p.task_ids?.length ? p.task_ids : p.task_id ? [p.task_id] : []);
export type NoneDay = { behavior_id: string | null; day: string };

export const LOG_TYPES: { key: LogType; label: string; hint: string }[] = [
  { key: 'frequency', label: 'Sıklık sayısı', hint: 'Bu davranışın toplam kaç kez olduğunu belirt' },
  { key: 'abc', label: 'ABC', hint: 'Bu davranışın öncülünü ve sonucunu belirt' },
  { key: 'duration', label: 'Süre', hint: 'Her olayın ne kadar sürdüğünü belirt' },
];

// Çocuğun tepkisi (ebeveynin gözlemi; puan değildir)
export const RESPONSES: { value: number; label: string }[] = [
  { value: 1, label: 'Kötü' }, { value: 2, label: 'Zayıf' }, { value: 3, label: 'Orta' }, { value: 4, label: 'İyi' }, { value: 5, label: 'Çok iyi' },
];
export const responseLabel = (n: number | null) => RESPONSES.find((r) => r.value === n)?.label ?? '';

export const MAX_STRATEGIES = 10;

export type TargetBehavior = {
  id: string; clinic_id: string; link_id: string; title: string; description: string; strategies: string[];
  status: BehaviorStatus; parent_logging: boolean; log_type: LogType; started_at: string; archived: boolean;
  created_by: string | null; created_at: string; updated_at: string | null;
  log_types: LogType[];   // okurken her zaman dolu (eski sunucuda [log_type]); sabit sıra, log_type = ilk tür
  direction?: Direction;                  // Aşama 2; yoksa azaltılacak sayılır
  antecedent_options?: string[];          // Aşama 2: uzmanın tetikleyici listesi
  consequence_options?: string[];         // Aşama 2: uzmanın sonuç listesi
};
export type Incident = {
  id: string; link_id: string; family_id: string; child_id: string; behavior_id: string | null; log_type: LogType | null;
  other_behavior: string; occurred_at: string; count: number | null; duration_min: number | null; antecedent: string; consequence: string;
  strategy: string; response: number | null; reporter_id: string; reporter_name: string; created_at: string;
  behavior_title?: string;   // ortak 20261120200000: hedef davranışın adı (hedef silinse de kalır)
  log_types?: LogType[] | null;   // bildirim anındaki türler (diğer olayda boş); eski sunucuda yok
  antecedent_choice?: string | null;   // Aşama 2: ebeveynin listeden seçtiği tetikleyici (ya da "Diğer")
  consequence_choice?: string | null;  // Aşama 2: ebeveynin listeden seçtiği sonuç (ya da "Diğer")
};
// Durum (status) gönderilmez: yeni kayıtta sunucunun varsayılanı, düzenlemede eski değer kalır. Tür yalnız log_types (log_type gönderilmez)
export type BehaviorDraft = Pick<TargetBehavior, 'title' | 'description' | 'strategies' | 'parent_logging' | 'log_types'>
  & Partial<Pick<TargetBehavior, 'direction' | 'antecedent_options' | 'consequence_options'>>;   // yalnız sunucu destekliyorsa gönderilir

export class BehaviorsNotInstalled extends Error {}

function check<T>(data: T, error: { code?: string; message: string } | null): T {
  if (error) {
    if (['PGRST202', 'PGRST205', '42883', '42P01'].includes(error.code ?? '')) throw new BehaviorsNotInstalled(error.message);
    throw new Error(error.message);
  }
  return data;
}

// Sunucu, silinmiş ya da artık görünmeyen satırı düzeltme isteğine hata vermez, boş yanıt verir: "kaydedildi" sayılmaz
const changed = (rows: unknown[] | null) => { if (!rows?.length) throw new Error(ROW_GONE); };

export async function loadBehaviors(linkId: string): Promise<TargetBehavior[]> {
  const { data, error } = await supabase.from('clinic_target_behaviors').select('*').eq('link_id', linkId).order('started_at', { ascending: true });
  return check((data ?? []) as TargetBehavior[], error)
    .map((b) => ({
      ...b, strategies: Array.isArray(b.strategies) ? b.strategies : [], log_types: behaviorTypes(b),
      ...('antecedent_options' in b ? { antecedent_options: Array.isArray(b.antecedent_options) ? b.antecedent_options : [] } : {}),
      ...('consequence_options' in b ? { consequence_options: Array.isArray(b.consequence_options) ? b.consequence_options : [] } : {}),
    }));
}

export async function loadIncidents(linkId: string): Promise<Incident[]> {
  await openFile(linkId);
  const { data, error } = await fetchAll((a, b) => supabase.from('behavior_incidents').select('*').eq('link_id', linkId)
    .order('occurred_at', { ascending: false }).order('id').range(a, b));   // sayfa sayfa: 1000 satır sınırı
  return check((data ?? []) as Incident[], error).sort((a, b) => byText(b.occurred_at, a.occurred_at));
}

// Boş stratejiler düşer; her biri en çok 200 karakter, en çok 10 (sunucudaki kural)
export const cleanStrategies = (list: string[]) => list.map((s) => s.trim().slice(0, 200)).filter(Boolean).slice(0, MAX_STRATEGIES);

// Aşama 2 sunucuda var mı: hedef davranışın yön sütunu ve müdahale işareti tablosu (bir kez yoklanır; ağ hatasında yeniden)
export type Phase2 = { behavior: boolean; phases: boolean };
let phase2: Promise<Phase2> | null = null;
const absent = (e: { code?: string } | null) => !!e && ['42703', 'PGRST204', '42P01', 'PGRST205', 'PGRST200'].includes(e.code ?? '');
export function phase2Supported(): Promise<Phase2> {
  if (!phase2) {
    phase2 = Promise.all([
      supabase.from('clinic_target_behaviors').select('direction').limit(1),
      supabase.from('clinic_behavior_phases').select('id').limit(1),
    ]).then(([b, p]) => {
      if ((b.error && !absent(b.error)) || (p.error && !absent(p.error))) throw new Error((b.error ?? p.error)!.message);
      return { behavior: !b.error, phases: !p.error };
    });
    phase2.catch(() => { phase2 = null; });
  }
  return phase2;
}

// Sütun yok: PostgREST şema önbelleğinde yok (PGRST204) ya da PostgreSQL (42703)
const noColumn = (e: { code?: string } | null) => !!e && ['PGRST204', '42703'].includes(e.code ?? '');

// newId: yeni kaydın kimliği (çağıran, davranışa sayısal hedef bağlayacaksa verir)
export async function saveBehavior(p: { id?: string; newId?: string; clinic_id: string; link_id: string } & BehaviorDraft): Promise<void> {
  const { id, newId, clinic_id, link_id, direction, antecedent_options, consequence_options, ...rest } = p;
  const types = normLogTypes(rest.log_types);
  const body = { ...rest, log_types: types.length ? types : ['frequency' as LogType], title: rest.title.trim().slice(0, 80),
    description: rest.description.trim().slice(0, 1000), strategies: cleanStrategies(rest.strategies) };
  // Aşama 2 alanları yalnız formda gösterildiyse (sunucu destekliyorsa) gelir
  const extra: Record<string, unknown> = {};
  if (direction) extra.direction = direction;
  if (antecedent_options) extra.antecedent_options = cleanOptions(antecedent_options);
  if (consequence_options) extra.consequence_options = cleanOptions(consequence_options);
  const write = (b: Record<string, unknown>) => (id
    ? supabase.from('clinic_target_behaviors').update(b).eq('id', id).select('id')
    : supabase.from('clinic_target_behaviors').insert({ ...b, ...(newId ? { id: newId } : {}), clinic_id, link_id, started_at: new Date().toISOString() }).select('id'));
  let { data, error } = await write({ ...body, ...extra });
  // Yön, tetikleyici ve sonuç yalnız sunucu desteklediği için formda görünür: yazılamıyorsa sessizce düşürülmez (yönü düşen
  // davranış raporda ters okunurdu). Form bu alanları göstermediyse eski sunucudur: log_types yoksa yalnız ilk tür yazılır.
  if (noColumn(error) && Object.keys(extra).length) throw new Error('Davranış şu an kaydedilemedi. Biraz sonra yeniden dene.');
  if (noColumn(error)) { const { log_types, ...old } = body; ({ data, error } = await write({ ...old, log_type: log_types[0] })); }
  check(null, error);
  if (id) changed(data);
  track(id ? 'behavior.update' : 'behavior.create', { log_type: body.log_types[0], log_types: body.log_types.join('+'), parent_logging: body.parent_logging, strategies: body.strategies.length,
    ...(direction ? { direction } : {}), ...(antecedent_options ? { antecedents: (extra.antecedent_options as string[]).length, consequences: (extra.consequence_options as string[] | undefined)?.length ?? 0 } : {}) });
}

export async function archiveBehavior(id: string) {
  const { data, error } = await supabase.from('clinic_target_behaviors').update({ archived: true }).eq('id', id).select('id');
  changed(check(data, error));
  track('behavior.archive', {});
}

// Arşivden geri al: etkin listeye döner, ebeveyn yeniden bildirebilir (RLS "hedef davranış: klinik" for all; tetikleyici archived'a karışmaz)
export async function restoreBehavior(id: string) {
  const { data, error } = await supabase.from('clinic_target_behaviors').update({ archived: false }).eq('id', id).select('id');
  changed(check(data, error));
  track('behavior.restore', {});
}

// ---------------------------------------------------------------- müdahale işareti ve "bugün olmadı" (Aşama 2)
// Müdahale işareti uzmanın kaydıdır (aile görmez; adı aileye yalnız gönderilen raporla gider). Tablo yoksa null.
export async function loadPhases(linkId: string): Promise<BehaviorPhase[] | null> {
  const read = (cols: string) => supabase.from('clinic_behavior_phases').select(cols).eq('link_id', linkId).order('starts_on', { ascending: true });
  const base = 'id, behavior_id, link_id, starts_on, label, kind, task_id, created_at';
  let { data, error } = await read(`${base}, task_ids`);
  if (noColumn(error)) ({ data, error } = await read(base));   // 20261207100000_phase_task_ids uygulanmadı: tek adım
  if (absent(error)) return null;
  const rows = check((data ?? []) as unknown as (Omit<BehaviorPhase, 'task_ids'> & { task_ids?: string[] | null })[], error);
  return rows.map((p) => ({ ...p, task_ids: phaseTaskIds(p) }));
}

// Dönem birden çok adım tutabiliyor mu (clinic_behavior_phases.task_ids; ortak 20261207100000_phase_task_ids). Bir kez yoklanır.
let phaseMulti: Promise<boolean> | null = null;
export function phaseMultiSupported(): Promise<boolean> {
  if (!phaseMulti) {
    phaseMulti = Promise.resolve(supabase.from('clinic_behavior_phases').select('task_ids').limit(1)).then(({ error }) => {
      if (error && !noColumn(error) && !absent(error)) throw new Error(error.message);
      return !error;
    });
    phaseMulti.catch(() => { phaseMulti = null; });
  }
  return phaseMulti;
}

// Sunucu link_id / clinic_id'yi hedef davranıştan doldurur ve günü (bugün − 730 … + 30), adımları (çocuğa atanmış, ≤ 12) ve
// sayıyı (≤ 20) denetler. task_id = ilk adım (eski sürümler onu okur). Sunucu listeyi tutmuyorsa yalnız tek adım yazılır;
// birden çok adım sessizce düşürülmez, hata verilir (ekran o durumda tek seçim sunar).
export async function savePhase(p: { id?: string; clinic_id: string; link_id: string; behavior_id: string; starts_on: string; label: string; kind: PhaseKind; task_ids: string[] }) {
  const ids = [...new Set(p.task_ids)].slice(0, PHASE_TASK_MAX);
  const multi = await phaseMultiSupported();
  if (!multi && ids.length > 1) throw new Error('Şu an yalnız bir adım bağlanabiliyor. Tek adım seç.');
  const body = { starts_on: p.starts_on, label: p.label.trim().slice(0, 60), kind: p.kind, task_id: ids[0] ?? null, ...(multi ? { task_ids: ids } : {}) };
  const { data, error } = p.id
    ? await supabase.from('clinic_behavior_phases').update(body).eq('id', p.id).select('id')
    : await supabase.from('clinic_behavior_phases').insert({ ...body, behavior_id: p.behavior_id, clinic_id: p.clinic_id, link_id: p.link_id }).select('id');
  if (error?.code === '23505') throw new Error('Bu hedef davranışta o gün zaten bir işaret var; adını düzeltebilirsin.');
  check(null, error);
  if (p.id) changed(data);
  track(p.id ? 'behavior.phase_update' : 'behavior.phase', { kind: p.kind, task: ids.length > 0, tasks: ids.length });
}

export async function deletePhase(id: string) {
  const { error } = await supabase.from('clinic_behavior_phases').delete().eq('id', id);
  check(null, error);
  track('behavior.phase_delete', {});
}

// "Bugün olmadı": ebeveynin işaretlediği, hedef davranışın olmadığı günler (raporda ebeveyn işlem günü). Tablo yoksa null.
export async function loadNoneDays(linkId: string): Promise<NoneDay[] | null> {
  await openFile(linkId);
  const { data, error } = await fetchAll((a, b) => supabase.from('behavior_none_days').select('behavior_id, day').eq('link_id', linkId)
    .order('day').order('behavior_id').range(a, b));
  if (absent(error)) return null;
  return check((data ?? []) as NoneDay[], error);
}

// Tarih biçimleri, kayıt türleri (tablo sütunları, çoklu seçim) ve "Diğer bildirilen olaylar"ın birleşik listesi saf dosyada
// (testi tests/behaviors.test.mjs)
export { dayLabel, timeLabel, typesShown, behaviorTypes, incidentTypes, detailCols, toggleLogType, missingFields, formOrder, minutesLabel } from './behaviorRows';
export { MAX_OPTIONS, OPTION_MAX, OTHER_CHOICE, cleanOptions, strategiesChanged } from './behaviorRows';
