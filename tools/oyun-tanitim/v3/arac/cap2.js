// cap.js + zaman çizelgesi: "at N <komut>" bir sonraki rec'in N. karesinde (sanal saat durmadan) çalışır.
// Komutlar: dbg … · wait ms · click x y · tap x y · drag x1 y1 x2 y2 ms · shot ad · rec klasör sn fps [x1 y1 x2 y2]
//           at N dbg … | at N tap x y | at N click x y | at N mdrag x1 y1 x2 y2 kare   (rec içinde)
//           vt sn fps : sanal saatle ilerlet, kare kaydetme (ısınma)
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-gl=angle'] });
  const p = await b.newPage({ viewport: { width: +(process.env.W||1280), height: +(process.env.H||720) }, deviceScaleFactor: +(process.env.DSF||1) });
  await p.addInitScript((CONT) => {
    const rn = performance.now.bind(performance), rd = Date.now;
    let virt = false, base = 0, off = 0, q = [], drift = 0;   // CONT: vt bitince zaman sıçramaz (gerçek saat − birikmiş fark)
    const ro = window.requestAnimationFrame.bind(window);
    performance.now = () => virt ? base + off : rn() - drift;
    Date.now = () => virt ? rd0 + base + off : rd() - drift;
    let rd0 = 0;
    window.requestAnimationFrame = cb => { if (virt) { q.push(cb); return q.length; } return ro(cb); };
    window.__vt = {
      start() { base = rn() - drift; off = 0; rd0 = (rd() - drift) - base; virt = true; },
      step(ms) { off += ms; const cbs = q; q = []; const t = base + off; for (const cb of cbs) { try { cb(t); } catch (e) { console.log('rAF err', e && e.message); } } return cbs.length; },
      stop() { if (CONT) drift = rn() - (base + off); virt = false; const cbs = q; q = []; for (const cb of cbs) ro(cb); },
    };
  }, process.env.CONT === '1');
  let lastFlow = '', lastGather = '', lastRun = ''; const vars = {};
  p.on('console', m => { const t = m.text(); if (t.includes('PofiDebug] flow')) { lastFlow = t; return; } if (t.includes('PofiDebug] run ')) lastRun = t; if (t.includes('PofiDebug] gather hedef')) { lastGather = t; if (!process.env.GLOG) return; } if (t.includes('PofiDebug] ok') && !process.env.LOG) return; if (t.includes('PofiDebug') || process.env.LOG) console.log('C:', t.slice(0,400)); });
  p.on('pageerror', e => console.log('ERR', e.message.slice(0, 200)));
  const t0 = Date.now();
  await p.goto(process.env.URL || 'http://localhost:8765/index.html');
  await p.waitForFunction(() => window.unityInstance, null, { timeout: 300000 });
  console.log('yüklendi', ((Date.now()-t0)/1000).toFixed(1), 'sn');
  await p.waitForTimeout(3000);
  const dbg = x => p.evaluate(x => window.unityInstance.SendMessage('Bootstrap', 'PofiDebug', x), x);
  const ring = (x, y) => p.evaluate(([x, y]) => { let d = document.getElementById('__dot'); if (!d) { d = document.createElement('div'); d.id = '__dot'; d.style.cssText = 'position:fixed;z-index:99999;width:46px;height:46px;border-radius:50%;background:rgba(255,255,255,.45);border:3px solid #fff;box-shadow:0 2px 10px rgba(0,0,0,.35);pointer-events:none'; document.body.appendChild(d); } d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.opacity = '1'; d.style.transform = 'translate(-50%,-50%)'; window.__dotN = 14; }, [x, y]);
  let sched = [];   // {f, cmd, args}
  let hold = false;   // hold on: sanal saat hiç bırakılmaz (komutlar arası gerçek kare yok; geçici yazılar kaybolmaz)
  const stepFrame = async (fps) => { let k = 0; for (let tries = 0; tries < 50 && k === 0; tries++) { k = await p.evaluate(ms => window.__vt.step(ms), 1000/fps); if (!k) await p.waitForTimeout(5); } };
  for (const raw of process.argv[2].split(';')) {
    const s = raw.trim(); if (!s) continue; const [cmd, ...a] = s.split(/\s+/);
    if (cmd === 'dbg') await dbg(a.join(' '));
    else if (cmd === 'wait') await p.waitForTimeout(+a[0]);
    else if (cmd === 'click') { await p.mouse.click(+a[0], +a[1]); await p.waitForTimeout(400); }
    else if (cmd === 'tap') { await ring(+a[0], +a[1]); await p.mouse.click(+a[0], +a[1]); await p.waitForTimeout(150); }
    else if (cmd === 'drag') { await p.mouse.move(+a[0], +a[1]); await p.mouse.down(); const n=20; for (let i=1;i<=n;i++){ await p.mouse.move(+a[0]+(a[2]-a[0])*i/n, +a[1]+(a[3]-a[1])*i/n); await p.waitForTimeout((+a[4]||600)/n); } await p.mouse.up(); }
    else if (cmd === 'shot') { const t=Date.now(); await p.screenshot({ path: a[0] + '.png', timeout: 180000 }); console.log('shot', a[0], Date.now()-t, 'ms'); }
    else if (cmd === 'at') sched.push({ f: +a[0], cmd: a[1], args: a.slice(2) });
    else if (cmd === 'find') {   // find AD: sol bölümdeki en üstteki yeşil düğme (Yaptım) → vars[AD]
      const f = require('path').join(__dirname, `_find${process.pid}.png`);
      await p.screenshot({ path: f, timeout: 180000 });
      const out = require('child_process').execFileSync('python3', ['-I', __dirname + '/findgreen.py', f, String(+(process.env.DSF||1))]).toString().trim();
      console.log('find', a[0], out);
      const m = out.split(/\s+/).map(Number); if (m.length >= 2 && !isNaN(m[0])) vars[a[0]] = { x: m[0], y: m[1] };
    }
    else if (cmd === 'press') { const v = vars[a[0]] || { x: +a[0], y: +a[1] }; await p.mouse.move(v.x, v.y); await p.mouse.down(); console.log('press', v.x, v.y); }
    else if (cmd === 'release') { await p.mouse.up(); }
    else if (cmd === 'clickv') { const v = vars[a[0]]; if (v) { await p.mouse.click(v.x, v.y); console.log('clickv', v.x, v.y); } else console.log('clickv: yok', a[0]); }
    else if (cmd === 'lane1') {   // koşuda orta şeride geç
      for (let i = 0; i < 3; i++) {
        lastRun = ''; await dbg('run state'); await p.waitForTimeout(300);
        const m = /şerit (-?[\d.,]+)/.exec(lastRun); if (!m) break; const l = parseFloat(m[1].replace(',', '.'));
        console.log('şerit', l);
        if (l < 0.6) await dbg('run right'); else if (l > 1.4) await dbg('run left'); else break;
        await p.waitForTimeout(400);
      }
    }
    else if (cmd === 'idb') {   // idb dump | idb patch: PlayerPrefs (IndexedDB /idbfs) içinde görev becerisi "strength" → boş (aynı uzunluk)
      const res = await p.evaluate(async (mode) => {
        const db = await new Promise((ok, no) => { const r = indexedDB.open('/idbfs'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
        const tx = db.transaction('FILE_DATA', 'readwrite'); const st = tx.objectStore('FILE_DATA');
        const keys = await new Promise(ok => { const r = st.getAllKeys(); r.onsuccess = () => ok(r.result); });
        const out = { keys: keys.map(String), hits: [] };
        for (const k of keys) {
          if (!String(k).endsWith('PlayerPrefs')) continue;
          const rec = await new Promise(ok => { const r = st.get(k); r.onsuccess = () => ok(r.result); });
          const c = rec.contents; let txt = ''; for (let i = 0; i < c.length; i++) txt += String.fromCharCode(c[i]);
          out.size = c.length;
          const re = /strength|Skill|skill/g; let m;
          while ((m = re.exec(txt))) out.hits.push(txt.slice(Math.max(0, m.index - 12), m.index + 22));
          out.keysIn = (txt.match(/pofi\.[a-z]+\.[A-Za-z0-9_-]*/g) || []).slice(0, 20);
          if (mode === 'patch') {
            let n = 0; const re2 = /(kill\\?"\s*:\s*\\?)"strength(\\?)"/g;
            const patched = txt.replace(/(kill\\?":\\?)"strength\\?"/g, (all, pre) => { n++; return all.replace('strength', '        '); });
            const arr = new Uint8Array(patched.length); for (let i = 0; i < patched.length; i++) arr[i] = patched.charCodeAt(i);
            rec.contents = arr; rec.timestamp = new Date();
            await new Promise(ok => { const r = st.put(rec, k); r.onsuccess = () => ok(); });
            out.patched = n;
          }
        }
        await new Promise(ok => { tx.oncomplete = ok; });
        return out;
      }, a[0] || 'dump');
      console.log('idb', JSON.stringify(res).slice(0, 2500));
    }
    else if (cmd === 'hold') { if (a[0] === 'on' && !hold) { await p.evaluate(() => window.__vt.start()); hold = true; } else if (a[0] === 'off' && hold) { hold = false; await p.evaluate(() => window.__vt.stop()); } console.log('hold', a[0]); }
    else if (cmd === 'freeze') { await p.evaluate(() => window.__vt.start()); await p.waitForTimeout(+(a[0]||1500)); console.log('donduruldu'); }
    else if (cmd === 'idbfix') {   // Unity'den çık (aynı kökenden görsel sayfası), IndexedDB'yi düzelt, oyunu yeniden aç
      const base = (process.env.URL || 'http://localhost:8765/index.html').replace(/index\.html$/, '');
      for (let i = 0; i < 40; i++) {   // önce sahte sunucunun görevleri PlayerPrefs'e yazılmış olsun (strength ≥ 2 kez)
        const c = await p.evaluate(async () => {
          const db = await new Promise((ok, no) => { const r = indexedDB.open('/idbfs'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
          const st = db.transaction('FILE_DATA', 'readonly').objectStore('FILE_DATA');
          const keys = await new Promise(ok => { const r = st.getAllKeys(); r.onsuccess = () => ok(r.result); });
          let n = 0;
          for (const k of keys) { if (!String(k).endsWith('PlayerPrefs')) continue; const rec = await new Promise(ok => { const r = st.get(k); r.onsuccess = () => ok(r.result); }); let t = ''; for (let j = 0; j < rec.contents.length; j++) t += String.fromCharCode(rec.contents[j]); n += (t.match(/strength/g) || []).length; }
          return n;
        });
        if (c >= 2) { console.log('idbfix: kayıtta strength', c); break; }
        await p.waitForTimeout(2000);
      }
      await p.goto(base + 'keyart.jpg'); await p.waitForTimeout(2500);
      const n = await p.evaluate(async () => {
        const db = await new Promise((ok, no) => { const r = indexedDB.open('/idbfs'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
        const tx = db.transaction('FILE_DATA', 'readwrite'); const st = tx.objectStore('FILE_DATA');
        const keys = await new Promise(ok => { const r = st.getAllKeys(); r.onsuccess = () => ok(r.result); });
        let n = 0, left = 0;
        for (const k of keys) {
          if (!String(k).endsWith('PlayerPrefs')) continue;
          const rec = await new Promise(ok => { const r = st.get(k); r.onsuccess = () => ok(r.result); });
          const c = rec.contents; let txt = ''; for (let i = 0; i < c.length; i++) txt += String.fromCharCode(c[i]);
          const patched = txt.replace(/(kill\\*":\\*)"strength(\\*)"/g, (all) => { n++; return all.replace('strength', '        '); });
          left = (patched.match(/strength/g) || []).length;
          const arr = new Uint8Array(patched.length); for (let i = 0; i < patched.length; i++) arr[i] = patched.charCodeAt(i);
          rec.contents = arr; rec.timestamp = new Date();
          await new Promise(ok => { const r = st.put(rec, k); r.onsuccess = () => ok(); });
        }
        await new Promise(ok => { tx.oncomplete = ok; });
        return { n, left };
      });
      console.log('idbfix', JSON.stringify(n));
      await p.goto(process.env.URL || 'http://localhost:8765/index.html');
      await p.waitForFunction(() => window.unityInstance, null, { timeout: 300000 }); await p.waitForTimeout(3000); console.log('yeniden açıldı');
    }
    else if (cmd === 'resize') { await p.setViewportSize({ width: +a[0], height: +a[1] }); await p.waitForTimeout(1500); console.log('boyut', a[0], a[1]); }
    else if (cmd === 'vshot') {   // sanal saatte tek kare ilerlet ve o kareyi kaydet (oyun ekran görüntüsü sırasında ilerlemez)
      if (!hold) await p.evaluate(() => window.__vt.start());
      await stepFrame(30);
      const t = Date.now(); await p.screenshot({ path: a[0] + '.png', timeout: 240000 });
      if (!hold) await p.evaluate(() => window.__vt.stop());
      console.log('vshot', a[0], Date.now() - t, 'ms');
    }
    else if (cmd === 'reload') {
      await p.reload(); await p.waitForFunction(() => window.unityInstance, null, { timeout: 300000 }); await p.waitForTimeout(3000); console.log('reload tamam');
    }
    else if (cmd === 'gridscan') {   // gridscan x0 z0 yarı adım: her noktada tp + "gather state" → yakındaki toplama hedefi
      const [x0, z0, half, st] = a.map(Number);
      for (let x = x0 - half; x <= x0 + half + 1e-6; x += st)
        for (let z = z0 - half; z <= z0 + half + 1e-6; z += st) {
          await dbg(`tp ${x.toFixed(2)} ${z.toFixed(2)} 0`); await p.waitForTimeout(900);
          lastGather = ''; await dbg('gather state'); await p.waitForTimeout(250);
          const m = /hedef=(-?\d+)/.exec(lastGather); if (m && +m[1] >= 0) console.log('grid', x.toFixed(1), z.toFixed(1), 'hedef', m[1]);
        }
    }
    else if (cmd === 'hintsoff') {   // ipucu balonundaki "Geç" → "Kapat" (birkaç deneme; zaten kapalıysa zararsız)
      for (let i = 0; i < (+a[0] || 5); i++) { await dbg('tap Geç'); await p.waitForTimeout(1200); await dbg('tap Kapat'); await p.waitForTimeout(1500); }
    }
    else if (cmd === 'clean') {   // hikâye/sinema/seviye kutlaması bitene kadar: story off + Hadi! + dismiss; 3 kez üst üste temizse dur
      let ok = 0;
      for (let i = 0; i < (+a[0] || 40) && ok < 3; i++) {
        await dbg('story off'); await dbg('tap Hadi!'); await dbg('dismiss'); await p.waitForTimeout(1500);
        lastFlow = ''; await dbg('flow'); await p.waitForTimeout(300);
        const clean = /hikâye=False/.test(lastFlow) && /sinema=False/.test(lastFlow) && /meşgul=False/.test(lastFlow);
        ok = clean ? ok + 1 : 0;
      }
      console.log('clean', ok >= 3 ? 'tamam' : 'olmadı', lastFlow);
    }
    else if (cmd === 'vt' || cmd === 'rec') {
      const save = cmd === 'rec';
      const dir = save ? a[0] : null, secs = +(save ? a[1] : a[0]), fps = +((save ? a[2] : a[1]) || 30);
      let start = 0;
      if (save) { fs.mkdirSync(dir, { recursive: true }); start = fs.readdirSync(dir).filter(f => /^\d{4}\.png$/.test(f)).length; }
      const dr = save && a.length >= 7 ? a.slice(3, 7).map(Number) : null;
      const ease = t => t < 0.5 ? 2*t*t : 1 - Math.pow(-2*t + 2, 2) / 2;
      if (!hold) await p.evaluate(() => window.__vt.start());
      const n = Math.round(secs*fps), t = Date.now();
      if (dr) { await p.mouse.move(dr[0], dr[1]); await p.mouse.down(); }
      let pendUp = null, md = null;
      for (let i = 0; i < n; i++) {
        if (pendUp) { await p.mouse.up(); pendUp = null; }
        for (const e of sched.filter(e => e.f === i)) {
          if (e.cmd === 'dbg') { await dbg(e.args.join(' ')); console.log('at', i, 'dbg', e.args.join(' ')); }
          else if (e.cmd === 'tap' || e.cmd === 'click') { const x = +e.args[0], y = +e.args[1]; if (e.cmd === 'tap') await ring(x, y); await p.mouse.move(x, y); await p.mouse.down(); pendUp = true; console.log('at', i, e.cmd, x, y); }
          else if (e.cmd === 'clickv') { const v = vars[e.args[0]]; if (v) { await p.mouse.move(v.x, v.y); await p.mouse.down(); pendUp = true; console.log('at', i, 'clickv', v.x, v.y); } }
          else if (e.cmd === 'mdrag') { md = { x1: +e.args[0], y1: +e.args[1], x2: +e.args[2], y2: +e.args[3], n: +e.args[4], i0: i }; await p.mouse.move(md.x1, md.y1); await p.mouse.down(); }
        }
        if (md) { const k = Math.min(1, (i - md.i0 + 1) / md.n), e2 = ease(k); await p.mouse.move(md.x1 + (md.x2-md.x1)*e2, md.y1 + (md.y2-md.y1)*e2); if (k >= 1) { await p.mouse.up(); md = null; } }
        if (dr) { const e = ease((i + 1) / n); await p.mouse.move(dr[0] + (dr[2]-dr[0])*e, dr[1] + (dr[3]-dr[1])*e); }
        await stepFrame(fps);
        await p.evaluate(() => { const d = document.getElementById('__dot'); if (d && window.__dotN > 0) { window.__dotN--; d.style.opacity = String(Math.min(1, window.__dotN / 10)); d.style.transform = `translate(-50%,-50%) scale(${1 + (14 - window.__dotN) * 0.04})`; } });
        if (save) await p.screenshot({ path: `${dir}/${String(start + i).padStart(4,'0')}.png`, timeout: 180000 });
        if (process.env.SNAP && !save && (i % +process.env.SNAP === 0)) await p.screenshot({ path: `${process.env.SNAPDIR||'.'}/vt${String(i).padStart(4,'0')}.png` });
      }
      if (pendUp) await p.mouse.up();
      if (dr || md) await p.mouse.up();
      if (!hold) await p.evaluate(() => window.__vt.stop());
      sched = [];
      console.log(cmd, dir || '', n, 'kare', ((Date.now()-t)/1000).toFixed(0), 'sn');
    }
  }
  await b.close();
})();
