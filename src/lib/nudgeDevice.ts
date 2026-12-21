import { permissionState } from './notificationState';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { NUDGE_PREFIX, type PlannedNudge } from './nudgeCore';

// Hatırlatmaların cihaz tarafı (iOS / Android): izin ve YEREL bildirim planlama (expo-notifications; sunucu yok).
// Web: nudgeDevice.web.ts (hiçbir şey planlanmaz). Hesap: nudgeCore.ts, eşitleme: nudges.ts.
export type NudgePermission = 'granted' | 'denied' | 'undetermined';
export const nudgeDeviceOn = Platform.OS === 'ios' || Platform.OS === 'android';

const CHANNEL = 'reminders';
async function ensureReminderChannel() {
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Hatırlatmalar', importance: Notifications.AndroidImportance.DEFAULT, sound: null,
  });
}

export async function nudgePermission(): Promise<NudgePermission> {
  try {
    const { status, canAskAgain } = await Notifications.getPermissionsAsync();
    return permissionState(status, Platform.OS === 'android' && Number(Platform.Version) >= 33 && canAskAgain);
  } catch { return 'denied'; }
}

export async function requestNudgePermission(): Promise<NudgePermission> {
  try {
    if (Platform.OS === 'android') await ensureReminderChannel();
    return permissionState((await Notifications.requestPermissionsAsync()).status);
  } catch { return 'denied'; }
}

// Planı cihaza yazar: önce "nudge." ile başlayan bütün planlı bildirimler silinir, sonra yeni plan kurulur.
// `extra` bildirime dokununca gelen veridir (hangi ekran açılacak); metne girmez. Hepsi sessiz (iOS "passive": ekranı uyandırmaz,
// ses yok); deneme bitişi hatırlatması 7 Aralık 2026'da kalktı.
export async function replaceNudges(list: PlannedNudge[], extra: Record<string, string> = {}): Promise<void> {
  const old = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(old.filter((n) => n.identifier.startsWith(NUDGE_PREFIX))
    .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {})));
  if (Platform.OS === 'android' && list.length) await ensureReminderChannel();
  for (const n of list) {
    await Notifications.scheduleNotificationAsync({
      identifier: n.id,
      content: {
        title: n.title, body: n.body, sound: false,
        data: { ...extra, kind: 'nudge', nudge: n.type, id: n.id, ref: n.ref },
        interruptionLevel: 'passive',
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(n.fireAt),
        ...(Platform.OS === 'android' ? { channelId: CHANNEL } : {}),
      },
    });
  }
}
