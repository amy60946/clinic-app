// Leikki Uzman tanıtım sitesi (leikki.com.tr/uzman). İki iş: (1) önceki adres mercek.moyoapp.com.tr yönlendirmeden aynı dosyaları
// sunar: /x → /uzman/x (gönderilmiş e-postalardaki simge /assets/icon.png dahil). (2) kayıtlar (uzman/assets/motion/*) için kısmi
// istek (HTTP Range) desteği. Cloudflare sabit dosyalarda Range'e
// 200 ve dosyanın tamamıyla yanıt verir; Chrome böyle bir videoda ileri atlayamaz ve tur düğmeleri başa sarar (24 Aralık 2026).
// Buraya yalnız wrangler.mercek.jsonc `run_worker_first` yolları ve dosyası olmayan yollar gelir; ötekiler sabit dosyadan yanıtlanır.
// Testi tests/mercekWorker.test.mjs
function parcaAyir(range, boy) {   // "bytes=a-b" | "bytes=a-" | "bytes=-n" → [a, b]; tek aralık değilse null, dışındaysa false
  const m = /^bytes=(\d*)-(\d*)$/.exec((range || '').trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;
  if (m[1] === '') { const n = Number(m[2]); return n === 0 || boy === 0 ? false : [Math.max(0, boy - n), boy - 1]; }
  const a = Number(m[1]), b = m[2] === '' ? boy - 1 : Math.min(Number(m[2]), boy - 1);
  if (m[2] !== '' && Number(m[2]) < a) return null;
  return a >= boy ? false : [a, b];
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (/^mercek\./.test(url.hostname) && !/^\/uzman(\/|$)/.test(url.pathname)) { url.pathname = `/uzman${url.pathname}`; request = new Request(url, request); }
    const range = request.headers.get('range');
    const video = /^\/uzman\/assets\/motion\/[^/]+\.(mp4|webm)$/.test(url.pathname);
    if (!video || (request.method !== 'GET' && request.method !== 'HEAD')) return env.ASSETS.fetch(request);
    const h = new Headers(request.headers); h.delete('range'); h.delete('if-range');
    const res = await env.ASSETS.fetch(new Request(request, { headers: h }));
    if (res.status !== 200) return res;
    const headers = new Headers(res.headers); headers.set('Accept-Ranges', 'bytes');
    const ifRange = request.headers.get('if-range');
    // dosya bu arada değiştiyse (If-Range eski etiketi taşıyorsa) parça değil bütünü gider
    if (!range || request.method === 'HEAD' || (ifRange && ifRange !== res.headers.get('etag'))) return new Response(res.body, { status: 200, headers });
    const buf = await res.arrayBuffer(), p = parcaAyir(range, buf.byteLength);
    if (p === null) return new Response(buf, { status: 200, headers });
    if (p === false) { headers.set('Content-Range', `bytes */${buf.byteLength}`); headers.delete('Content-Length'); return new Response(null, { status: 416, headers }); }
    headers.set('Content-Range', `bytes ${p[0]}-${p[1]}/${buf.byteLength}`);
    headers.set('Content-Length', String(p[1] - p[0] + 1));
    return new Response(buf.slice(p[0], p[1] + 1), { status: 206, headers });
  },
};
