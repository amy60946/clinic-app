// Seans notlarının kendiliğinden kaydı (saf; testi tests/sessionRecord.test.mjs). Üç kural:
// 1. Kayıt sunucudan okunmadan hiçbir şey yazılmaz (`ready`): okunamayan not boş sanılıp üstüne yazılmasın.
// 2. Yalnız bu ekranda değişen alanlar yazılır: aynı seans iki cihazda açıkken öteki cihazın yazdığı alan korunur.
// 3. Yazılamayan alan "değişti" olarak kalır; "Yeniden dene" yalnız kaydı yeniden yazar (aileye gönderimi tekrarlamaz).
import type { SessionRecord, HomeworkItem } from './sessionCore';

export type RecordFields = Pick<SessionRecord, 'attendees' | 'observation' | 'worked' | 'next_step' | 'agenda' | 'homework'>;
export type RecordPatch = Partial<RecordFields>;
export const EMPTY_RECORD: RecordFields = { attendees: [], observation: '', worked: '', next_step: '', agenda: [], homework: [] };

// Gönderilen ev ödevleri yalnız eklenir (gönderilmiş madde listeden düşmez)
export const addHomework = (cur: HomeworkItem[], sent: HomeworkItem[]): HomeworkItem[] =>
  [...cur.filter((h) => !sent.some((x) => x.kind === h.kind && x.id === h.id)), ...sent];

// Seans notu henüz yok: satır hiç yok ya da yalnız "Aileye not" gönderildiği için açılmış. Ekranda duran hazır gündem ilk notla yazılır
export const isBlankRecord = (r: (RecordFields & { note_to_family?: string | null }) | null | undefined): boolean =>
  !r || (!!r.note_to_family && !r.attendees?.length && !r.observation && !r.worked && !r.next_step && !r.agenda?.length && !r.homework?.length);

// Sunucudaki kaydın üstüne değişen alanlar. Sunucudaki işlev bütün alanları yazdığı için (gönderilmeyen alan boşalır) tam kayıt döner.
// `seed`: kayıt hiç yokken ekranda duran hazır gündem gibi değerler; kayıt varsa kullanılmaz.
export function mergeRecord(server: RecordFields | null, patch: RecordPatch, seed: RecordPatch = {}): RecordFields {
  const base = isBlankRecord(server) ? { ...EMPTY_RECORD, ...seed } : server!;
  return {
    attendees: patch.attendees ?? base.attendees ?? [],
    observation: patch.observation !== undefined ? patch.observation : base.observation ?? '',
    worked: patch.worked !== undefined ? patch.worked : base.worked ?? '',
    next_step: patch.next_step !== undefined ? patch.next_step : base.next_step ?? '',
    agenda: patch.agenda ?? base.agenda ?? [],
    homework: patch.homework ? addHomework(base.homework ?? [], patch.homework) : base.homework ?? [],
  };
}

export type SaverState = 'saving' | 'pending' | 'saved' | 'error';
export type RecordSaver = {
  ready(): void;                         // kayıt okundu (ya da kaydın olmadığı kesin)
  change(patch: RecordPatch): boolean;   // false: kayıt henüz okunmadı, değişiklik alınmadı
  dirty(): boolean;                      // yazılmayı bekleyen ya da yazılmakta olan değişiklik var
  flush(): Promise<boolean>;             // bekleyen her şey yazıldıysa true
  discard(): void;
};
export function createRecordSaver(save: (patch: RecordPatch) => Promise<void>, onState: (s: SaverState) => void = () => {}): RecordSaver {
  let isReady = false;
  let waiting: RecordPatch = {};
  let flying: Promise<boolean> | null = null;
  let dropped = false;   // bırakıldı (seans silindi / kaydetmeden kapatıldı): yoldaki yazma hata verirse geri konmaz, yinelenmez
  const dirty = () => Object.keys(waiting).length > 0;
  const write = () => {
    const patch = waiting;
    waiting = {};
    onState('saving');
    const run: Promise<boolean> = save(patch).then(
      () => { onState(dirty() ? 'pending' : 'saved'); return true; },
      () => { if (dropped) return true; waiting = { ...patch, ...waiting }; onState('error'); return false; },   // bu arada yazılan yeni değer korunur
    ).finally(() => { if (flying === run) flying = null; });
    flying = run;
    return run;
  };
  return {
    ready() { isReady = true; },
    change(patch) {
      if (!isReady) return false;
      dropped = false;
      waiting = { ...waiting, ...patch };
      onState('pending');
      return true;
    },
    dirty: () => dirty() || (!!flying && !dropped),
    async flush() {
      for (;;) {
        while (flying) await flying;
        if (!dirty()) return true;
        if (!(await write())) return false;   // yazarken gelen değişiklik de bitene kadar döner
      }
    },
    discard() { waiting = {}; dropped = true; },
  };
}
