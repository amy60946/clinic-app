# Moyo / Moyo Mercek App Store önizleme videoları için arka plan müziği. Tamamen kodla üretilir (örnek ses, döngü ya da
# başka bir eser kullanılmaz), telifsiz; ticari kullanıma açık. Kullanım: python3 -I muzik_uygulama.py <moyo|mercek> cikti.wav saniye
import sys, numpy as np
SR = 48000
mode, OUT, DUR = sys.argv[1], sys.argv[2], float(sys.argv[3])
rng = np.random.default_rng(7 if mode == 'moyo' else 11)
P = {
 'moyo':   dict(bpm=106, root=53, prog=[(0,'M'),(7,'M'),(9,'m'),(5,'M')], kick=0.9, clap=0.45, shaker=0.16, bell=0.22, arp=0.30, pad=0.20),
 'mercek': dict(bpm=96,  root=48, prog=[(9,'m'),(5,'M'),(0,'M'),(7,'M')], kick=0.6, clap=0.0,  shaker=0.09, bell=0.0,  arp=0.26, pad=0.26),
}[mode]
BEAT = 60 / P['bpm']; BAR = 4 * BEAT
N = int(DUR * SR); L = np.zeros(N); R = np.zeros(N)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def put(sig, t, pan=0.0, g=1.0):
    i = int(t * SR); 
    if i >= N: return
    s = sig[: N - i] * g; L[i:i+len(s)] += s * (1 - pan) ** 0.5 * 0.85 if pan > 0 else s; R[i:i+len(s)] += s * (1 + pan) ** 0.5 * 0.85 if pan < 0 else s
def env(n, a, d):
    t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t / d)
def ep(m, dur, vel=1.0):   # yumuşak elektrik piyano
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m)
    s = np.sin(2*np.pi*f*t) + 0.35*np.sin(2*np.pi*2*f*t)*np.exp(-t/0.25) + 0.1*np.sin(2*np.pi*3.01*f*t)*np.exp(-t/0.12)
    return s * env(n, 0.012, dur * 0.6) * vel
def pluck(m, dur):         # Karplus-Strong
    f = hz(m); n = int(dur * SR); p = max(2, int(SR / f)); buf = rng.uniform(-1, 1, p); out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]; buf[i % p] = 0.5 * (buf[i % p] + buf[(i + 1) % p]) * 0.996
    return out * np.minimum(1, np.arange(n) / (0.002 * SR))
def bell(m, dur):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m)
    return (np.sin(2*np.pi*f*t) + 0.4*np.sin(2*np.pi*2.76*f*t)*np.exp(-t/0.3)) * env(n, 0.004, 0.7)
def kick():
    n = int(0.35 * SR); t = np.arange(n) / SR; f = 50 + 90 * np.exp(-t / 0.03)
    return np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-t / 0.12)
def noise(dur, dec, hp=0.7):
    n = int(dur * SR); x = rng.standard_normal(n); y = np.concatenate([[0], np.diff(x)]) if hp else x
    return y * np.exp(-np.arange(n) / SR / dec)
def bass(m, dur):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m)
    return (np.sin(2*np.pi*f*t) + 0.25*np.sin(2*np.pi*2*f*t)) * env(n, 0.01, dur * 0.7)
KICK = kick()
bars = int(np.ceil(DUR / BAR)) + 1
end_t = DUR - 1.6
for b in range(bars):
    t0 = b * BAR
    if t0 > end_t + BAR: break
    deg, q = P['prog'][b % 4]; r = P['root'] + deg
    chord = [r, r + (3 if q == 'm' else 4), r + 7]
    last = t0 + BAR > end_t
    # pad / piyano akoru
    for k, m in enumerate(chord + [r + 12]):
        put(ep(m + 12, BAR * (2.2 if last else 1.05), 0.5), t0, pan=(k - 1.5) * 0.25, g=P['pad'])
    if last:
        put(bass(r - 12, BAR * 1.5), t0, g=0.55); put(KICK, t0, g=P['kick'] * 0.8)
        put(noise(1.4, 0.5), t0, pan=0.2, g=0.05); break
    # arpej (sekizlik)
    pat = [0, 2, 1, 3, 2, 1, 3, 2]; notes = chord + [r + 12]
    for e in range(8):
        if b == 0 and e < 4 and mode == 'mercek': continue
        put(pluck(notes[pat[e]] + 24, BEAT * 0.9), t0 + e * BEAT / 2, pan=0.35 if e % 2 else -0.35, g=P['arp'] * (1.0 if e % 2 == 0 else 0.75))
    # bas
    for e in (0, 2, 2.5):
        put(bass(r - 12 if e != 2.5 else r - 5, BEAT * 0.9), t0 + e * BEAT, g=0.5)
    # davul (ilk ölçü sakin)
    if b >= 1:
        for e in (0, 2): put(KICK, t0 + e * BEAT, g=P['kick'])
        if P['clap']:
            for e in (1, 3): put(noise(0.25, 0.06), t0 + e * BEAT, g=P['clap'] * 0.35)
        for s in range(16 if mode == 'moyo' else 8):
            step = BEAT / (4 if mode == 'moyo' else 2)
            put(noise(0.06, 0.018), t0 + s * step, pan=0.4, g=P['shaker'] * (1.0 if s % 2 else 0.55))
    # çan motifi (Moyo, iki ölçüde bir)
    if P['bell'] and b >= 2 and b % 2 == 0:
        mot = [12, 16, 19, 16, 21, 19] if q == 'M' else [12, 15, 19, 15, 20, 19]
        for k, iv in enumerate(mot):
            put(bell(r + iv + 12, BEAT * 1.2), t0 + k * BEAT / 2 + (BEAT if k > 3 else 0), pan=-0.2, g=P['bell'])
# basit yankı
def verb(x):
    y = x.copy()
    for d, g in ((0.031, .25), (0.047, .2), (0.071, .16), (0.113, .12), (0.173, .09)):
        k = int(d * SR); y[k:] += x[:-k] * g
    return y
L, R = verb(L), verb(R[::1])
st = np.stack([L, R], 1)
fi = int(0.25 * SR); st[:fi] *= np.linspace(0, 1, fi)[:, None]
fo = int(1.4 * SR); st[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5
st /= np.max(np.abs(st)) + 1e-9; st *= 0.8
import wave
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st * 32767).astype('<i2').tobytes())
print('ok', OUT, DUR)
