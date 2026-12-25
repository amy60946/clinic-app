// Uygulama hata kaydı, saf bölüm (ortak akislar.md 9.1, durumlar.md P25; testi tests/errorLog.test.mjs). Giden satır yalnız:
// gün, sürüm, derleme, sistem sürümü, ekran, tür, sınıf ve kendi kodumuzdaki işlev adı. Hata iletisi, yığın, adres, kimlik GİTMEZ.
import { isOurMessage, NETWORK } from './errors.ts';

export type ErrorKind = 'screen' | 'uncaught' | 'server';
export type ErrorRow = { day: string; version: string; build: number; os: number; screen: string; kind: ErrorKind; cls: string; place: string };

const MAX_ROWS = 20;
const MAX_AGE_DAYS = 7;
const CLASSES = ['Error', 'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'URIError', 'EvalError', 'AggregateError', 'Invariant',
  'NotFoundError', 'QuotaExceededError', 'SecurityError', 'ChunkLoadError'];

// Türkiye günü (yaz saati yok, her zaman UTC+3)
export const errorDay = (ms: number) => new Date(ms + 3 * 3600_000).toISOString().slice(0, 10);

export function errorClass(e: unknown): string {
  const name = (e as { name?: unknown } | null | undefined)?.name;
  if (name === 'Invariant Violation') return 'Invariant';
  return typeof name === 'string' && CLASSES.includes(name) ? name : 'other';
}

// Beklenen durum hata sayılmaz: bağlantı yokluğu, sunucunun bilerek döndürdüğü ileti (P0…, Türkçe metin) ve sunucu istemcisinin
// kendi hataları (onlar yanıttan `server` olarak yazılır). İleti yalnız burada, cihazda okunur. Moyo'daki kuralla aynı.
export function isExpected(e: unknown): boolean {
  const { code, status, name, message } = (e ?? {}) as { code?: unknown; status?: unknown; name?: unknown; message?: unknown };
  if (/^P0/.test(String(code ?? '')) || typeof status === 'number' || /^(Auth|Storage|Postgrest|Functions)\w*Error$/.test(String(name))) return true;
  const m = typeof e === 'string' ? e : message;
  return typeof m === 'string' && (NETWORK.test(m) || /load failed/i.test(m) || isOurMessage(m));
}

/* ---- Yığından yer: kendi kodumuzdaki ilk işlev ya da bileşen ---- */
const LIBRARY = new Set((
  // React ve React Native
  'beginWork completeWork completeUnitOfWork throwException throwOnInvalidObjectType attemptEarlyBailoutIfNoScheduledUpdate callComponentRender '
  + 'batchedUpdates processDispatchQueue executeDispatch dispatchEvent dispatchDiscreteEvent dispatchContinuousEvent dispatchSetState dispatchReducerAction '
  + 'useState useReducer useEffect useLayoutEffect useInsertionEffect useMemo useCallback useRef useContext useImperativeHandle useSyncExternalStore use '
  + 'createElement jsx jsxs jsxProd scheduleCallback runWithFiberInDEV createChild createFiberFromTypeAndProps '
  + 'View Text ScrollView Pressable TouchableOpacity TouchableHighlight TouchableWithoutFeedback Modal FlatList VirtualizedList CellRenderer Image TextInput '
  + 'SafeAreaView SafeAreaProvider StatusBar ActivityIndicator RefreshControl KeyboardAvoidingView AnimatedComponent AnimatedComponentWrapper AppContainer '
  + 'Svg Path Line Rect Circle Shape Icon Suspense Fragment StrictMode Unknown Switch BlurView '
  + '__callFunction __guard __invokeCallback callFunctionReturnFlushedQueue invokeCallbackAndReturnFlushedQueue flushedQueue _callTimer callTimers callImmediates emit '
  + '_receiveSignal _performSideEffectsForTransition _performTransitionSideEffects onResponderRelease onResponderGrant '
  // Metro, Babel, söz (promise) yardımcıları
  + 'global metroRequire loadModuleImplementation guardedLoadModule metroImportDefault metroImportAll asyncGeneratorStep _asyncToGenerator _next _throw _loop '
  + '_callSuper _createClass _construct _inherits _wrapNativeSuper tryCatch invoke maybeInvokeDelegate step fulfilled rejected tryCallOne tryCallTwo handle handleResolved doResolve '
  // dilin kendi işlevleri
  + 'map forEach filter reduce find findIndex some every sort flatMap from parse stringify then catch finally apply call bind next push concat join split replace test exec '
  + 'get set Promise Object Array Module Function eval anonymous undefined value constructor render componentDidMount componentDidUpdate componentWillUnmount '
  + 'getDerivedStateFromProps getDerivedStateFromError componentDidCatch'
).split(' '));
const REACT_INNER = /^(renderWith|renderRoot|(update|mount|rerender|replay)(Function|Class|Host|Memo|ForwardRef|SimpleMemo|Suspense|Context|Reducer|State|Effect|Ref|Callback|Fragment|Child|WorkInProgress|Fiber)\w*$|perform(Work|Sync|Unit|Concurrent)|workLoop|flush(Sync|Passive|Layout|Mutation|Spawned|Pending|Work|Queue|Root)|commit(Root|Hook|Passive|Layout|Mutation|Before|Host|Class|Attach|Detach|Deletion|Update|Reappear|Unmount|DoubleInvoke)|recursivelyTraverse|reconcile|processRootSchedule|finishClassComponent|invokeGuardedCallback|reactStack|react_stack)/;
const NAME = /^[A-Za-z_$][A-Za-z0-9_$]{2,59}$/;

// Tek yığın satırı → işlev adı. V8 / Hermes: "at saveTask (…:1:23)"; Safari / Firefox: "saveTask@…:1:23"
function frameName(line: string): string | null {
  if (/native|<anonymous>/.test(line)) return null;
  const raw = (/^\s*at (?:async )?(?:new )?(.+?) \(.*:\d+:\d+\)\s*$/.exec(line) ?? /^\s*([^@\s]+)@.*:\d+:\d+\s*$/.exec(line))?.[1];
  if (!raw) return null;
  const parts = raw.replace(/ \[as .*$/, '').replace(/[/<]+$/, '').split('.').map((p) => p.replace(/^\?anon_\d+_?/, ''));
  const last = parts[parts.length - 1];
  return /^(render|componentDid\w+|componentWillUnmount|constructor)$/.test(last) && parts.length > 1 ? parts[parts.length - 2] : last;
}
const own = (name: string | null | undefined): name is string => !!name && NAME.test(name) && !LIBRARY.has(name) && !REACT_INNER.test(name);

export function errorPlace(e: unknown, componentStack?: string | null): string {
  const { stack, message } = (e ?? {}) as { stack?: unknown; message?: unknown };
  if (typeof stack === 'string') {
    // yığın çoğu motorda iletiyle başlar; iletinin içindeki bir satır işlev adı sanılmasın
    const at = typeof message === 'string' && message ? stack.indexOf(message) : -1;
    for (const line of (at >= 0 ? stack.slice(at + (message as string).length) : stack).split('\n')) {
      const name = frameName(line);
      if (own(name)) return name;
    }
  }
  for (const line of (componentStack ?? '').split('\n')) {
    const name = /^\s*(?:at |in )?([A-Z][A-Za-z0-9_$]*)/.exec(line)?.[1];
    if (own(name)) return name;
  }
  return 'other';
}

/* ---- Sunucu çağrısı ---- */
// İstek adresinden yalnız işlevin ya da tablonun adı; veritabanı ve Edge Function dışındaki istekler (giriş, dosya) kaydedilmez
export function serverPlace(url: string): string | null {
  const rest = /\/rest\/v1\/(?:rpc\/)?([A-Za-z0-9_]+)/.exec(url);
  if (rest) return rest[1];
  const edge = /\/functions\/v1\/([A-Za-z0-9_-]+)/.exec(url);
  return edge ? `edge_${edge[1].replace(/-/g, '_').toLowerCase()}` : null;
}
// null: beklenen yanıt. İşlevlerimizin bilerek verdiği ret P0001 dışındaki kodlarla da gelir (42501, 22023…); Türkçe metninden
// ya da kısa anahtarından ('session_in_past') tanınır. Edge Function'ın 4xx yanıtı da reddir (yetki, yok ve çok sık istek dışında).
export function serverClass(status: number, body: unknown, edge = false): string | null {
  const { code: c, message, error } = (body ?? {}) as { code?: unknown; message?: unknown; error?: unknown };
  const code = typeof c === 'string' ? c : '', text = typeof message === 'string' ? message : error;
  if (/^P0/.test(code) || (typeof text === 'string' && (isOurMessage(text) || (status < 500 && /^[a-z]+(_[a-z0-9]+)+$/.test(text))))) return null;
  if (code === '57014' || status === 408 || status === 504) return 'timeout';
  if (code === '42501' || status === 401 || status === 403) return 'permission';
  if (['PGRST202', 'PGRST205', '42883', '42P01'].includes(code) || status === 404) return 'missing';
  if (status === 429) return 'rate_limit';
  if (/^2[23]/.test(code) || status === 400 || status === 422) return edge ? null : 'invalid';
  return edge && status < 500 ? null : 'server';
}

/* ---- Kuyruk ---- */
type Store = { read: () => Promise<string | null>; write: (v: string) => Promise<unknown>; remove: () => Promise<unknown> };
type Env = () => Omit<ErrorRow, 'day' | 'kind' | 'cls' | 'place'>;
type Send = (rows: ErrorRow[]) => Promise<boolean>;   // false: bağlantı yok, satırlar kalsın

// Bayrak son bilinen hâliyle cihazda durur: kayıt anahtarı varsa açık, yoksa kapalı (girişten önceki hata da böyle yazılabilir).
export function createErrorLog({ store, env, now = Date.now }: { store: Store; env: Env; now?: () => number }) {
  let on: boolean | null = null;   // null: cihazdaki kayıt daha okunmadı
  let rows: ErrorRow[] = [];
  let seen = new Set<string>();    // bu açılışta görülenler
  let send: Send | null = null;
  let sending = false;

  const saved = (raw: string): ErrorRow[] => {
    const oldest = errorDay(now() - MAX_AGE_DAYS * 86400_000);
    try {
      const list: unknown = JSON.parse(raw);
      return Array.isArray(list) ? list.filter((r) => typeof r?.day === 'string' && r.day >= oldest && typeof r.place === 'string')
        .map(({ day, version, build, os, screen, kind, cls, place }) => ({ day, version, build, os, screen, kind, cls, place })) : [];
    } catch { return []; }
  };
  const ready = store.read().catch(() => null).then((raw) => {
    if (on === false) return;
    if (on === null) on = raw !== null;
    if (!on) { rows = []; seen.clear(); return; }
    rows = [...(raw ? saved(raw) : []), ...rows].slice(0, MAX_ROWS);
  });
  let disk: Promise<unknown> = ready;
  const persist = () => (disk = disk.then(() => (on ? store.write(JSON.stringify(rows)) : undefined)).catch(() => {}));

  async function flush() {
    await disk;
    if (!on || !send || sending || !rows.length) return;
    sending = true;
    const batch = rows.slice();
    const done = await send(batch).catch(() => false);
    sending = false;
    if (!done) return;
    rows = rows.filter((r) => !batch.includes(r));
    await persist();
    if (rows.length) flush();
  }

  return {
    active: () => on !== false,
    // Dönen söz: satır cihaza yazıldı (uygulama kapanmadan önce beklenir)
    record(kind: ErrorKind, cls: string, place: string): Promise<unknown> {
      if (on === false) return Promise.resolve();
      const at = env(), id = [kind, cls, place, at.screen].join('|');
      if (seen.has(id) || rows.length >= MAX_ROWS) return Promise.resolve();
      seen.add(id);
      rows.push({ day: errorDay(now()), ...at, kind, cls, place });
      const written = persist();
      flush();
      return written;
    },
    setOn(next: boolean) {
      if (!next) {
        if (on === false) return Promise.resolve();
        on = false; rows = []; seen = new Set();
        disk = disk.then(() => (on ? undefined : store.remove())).catch(() => {});
        return disk as Promise<void>;
      }
      if (on !== true) { on = true; persist(); }
      return flush();
    },
    // Yalnız oturum açıkken gönderilir (sunucu oturumsuz çağrıyı almaz)
    connect(fn: Send) { send = fn; return () => { if (send === fn) send = null; }; },
  };
}
