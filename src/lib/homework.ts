// Seans kaydındaki "aileye ev ödevi" (C): Takip Planı'nın "Aileye gönder" özetiyle aynı maddeler (publishItems) ve aynı gönderim
// (care_plan_publish_selected). Ayrıca seans öncesi özet için bekleyen öneriler ve değerlendirme zamanı gelen hedefler.
import { loadPlan, loadModuleGoals, loadPublished, loadDraftToken, publishPlan, publishSeen, type SeenPlan } from './plan';
import { assertDraftsSeen, draftKeys, listSuggestions, type Client } from './clinic';
import { groupSuggestions, visibleGroup, publishItems, reviewDue, type PubItem } from './planCore';
import type { Task } from './metrics';

const COLORS = ['#2C4A9A', '#2F7D4A', '#9A6B00', '#7A3E9D', '#B3263E', '#1F7A8C'];

export type Homework = {
  items: PubItem[] | null;      // null: eski sunucu (gönderilmiş sürüm yok) — tek gönderim
  groups: { id: string | null; title: string; color: string; hidden: boolean }[];
  pending: { title: string }[];
  reviewDue: { title: string }[];
  seen: SeenPlan;   // özetin dayandığı sürüm (gönderirken denetlenir)
};

// `tasks` bir söz de olabilir: plan ve öneriler adımları beklemeden okunur (seans penceresi; "Moyo Mercek: G2")
export async function loadHomework(client: Client, tasks: Task[] | Promise<Task[]>, today: string): Promise<Homework> {
  const tasksP = Promise.resolve(tasks);
  tasksP.catch(() => {});   // hata aşağıda await ile gelir; o âna dek "yakalanmadı" uyarısı çıkmasın
  const token = await loadDraftToken(client.link_id);   // önce imza, sonra okuma
  const [plan, sugg] = await Promise.all([
    loadPlan({ kind: 'link', linkId: client.link_id, clinicId: client.clinic_id }),
    listSuggestions(client.link_id),   // okunamazsa hata: sunucu bekletilmeyen her taslağı gönderir, görülmeyen taslak gitmesin
  ]);
  const ids = plan.modules.map((m) => m.id);
  const [links, pub] = await Promise.all([
    plan.legacy ? Promise.resolve(null) : loadModuleGoals(ids),
    loadPublished(client.link_id),
  ]);
  const groups = groupSuggestions(sugg, await tasksP, today).filter((r) => visibleGroup(r, today));
  const live = plan.goals.filter((g) => !g.archived);
  return {
    items: pub ? publishItems({ goals: plan.goals, modules: plan.modules, groups, changes: sugg, pub, links }) : null,
    groups: plan.goals.map((g, i) => ({ id: g.id, title: g.title, color: COLORS[i % COLORS.length], hidden: !g.shared })),
    pending: sugg.filter((s) => s.status === 'pending').map((s) => ({ title: s.title })),
    reviewDue: live.filter((g) => reviewDue(g, today)).map((g) => ({ title: g.title })),
    seen: { token, drafts: draftKeys(sugg) },
  };
}

export async function sendHomework(linkId: string, hold: string[], legacy: boolean, seen: SeenPlan): Promise<void> {
  if (!legacy) return publishSeen(linkId, hold, seen);
  await assertDraftsSeen(linkId, seen.drafts);
  return publishPlan(linkId);
}
