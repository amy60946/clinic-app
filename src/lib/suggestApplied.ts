// Hedef davranış formu › öneriler ile ad uyumu (7 Aralık 2026, kullanıcı isteği: "öneriler girilen / güncellenen hedef davranışla
// sistematik olarak uyumlu kalsın"). Saf modül (React ve JSON yok; testi tests/suggestApplied.test.mjs).
// Uzman bir kütüphane kaydının (key) önerilerini forma eklediyse (açıklama, strateji, tetikleyici, sonuç) ve sonra hedef davranışın
// adını başka bir kayda (ya da eşleşmeyen bir ada) çevirdiyse, eklenenlerden hâlâ DEĞİŞTİRİLMEDEN duranlar "artık" sayılır;
// uzmana sorulur, onaylarsa formdan çıkarılır. Uzmanın kendi yazdıkları ve düzelttikleri dokunulmaz.
import type { LibraryEntry } from './behaviorSuggest.ts';
import { lowerTr } from './trCase.ts';

export type AppliedForm = { description: string; strategies: string[]; antecedents: string[]; consequences: string[] };
export type Applied = { key: string; description: string | null; strategies: string[]; antecedents: string[]; consequences: string[] };
export type Leftovers = { description: boolean; strategies: string[]; antecedents: string[]; consequences: string[]; count: number };
type ListField = 'strategies' | 'antecedents' | 'consequences';
const LISTS: ListField[] = ['strategies', 'antecedents', 'consequences'];

const norm = (s: string) => lowerTr(s.trim());
const has = (list: string[], v: string) => !!v.trim() && list.some((x) => norm(x) === norm(v));
const empty = (key: string): Applied => ({ key, description: null, strategies: [], antecedents: [], consequences: [] });

// Eklenen değerleri kaydeder; anahtar değiştiyse eski kayıttan hiçbir şey taşınmaz
export function record(applied: Applied | null, key: string, patch: Partial<Omit<Applied, 'key'>>): Applied {
  const base = applied && applied.key === key ? applied : empty(key);
  const out: Applied = { ...base, description: patch.description !== undefined ? patch.description : base.description };
  for (const f of LISTS) {
    const add = (patch[f] ?? []).filter((v) => v.trim());
    out[f] = [...base[f]];
    for (const v of add) if (!has(out[f], v)) out[f].push(v);
  }
  return out;
}

// Düzenlemede: formda kütüphane önerisiyle aynı duran değerler (önceden öneriden eklenmiş sayılır); yoksa null
export function derive(entry: Pick<LibraryEntry, 'key' | 'description' | 'strategies' | 'antecedents' | 'consequences'> | null,
  form: AppliedForm): Applied | null {
  if (!entry) return null;
  const description = entry.description && form.description.trim() && norm(form.description) === norm(entry.description) ? form.description : null;
  const out: Applied = { ...empty(entry.key), description };
  for (const f of LISTS) out[f] = form[f].filter((v) => has(entry[f] ?? [], v));
  return description || LISTS.some((f) => out[f].length) ? out : null;
}

// Eklenenlerden formda hâlâ değiştirilmeden duranlar
export function leftovers(applied: Applied | null, form: AppliedForm): Leftovers {
  const none: Leftovers = { description: false, strategies: [], antecedents: [], consequences: [], count: 0 };
  if (!applied) return none;
  const description = !!applied.description && !!form.description.trim() && norm(form.description) === norm(applied.description);
  const out: Leftovers = { ...none, description };
  for (const f of LISTS) out[f] = form[f].filter((v) => has(applied[f], v));
  out.count = (description ? 1 : 0) + LISTS.reduce((n, f) => n + out[f].length, 0);
  return out;
}

// Artıklar çıkarılmış form: açıklama yalnız hâlâ eklenen metinse boşalır; listelerde uzmanın kendi yazdıkları sırasıyla kalır
export function strip(form: AppliedForm, applied: Applied | null): AppliedForm {
  const left = leftovers(applied, form);
  const out: AppliedForm = { ...form, description: left.description ? '' : form.description };
  for (const f of LISTS) out[f] = form[f].filter((v) => !has(left[f], v));
  return out;
}

// Ad başka bir kayda (ya da eşleşmeyen bir ada) döndü ve önceki kayıttan eklenenler duruyor
export function isStale(applied: Applied | null, currentKey: string | null, form: AppliedForm): boolean {
  return !!applied && applied.key !== currentKey && leftovers(applied, form).count > 0;
}

// "açıklama, 3 strateji, 2 tetikleyici, 1 sonuç"
export function summary(left: Leftovers): string {
  return [
    left.description ? 'açıklama' : '',
    left.strategies.length ? `${left.strategies.length} strateji` : '',
    left.antecedents.length ? `${left.antecedents.length} tetikleyici` : '',
    left.consequences.length ? `${left.consequences.length} sonuç` : '',
  ].filter(Boolean).join(', ');
}
