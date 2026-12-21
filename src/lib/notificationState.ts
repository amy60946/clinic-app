// Android 13+ bazen ilk istekten önce de "denied" döndürür.
export function permissionState(status: string, canPrompt = false) {
  if (status === 'granted') return 'granted';
  return status === 'undetermined' || canPrompt ? 'undetermined' : 'denied';
}

export type PushResult = 'ok' | 'denied' | 'off' | 'unavailable' | 'undetermined';

export function pushSwitch(result: PushResult) {
  return { enabled: result === 'ok', disabled: result === 'unavailable' };
}
