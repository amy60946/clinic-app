// Ebeveynin çocuk kurulumunda verdiği tanışma yanıtları, uzman görünümü (ortak durumlar.md P16.1, `clinic_child_profile`).
// KAPALI hazırlandı (kullanıcı kararı 24 Aralık 2026: geliştirilsin, uzmana sunulmasın): uzaktan ayar `intake_for_clinician` ve
// `uzman-paylasim-v3` onayı olmadan sunucu null döner, bölüm hiç çizilmez. Saf modül, testi tests/childProfile.test.mjs.
// Yanıtlar ebeveynin seçtiği sözle, soru sırasıyla yazılır; düzey sayısı, toplam, "sık görülenler" sıralaması ve renk yok
// (puan ya da tanı gibi okunmasın). Yanıtlanmayan soru satır olmaz. Aile yanıtları (`family`) gelse de okunmaz.

export type IntakeQuestions = Record<string, { title: string; options: Record<string, string> }>;
export type IntakeRow = { key: string; label: string; values: string[] };
export type IntakeView = { updatedAt: string | null; about: IntakeRow[]; week: IntakeRow[] };

const ABOUT: [field: string, question: string, label: string][] = [
  ['routine', 'routine', 'Oturmuş bir günlük düzen var mı?'],
  ['goals', 'goals', 'Ebeveynin hedefleri'],
  ['interests', 'interests', 'Hoşlandıkları'],
  ['motivators', 'motivators', 'Motive eden şeyler'],
  ['works_with', 'therapists', 'Çalıştığı uzmanlar'],
];
const WEEK = ['organizing', 'effort_avoid', 'waiting', 'rules_argue', 'tantrums', 'feelings', 'worry', 'transitions'];

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const cap = (s: string) => s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1);
// "Geçen hafta {ad} ne sıklıkla… işlerini sıraya koymakta zorlandı?" → "İşlerini sıraya koymakta zorlandı"
const weekLabel = (title: string) => cap((title.split('…').pop() ?? '').trim().replace(/\?$/, ''));

export function intakeView(raw: unknown, questions: IntakeQuestions): IntakeView | null {
  if (!isObj(raw) || raw.schema !== 'cocuk-profili-v1') return null;
  // tanınmayan seçenek (yeni sürüm) yazılmaz: ham anahtar ekrana çıkmasın
  const names = (q: string, v: unknown) => (Array.isArray(v) ? v : [v])
    .map((k) => (typeof k === 'string' && Object.hasOwn(questions[q]?.options ?? {}, k) ? questions[q].options[k] : ''))
    .filter(Boolean);
  const about = ABOUT.map(([field, q, label]) => ({ key: field, label, values: names(q, raw[field]) })).filter((r) => r.values.length > 0);
  const freq = isObj(raw.frequency) ? raw.frequency : {};
  const week = WEEK.map((k) => {
    const f = freq[k];
    return { key: k, label: weekLabel(questions[k]?.title ?? ''), values: isObj(f) ? names(k, f.value) : [] };
  }).filter((r) => r.values.length > 0 && r.label);
  if (!about.length && !week.length) return null;
  const at = typeof raw.updated_at === 'string' && !Number.isNaN(Date.parse(raw.updated_at)) ? raw.updated_at : null;
  return { updatedAt: at, about, week };
}
