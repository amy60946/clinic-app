// Hangi işlev hiç çalışmadı? Tarayıcının kendi kapsama ölçümü + kaynak eşlemesi. Kullanım: README "İşlev kapsaması".
//   COV=1 ile çalışan crawl.js / islemler.js OUT klasörüne cov-*.json yazar; sonra:
//   node tools/qa/coverage.js <çalışma klasörü (preview/build.sh, SOURCE_MAPS=1)> <OUT klasörleri...>
const fs = require('fs'), path = require('path');

// Sayfa başına kayıt: yalnız uygulama paketinin (en büyük betik) sayılan aralıkları
exports.recorder = (OUT) => {
  const on = !!process.env.COV; let n = 0;
  if (on) { fs.mkdirSync(OUT, { recursive: true }); fs.readdirSync(OUT).filter((f) => /^cov-.*\.json$/.test(f)).forEach((f) => fs.unlinkSync(path.join(OUT, f))); }
  // Her adımda alınır (take): tarayıcı uzun gezintide bir süredir çalışmayan işlevlerin sayımını bellekten atıyor, sonda tek alış eksik kalır
  const live = new Map();
  const take = async (p) => {
    const s = live.get(p); if (!s) return;
    const { result } = await s.cdp.send('Profiler.takePreciseCoverage').catch(() => ({ result: [] }));
    for (const r of result) { let len = 0; for (const f of r.functions) for (const x of f.ranges) len = Math.max(len, x.endOffset);
      if (len < 1e6 && !s.ids.has(r.scriptId)) continue; if (len >= 1e6) { s.ids.add(r.scriptId); s.len = Math.max(s.len, len); }
      for (const f of r.functions) for (const x of f.ranges) { const k = `${x.startOffset},${x.endOffset}`; s.r.set(k, (s.r.get(k) || 0) + x.count); } }
  };
  return {
    args: on ? ['--js-flags=--no-flush-bytecode'] : [],
    start: async (p) => { if (!on) return; const cdp = await p.context().newCDPSession(p); await cdp.send('Profiler.enable'); await cdp.send('Profiler.startPreciseCoverage', { callCount: true, detailed: true }); live.set(p, { cdp, ids: new Set(), r: new Map(), len: 0 }); },
    take,
    stop: async (p) => { if (!on) return; await take(p); const s = live.get(p); live.delete(p);
      if (s.len) fs.writeFileSync(path.join(OUT, `cov-${process.pid}-${n++}.json`), JSON.stringify({ len: s.len, ranges: [...s.r].map(([k, c]) => [...k.split(',').map(Number), c]) })); },
  };
};

if (require.main === module) {
  const [work, ...outs] = process.argv.slice(2);
  const ROOT = path.join(__dirname, '../..');
  const { TraceMap, eachMapping } = require('@jridgewell/trace-mapping');
  const { parse } = require('@babel/parser');
  const html = fs.readFileSync(path.join(ROOT, 'preview/out/clinic.html'), 'utf8');
  const code = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).sort((a, b) => b.length - a.length)[0];
  const lines = [0]; for (let i = code.indexOf('\n'); i >= 0; i = code.indexOf('\n', i + 1)) lines.push(i + 1);
  const js = path.join(work, 'dist/_expo/static/js/web'); const mapFile = fs.readdirSync(js).find((f) => f.endsWith('.map'));
  const map = new TraceMap(fs.readFileSync(path.join(js, mapFile), 'utf8'));
  // Kayıt başına: noktayı içeren en dar aralığın sayısı; kayıtlardan biri > 0 ise işlev çalıştı
  const recs = outs.flatMap((o) => fs.readdirSync(o).filter((f) => /^cov-.*\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(o, f), 'utf8'))))
    .filter((r) => { if (Math.abs(r.ranges.reduce((m, q) => Math.max(m, q[1]), 0) - code.length) < 8) return true; console.error('başka derlemenin kaydı atlandı'); return false; });
  if (!recs.length) { console.error('kapsama kaydı yok'); process.exit(2); }
  const hits = recs.map((r) => { const a = new Int32Array(code.length + 1); r.ranges.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0])).forEach(([s, e, c]) => a.fill(c, s, e)); return a; });
  // Kaynak konumu → çalışma sayısı. Küçültülmüş kodda bir işlev birden çok yerde (satır içine alınmış) olabilir: herhangi biri yeter.
  const marks = {}; eachMapping(map, (m) => { if (!m.source || !/\/src\//.test(m.source) || /node_modules/.test(m.source)) return;
    const off = lines[m.generatedLine - 1] + m.generatedColumn; (marks[m.source] ??= []).push([m.originalLine * 1e4 + m.originalColumn, hits.some((h) => h[off] > 0)]); });
  const FN = /^(ArrowFunctionExpression|FunctionExpression|FunctionDeclaration|ObjectMethod|ClassMethod)$/;
  const at = (l) => l.line * 1e4 + l.column;
  const inner = (n, out = [], top = true) => { if (!n || typeof n.type !== 'string') return out; if (!top && FN.test(n.type)) { out.push([at(n.loc.start), at(n.loc.end)]); return out; }
    for (const k in n) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach((x) => inner(x, out, false)); else if (v && typeof v === 'object') inner(v, out, false); } return out; };
  const sources = map.sources.filter((s) => s && /\/src\//.test(s) && !/node_modules/.test(s));
  const out = []; let total = 0, ran = 0;
  for (const s of sources) {
    const rel = s.slice(s.lastIndexOf('/src/') + 1); const file = path.join(work, rel);
    if (!fs.existsSync(file) || !/\.tsx?$/.test(rel)) continue;
    const same = fs.existsSync(path.join(ROOT, rel)) && fs.readFileSync(path.join(ROOT, rel), 'utf8') === fs.readFileSync(file, 'utf8');
    if (!same) continue;   // önizlemede yerine deneme sürümü konan dosya (supabase, store, googleAuth …)
    const text = fs.readFileSync(file, 'utf8'); const src = text.split('\n');
    const ast = parse(text, { sourceType: 'module', plugins: ['typescript', 'jsx'] });
    const walk = (n, up) => {
      if (!n || typeof n.type !== 'string') return;
      if (FN.test(n.type) && n.body) {
        const b = n.body.type === 'BlockStatement' ? n.body.body[0] : n.body;
        if (b) {
          // İlk deyim çalıştıysa işlev çağrılmıştır; içindeki öteki işlevlerin konumları sayılmaz
          const nested = FN.test(b.type) ? [[at(b.loc.start), at(b.loc.end)]] : inner(b), A = at(b.loc.start), Z = at(b.loc.end);
          const pts = (marks[s] || []).filter(([o]) => o >= A && o < Z && !nested.some(([x, y]) => o > x && o < y));
          if (pts.length) {
            const ok = pts.some((q) => q[1]); total++; if (ok) ran++;
            else if (!up) out.push({ file: rel, line: n.loc.start.line, text: src[n.loc.start.line - 1].trim().slice(0, 130), len: n.loc.end.line - n.loc.start.line + 1 });
            if (!ok) up = true;   // içindekiler ayrıca yazılmaz
          }
        }
      }
      for (const k in n) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach((x) => walk(x, up)); else if (v && typeof v === 'object') walk(v, up); }
    };
    walk(ast.program, false);
  }
  fs.writeFileSync(path.join(outs[0], 'kapsama.json'), JSON.stringify(out, null, 1));
  console.log(`işlev: ${total} · çalışan: ${ran} (%${Math.round((100 * ran) / total)}) · hiç çalışmayan: ${total - ran} (${out.length} ayrı yer)`);
  const by = {}; out.forEach((x) => { by[x.file] = (by[x.file] || 0) + 1; });
  Object.entries(by).sort((a, b) => b[1] - a[1]).forEach(([f, n]) => console.log(String(n).padStart(4), f));
}
