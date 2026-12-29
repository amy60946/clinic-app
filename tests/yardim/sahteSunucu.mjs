// Veri katmanını (src/lib/*) sahte sunucuyla çalıştırır: './supabase' yerine aşağıdaki istemci, ekran kütüphanelerine bağlı
// dosyaların yerine boş modül gelir. handler({ table | rpc, op, args, filters, range }) → { data, error }.
import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const stub = (code) => ({ shortCircuit: true, url: `data:text/javascript,${encodeURIComponent(code)}` });
const STUBS = { access: 'export const knowLinks = () => {}, openFile = async () => {}, openChild = async () => {};', supabase: 'export const supabase = globalThis.__sahte;', track: 'export const track = () => {};', theme: 'export const colors = new Proxy({}, { get: () => "" });' };
registerHooks({
  resolve(spec, ctx, next) {
    const name = spec.match(/^\.{1,2}\/(?:.*\/)?([a-zA-Z]+)$/)?.[1];
    if (name && STUBS[name] && ctx.parentURL?.includes('/src/')) return stub(STUBS[name]);
    if (spec.startsWith('.') && ctx.parentURL?.startsWith('file:') && !/\.\w+$/.test(spec)) {
      const base = fileURLToPath(new URL(spec, ctx.parentURL));
      for (const e of ['.ts', '.tsx']) if (existsSync(base + e)) return { shortCircuit: true, url: pathToFileURL(base + e).href };
    }
    return next(spec, ctx);
  },
  load(url, ctx, next) {
    if (url.endsWith('.json')) return { shortCircuit: true, format: 'module', source: `export default ${readFileSync(fileURLToPath(url), 'utf8')};` };
    // Node'un tür silmesi yalnız tür olan içe aktarmaları bırakır; TypeScript onları atar
    if (/\/src\/.*\.tsx?$/.test(url)) {
      const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
      return { shortCircuit: true, format: 'module', source: outputText };
    }
    return next(url, ctx);
  },
});

export const calls = [];
let handler = () => ({ data: [], error: null });
export const setServer = (h) => { calls.length = 0; handler = h; };
const answer = async (q) => { calls.push(q); return { data: [], error: null, ...(await handler(q)) }; };
const query = (q) => new Proxy({}, {
  get(_t, k) {
    if (k === 'then') return (ok, bad) => answer(q).then(ok, bad);
    return (...args) => query(['insert', 'update', 'delete', 'upsert'].includes(k) ? { ...q, op: k, args }
      : k === 'range' ? { ...q, range: args } : { ...q, filters: [...q.filters, [k, ...args]] });
  },
});
globalThis.__sahte = {
  from: (table) => query({ table, op: 'select', args: [], filters: [] }),
  rpc: (rpc, args) => query({ rpc, op: 'rpc', args, filters: [] }),
};
