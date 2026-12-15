import html
INK='#171717'; G='#6E6E73'; FAINT='#C9C9CC'; MUT='#8E8E94'
DAYS=list(range(1,16)); TODAY=15; WE={5,6,12,13}; MON={7,14}
GOOD=('Olumlu · azalıyor','ok'); SAME=('Değişmedi','mut'); BAD=('Olumsuz · uzuyor','bad')
# gün → olay sayısı (None: kayıt yok, 0: "Bugün olmadı")
B=[dict(t='Ekranı kapatırken ağlama',sub='ABC · azaltılacak',kind='n',d={1:1,2:None,3:2,4:0,5:None,6:1,7:0,8:None,9:1,10:0,11:None,12:None,13:0,14:0},
        big='5',unit='olay',prev='9',tag=GOOD,arrow='↓ 9\'dan',stage='Eğilim · 12 hafta',old_v='2',old=[1,None,2,0,None,1,0,None,1,0,None,None,0,0]),
   dict(t='Kardeşine vurma',sub='Sıklık · azaltılacak',kind='n',d={1:1,2:0,3:None,4:1,5:2,6:None,7:0,8:1,9:None,10:0,11:1,12:None,13:1,14:0},
        big='7',unit='olay',prev='6',tag=SAME,arrow='≈ 6\'dan',stage='Eğilim · 12 hafta',old_v='2',old=[1,0,None,1,2,None,0,1,None,0,1,None,1,0]),
   dict(t='Yatma saati direnci',sub='Süre · azaltılacak',kind='dk',d={1:None,2:10,3:None,4:15,5:None,6:None,7:12,8:None,9:20,10:None,11:18,12:None,13:9,14:None},
        big='14 dk',unit='ortalama / olay',prev='ort. 9 dk',tag=BAD,arrow='↑ 9 dk\'dan',stage='Eğilim · 9 hafta',old_v='13,5',old=[None,10,None,15,None,None,12,None,20,None,18,None,9,None])]
OMER=dict(t='Ödev başında masadan kalkma',sub='Sıklık · azaltılacak',kind='n',d={5:2,6:None,7:1,8:0,9:None,10:2,11:1,12:None,13:0,14:2},start=5,
        big='8',unit='olay',stage='İlk izlenim · 10 gün',tag=None)

def dhd(days):
    return '<div class="dhd">'+''.join(f'<span class="{"we" if d in WE else ""}{" now" if d==TODAY else ""}">{d}</span>' for d in days)+'</div>'
def span(s): return [d for d in DAYS if d>=s.get('start',1)]
def col(v,kind,today=False):
    if today: return '<i><b class="tdy"></b></i>'
    if v is None: return '<i><b class="nr"></b></i>'
    if v==0: return '<i><b class="zero"></b></i>'
    if kind=='n':
        k=min(v,4); return '<i><span class="stk">'+''.join('<b class="u"></b>' for _ in range(k))+'</span></i>'
    h=max(4,round(min(v,30)/30*32)); return f'<i><b class="dur" style="height:{h}px"></b></i>'
def cols(s):
    ds=span(s)
    return f'<div class="wrapv"><div class="hcols">'+''.join(col(s['d'].get(d),s['kind'],d==TODAY) for d in ds)+'</div>'+dhd(ds)+'</div>'
def heat(v,today=False):
    if today: return '<i><b class="h tdy"></b></i>'
    if v is None: return '<i><b class="nr"></b></i>'
    lv=0 if v==0 else (1 if v<=1 else 2 if v<=2 else 3)
    return f'<i><b class="h h{lv}"></b></i>'
def heats(s):
    ds=span(s); f=(lambda v: v if v is None or s['kind']=='n' else (0 if v==0 else 1 if v<=10 else 2 if v<=15 else 3))
    return '<div class="wrapv"><div class="hmarks">'+''.join(heat(f(s['d'].get(d)),d==TODAY) for d in ds)+'</div>'+dhd(ds)+'</div>'
def recs(s):
    ds=[d for d in span(s) if d!=TODAY]; r=sum(1 for d in ds if s['d'].get(d) is not None); return len(ds),r,len(ds)-r
def tagh(s):
    if not s.get('tag'): return ''
    t,c=s['tag']; return f'<span class="tg {c}">{t}</span>'
def capt(s):
    n,r,x=recs(s)
    if 'prev' not in s: return f'{n} günde <b>{s["big"]} olay</b> · {r} kayıtlı gün · {x} gün kayıt yok'
    return f'önceki 14 gün <b>{s["prev"]}</b> → son 14 gün <b>{s["big"] if s["kind"]=="n" else s["big"]}</b> · {x} gün kayıt yok'
def tagrow(s): return f'<div class="tgr">{tagh(s)}</div>' if s.get('tag') else ''
def head(s,right):
    return f'<div class="tp"><div class="tl"><b>{s["t"]}</b><div class="s">{s["sub"]}</div><span class="stg">{s["stage"]}</span></div>{right}<span class="chev">›</span></div>'
def num(s,arrow=False):
    a=f'<em class="ar {s["tag"][1] if s.get("tag") else "mut"}">{s["arrow"]}</em>' if arrow and s.get('arrow') else ''
    note='14 gün' if 'prev' in s else f'{recs(s)[0]} gün'
    sm=f'olay · {note}' if s['kind']=='n' else 'ort. / olay'
    return f'<div class="tv"><b>{s["big"]}</b><small>{sm}</small>{a}</div>'
def card(s,V):
    if V=='B0':
        right='<div class="tv"><b>'+s["old_v"]+'</b><small>son hafta</small></div>'
        tg=('<div class="vcap">'+tagh(s)+'</div>') if s.get("tag") else ''
        return '<div class="c">'+head(s,right)+'<div class="viz">'+spark(s["old"])+'</div>'+tg+'</div>'
    if V=='HD1': return f'<div class="c">{head(s,num(s))}<div class="viz">{cols(s)}</div><div class="vcap">{capt(s)}</div>{tagrow(s)}</div>'
    if V=='HD2':
        n,r,x=recs(s)
        return f'<div class="c">{head(s,num(s,True))}<div class="vcap">{tagh(s)} {"<span class=sep>·</span>" if s.get("tag") else ""}{r} kayıtlı gün, {x} gün kayıt yok</div></div>'
    return f'<div class="c">{head(s,num(s))}<div class="viz">{heats(s)}</div><div class="vcap">{capt(s)}</div>{tagrow(s)}</div>'
def spark(vals,W=300,H=44):
    mx=max(v for v in vals if v is not None) or 1; n=len(vals); X=lambda i:4+i*(W-8)/(n-1); Y=lambda v:4+(1-v/mx)*(H-8)
    o=f'<line x1="4" x2="{W-4}" y1="{H/2}" y2="{H/2}" stroke="{FAINT}" stroke-dasharray="1 3"/>'; seg=[]
    def flush():
        nonlocal o
        if len(seg)>1: o+=f'<polyline fill="none" stroke="{INK}" stroke-width="1.8" points="'+' '.join(f'{X(i):.1f},{Y(v):.1f}' for i,v in seg)+'"/>'
        elif seg: o+=f'<circle cx="{X(seg[0][0]):.1f}" cy="{Y(seg[0][1]):.1f}" r="2.4" fill="{INK}"/>'
    for i,v in enumerate(vals):
        if v is None: flush(); seg.clear()
        else: seg.append((i,v))
    flush()
    return f'<svg class="ln" viewBox="0 0 {W} {H}" width="{W}" height="{H}">{o}</svg>'
def legend(kind='n',heat_=False):
    if heat_: it=[('<b class="h h0"></b>','0 (bugün olmadı)'),('<b class="h h1"></b>','1'),('<b class="h h2"></b>','2'),('<b class="h h3"></b>','3 ve üstü (sürede koyu = uzun)'),('<b class="nr"></b>','kayıt yok'),('<b class="h tdy"></b>','15 · bugün, sayılmaz')]
    else: it=[('<span class="stk"><b class="u"></b></span>','bir olay'),('<b class="dur" style="height:11px"></b>','süre: boy = dakika'),('<b class="zero"></b>','"Bugün olmadı" · 0 olay'),('<b class="nr"></b>','kayıt yok'),('<b class="tdy sm"></b>','15 · bugün, sayılmaz')]
    return '<div class="leg">'+''.join(f'<span><i class="li">{a}</i>{b}</span>' for a,b in it)+'</div>'
ICON=dict(Rutin='<path d="M6 9h11l-2.5-2.5M18 15H7l2.5 2.5"/>',Davranış='<circle cx="12" cy="12" r="5"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3"/>',
 Gelişim='<rect x="5" y="5" width="6" height="6" rx="1"/><rect x="13" y="5" width="6" height="6" rx="1"/><rect x="5" y="13" width="6" height="6" rx="1"/><rect x="13" y="13" width="6" height="6" rx="1"/>',Notlar='<path d="M18 13v5H6V6h5M16 5l3 3-6 6h-3v-3z"/>')
def tabbar(): return '<div class="tabbar">'+''.join(f'<span class="{"on" if k=="Gelişim" else ""}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">{v}</svg>{k}</span>' for k,v in ICON.items())+'</div>'
BELL='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 17V11a6 6 0 0112 0v6l1.5 2h-15zM10 21h4"/></svg>'
def top(name): return f'<div class="st"><b>9:41</b><span>●●● ▮</span></div><div class="top"><span class="rb">≡</span><b>{name} <small>⌄</small></b><span class="rb">{BELL}</span></div>'
def phone(name,inner,cls=''): return f'<div class="phone {cls}">{top(name)}{inner}{tabbar() if "sheeted" not in cls else ""}</div>'
def ozet(V,list_=B,name='Nazlı',extra=''):
    per='son 10 gün' if list_ is not B else 'son 14 gün'
    return phone(name,f'<div class="scr"><div class="ptabs"><span class="on">Özet</span><span>Rapor</span></div><div class="sech">Hedef davranışlar <small>{per}</small></div>{"".join(card(s,V) for s in list_)}{extra}</div>')
def fig(n,title,body,cap=''): return f'<figure><figcaption class="ft"><b>{n}</b> {title}</figcaption>{body}'+(f'<p class="cap">{cap}</p>' if cap else '')+'</figure>'
def weekline():
    v=[6,7,5,8,6,7,5,6,4,5,3,2]; W,H=330,120; n=len(v); X=lambda i:26+i*(W-36)/(n-1); Y=lambda x:10+(1-x/8)*(H-34)
    o=''.join(f'<line x1="26" x2="{W-10}" y1="{Y(k):.1f}" y2="{Y(k):.1f}" stroke="#EBEBEC"/><text x="20" y="{Y(k)+3:.1f}" font-size="9" text-anchor="end" fill="{MUT}">{k}</text>' for k in (0,4,8))
    px=(X(10)+X(11))/2
    o+=f'<line x1="{px:.1f}" x2="{px:.1f}" y1="6" y2="{H-24}" stroke="{INK}" stroke-dasharray="3 3"/><text x="{px-4:.1f}" y="14" font-size="9" text-anchor="end" fill="{INK}">Önceden uyarı…</text>'
    o+=f'<polyline fill="none" stroke="{INK}" stroke-width="1.8" stroke-linejoin="round" points="'+' '.join(f'{X(i):.1f},{Y(x):.1f}' for i,x in enumerate(v))+'"/>'
    o+=''.join(f'<circle cx="{X(i):.1f}" cy="{Y(x):.1f}" r="2.2" fill="{INK}"/>' for i,x in enumerate(v))
    o+=f'<text x="26" y="{H-8}" font-size="9" fill="{MUT}">1. hafta</text><text x="{W-10}" y="{H-8}" font-size="9" text-anchor="end" fill="{MUT}">12. hafta</text>'
    return f'<svg class="ln" viewBox="0 0 {W} {H}" width="{W}" height="{H}">{o}</svg>'
def sheet():
    s=B[0]
    inner=(f'<div class="dim"></div><div class="sheet"><div class="grab"></div><div class="shd"><div><b>{s["t"]}</b><div class="s">{s["sub"]}</div><span class="stg">{s["stage"]}</span></div><span class="cls">×</span></div>'
      f'<div class="bigrow"><b class="bn">5</b><span>olay · son 14 gün</span>{tagh(s)}</div>{cols(s)}{legend()}<div class="vcap">{capt(s)}</div>'
      f'<div class="box eval"><b>BULGU</b>Son 14 günde 5 olay; önceki 14 günde 9. "Önceden uyarı ve zamanlayıcı" 8 gün önce başladı.</div>'
      f'<div class="sub">12 haftalık seyir · haftalık olay</div>{weekline()}<p class="fn">Raporun 1. bölümündeki grafik: düzey, eğilim ve dönem çizgisiyle okunur.</p>'
      f'<div class="box adv"><b>ÖNERİ</b>Bugünkü yaklaşımı sürdürün.</div><p class="raw" style="text-align:right"><b>Raporda 12 hafta ›</b></p></div>')
    return phone('Nazlı',inner,'sheeted')

CSS=open(__import__('os').path.join(__import__('os').path.dirname(__file__),'style.css')).read()+'''
.tv b{font-size:24px;font-weight:750;line-height:1.05;font-variant-numeric:tabular-nums}.tv small{font-size:11px;color:var(--mut)}
.hcols,.hmarks{display:flex;align-items:flex-end;height:38px;border-bottom:1px solid var(--line)}.hmarks{align-items:center;height:22px;border:0}
.hcols i,.hmarks i{width:17px;flex:none;display:flex;justify-content:center;align-items:flex-end}.hmarks i{align-items:center}
.stk{display:flex;flex-direction:column-reverse;gap:2px;margin-bottom:2px}.u{display:block;width:11px;height:6px;border-radius:2px;background:#6E6E73}
.dur{display:block;width:11px;border-radius:3px 3px 0 0;background:#6E6E73;margin-bottom:0}
.zero{display:block;width:5px;height:5px;border-radius:3px;background:#6E6E73;margin-bottom:1px}
.nr{display:block;width:7px;height:2px;border-radius:1px;background:var(--faint);margin-bottom:4px}
.tdy{display:block;width:11px;height:30px;border:1.2px dashed #8E8E94;border-radius:3px;margin-bottom:1px}.tdy.sm{height:11px}
.h{display:block;width:14px;height:14px;border-radius:3px}.h0{background:#fff;box-shadow:inset 0 0 0 1px #C9C9CC}.h1{background:#D6D6DB}.h2{background:#9E9EA4}.h3{background:#55555A}.h.tdy{border:1.2px dashed #8E8E94;background:transparent;margin:0}
.hmarks .nr{margin:0}
.li{display:inline-flex;align-items:flex-end;justify-content:center;width:16px;height:14px}.li .tdy{height:11px}.li .zero,.li .nr{margin-bottom:2px}
.tg{display:inline-block;font-size:11.5px;font-weight:700;border-radius:99px;padding:1px 8px;margin-left:2px;white-space:nowrap}.tg.ok{background:var(--okbg);color:var(--ok)}.tg.bad{background:#FDE8E6;color:#B3261E}.tg.mut{background:var(--inset);color:var(--mut)}
.ar{font-style:normal;font-size:12px;font-weight:700;margin-top:2px}.ar.ok{color:var(--ok)}.ar.bad{color:#B3261E}.ar.mut{color:var(--mut)}.sep{color:var(--faint);margin:0 4px}
.tgr{margin-top:5px}.sheet{padding-bottom:44px}.bigrow{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;margin:4px 0 8px}.bn{font-size:30px;font-weight:800}.bigrow span{color:var(--mut);font-size:13px}
.box.adv{background:var(--inset)}.box.eval{background:var(--okbg)}
.prob{counter-reset:p;list-style:none;padding:0;margin:0;display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}.prob li{background:#fff;border-radius:14px;padding:11px 13px;font-size:14px}.prob li b{display:block}
'''
legN=legend(); legH=legend(heat_=True)
b0=fig('0','Bugünkü kart',ozet('B0'),'Sayı "son hafta", çizgi son 14 gün; her kart kendi en yüksek değerine göre çizilir; kayıt girilmeyen gün çizgiyi koparır.')
hd1=(fig('HD1','Sayı + sütun (önerim)',ozet('HD1',extra=f'<div class="c">{legN}</div>'),'Her kutu bir olay (süre türünde sütun boyu dakika, en çok 30 dk). Kartlar aynı ölçekte: 2 olay her kartta aynı boyda.')
    +fig('HD1','Az verili danışan',ozet('HD1',[OMER],'Ömer'),'Karşılaştırma yok (iki 14 günlük dönem gerekir); kaç gün kayıt girildiği yazar.')
    +fig('HD1','Açılan pencere',sheet(),'Üstte karttaki sayı ve sütunlar, altında rapordaki 12 haftalık çizgi ve dönem çizgisi.'))
hd2=fig('HD2','Yalnız sayı + yön',ozet('HD2'),'En sade. Dalgalanma ve hangi günlerde olay olduğu görünmez.')+fig('HD2','Az verili danışan',ozet('HD2',[OMER],'Ömer'))
hd3=fig('HD3','Sayı + takvim kareleri',ozet('HD3',extra=f'<div class="c">{legH}</div>'),'Koyuluk = olay sayısı (süre türünde dakika). Tam sayı kareden okunmaz.')+fig('HD3','Az verili danışan',ozet('HD3',[OMER],'Ömer'))
page=f'''<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Moyo Mercek: HD · hedef davranış kartı alternatifleri</title><style>{CSS}</style></head><body>
<header><div><span class="demo">Sayılar örnektir</span><h1>Gelişim › Özet: hedef davranış kartı</h1>
<p>Moyo Mercek: HD · telefon ekranı çizimleri. Bugünkü çizgi yerine üç seçenek. Rapordaki çizgi grafik her seçenekte kalır; değişen yalnız Özet'teki kart ve açılan pencerenin üst kısmı.</p></div></header>
<nav><a href="#o">Öneri ve sorular</a><a href="#s0">Bugünkü kart</a><a href="#s1">HD1</a><a href="#s2">HD2</a><a href="#s3">HD3</a><a href="#kar">Karşılaştırma</a><a href="#kay">Kaynaklar</a></nav>
<main>
<h2 id="o">Öneri ve sorular</h2>
<ul class="kar">
<li><b><i>HD</i>Önerim: HD1, sayı + sütun</b>Büyük sayı son 14 gün (bugün hariç). Sütunlarda her kutu bir olay; kayıt yok kısa çizgi, "Bugün olmadı" taban noktası, bugün kesikli. Renk yalnız etikette.</li>
<li><b><i>S1</i>Süre türünde büyük sayı ne olsun?</b>Önerim: <b>olay başına ortalama dakika</b> ("14 dk · 6 olay"). Seçenekler: toplam dakika (sıklıkla karışır) ya da ortanca (rapordaki haftalık değer; "ortanca" kelimesi ebeveyn dışı okurda da zor).</li>
<li><b><i>S2</i>Karşılaştırma 14 gün mü?</b>Önerim: hedef davranışta <b>14 gün ↔ önceki 14 gün</b> (olaylar seyrek; Moyo'daki etiket kuralıyla aynı: iki dönemde de en az 3 olay ve %30 fark yoksa renk yok). Rutinde 7 gün kalır; iki listenin başlığında süre yazar.</li>
<li><b><i>S3</i>Açılan pencere</b>Üstte karttaki gösterim, altında rapordaki 12 haftalık çizgi (dönem çizgisiyle). Uzun dönem okuması çizgide kalır.</li>
</ul>
<h2 id="s0">Bugünkü kart ve sorunları</h2>
<ul class="prob"><li><b>1 · Ölçek karttan karta değişir</b>Her kart kendi en yüksek değerine göre çizilir: 1'den 2'ye çıkış, 10'dan 20'ye çıkışla aynı görünür.</li><li><b>2 · Kayıt yok günde çizgi kopar</b>Seyrek veride grafik nokta ve kısa parçalara bölünür.</li><li><b>3 · Sayı ile çizgi farklı dönem</b>Sayı "son hafta", çizgi son 14 gün.</li><li><b>4 · Yön tek başına anlamsız</b>Azaltılacakta düşüş iyi, artırılacakta kötü; anlam yalnız etikette.</li></ul>
<div class="grid" style="margin-top:16px">{b0}</div>
<h2 id="s1">HD1 · Sayı + sütun</h2><p class="why">Olay tek tek sayılan bir veri; sütun (kutu) buna uyar. Rutin kartlarındaki gün işaretleriyle aynı dil: plansız / kayıtsız gün kısa çizgi, bugün kesikli.</p><div class="grid">{hd1}</div>
<h2 id="s2">HD2 · Yalnız sayı + yön</h2><p class="why">Grafik yok; ok ve rengi etiketten gelir.</p><div class="grid">{hd2}</div>
<h2 id="s3">HD3 · Sayı + takvim kareleri</h2><p class="why">Gri tonlar (yeşil / kırmızı değil): koyuluk yalnız miktar, iyi / kötü değil.</p><div class="grid">{hd3}</div>
<h2 id="kar">Karşılaştırma</h2>
<table class="pm"><thead><tr><th></th><th>Artı</th><th>Eksi</th></tr></thead><tbody>
<tr><td><b>HD1</b> sayı + sütun</td><td data-l="Artı">Sayım verisine uyar; kartlar aynı ölçekte; "kayıt yok" ile "0 olay" ayrı; rutin kartlarıyla aynı dil.</td><td data-l="Eksi">Günde 4'ten çok olayda kutu sığmaz (4 kutu + sayı ayrıntıda); süre türü ayrı ölçek ister.</td></tr>
<tr><td><b>HD2</b> sayı + yön</td><td data-l="Artı">En sade, en hızlı okunur; kart kısalır.</td><td data-l="Eksi">Dalgalanma ve olay günleri görünmez; tek kötü hafta yanıltır.</td></tr>
<tr><td><b>HD3</b> takvim kareleri</td><td data-l="Artı">Az yer; kayıt olan günler göze çarpar.</td><td data-l="Eksi">Tam sayı okunmaz; ton farkı küçükte ve koyu görünümde zor; ekran okuyucuya ayrı metin gerekir.</td></tr>
</tbody></table>
<h2 id="kay">Kaynaklar</h2><ul class="src">
<li>Apple Human Interface Guidelines, Charts (sütun grafik sayılar için; tek bakışta okunacak özet): <a href="https://developer.apple.com/design/human-interface-guidelines/charts">developer.apple.com/design/human-interface-guidelines/charts</a></li>
<li>Apple Sağlık ve Ekran Süresi: günlük ve haftalık sayımlar sütunla, "geçen haftaya göre" karşılaştırmayla gösterilir (uygulama içi gözlem).</li>
<li>Cooper, Heron ve Heward, <i>Applied Behavior Analysis</i> (3. baskı, 2020): davranış verisinde uzun dönem görsel analizi çizgi grafikle (düzey, eğilim, değişkenlik, dönem çizgisi).</li></ul>
</main></body></html>'''
open('/home/user/clinic-app/tools/tasarim-alternatif/hedef-davranis-gosterim.html','w').write(page); print(len(page))
