# Moyo Oyun App Store önizleme videosu kurgusu: ham kliplerden (game-app store/appstore/1.0.0/onizleme) kırp, 0,3 sn geçişle birleştir,
# tek parça müzik (clinic-app tools/oyun-tanitim/v3/muzik_v3.py) ekle. Çıktı Apple biçimi: H.264 High 4.0/4.2, 30 kare/sn, AAC 256k stereo.
# Kullanım: KLIP=<game-app>/store/appstore/1.0.0/onizleme python3 -I kur.py iphone|ipad çıktı.mp4
import subprocess, sys, os
CIHAZ, CIK = sys.argv[1], sys.argv[2]
HERE = os.environ.get('KLIP') or os.path.dirname(os.path.abspath(__file__))   # KLIP: ham kliplerin klasörü (iphone/, ipad/)
MUZIK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'v3', 'muzik_v3.py')
XF = 0.3
KES = {  # sahne: (giriş, çıkış) sn; alt ajan incelemesine göre
 'iphone': [('01_ada_yuruyus', 0.0, 4.6), ('02_maceralar', 0.5, 4.0), ('03_giydirme', 0.3, 5.0), ('04_ev', 0.3, 4.8), ('06_bahce', 1.2, 6.0), ('05_kosu', 1.0, 5.4)],
 'ipad':   [('01_ada_yuruyus', 0.0, 4.6), ('02_maceralar', 0.5, 4.0), ('03_giydirme', 0.3, 5.0), ('04_ev', 0.3, 4.8), ('06_bahce', 1.2, 6.0), ('05_kosu', 0.0, 3.9)],
}[CIHAZ]
top = sum(b - a for _, a, b in KES) - XF * (len(KES) - 1)
wav = CIK + '.wav'
subprocess.run([sys.executable, '-I', MUZIK, wav, f'{top:.3f}', '--giris', '1', '--son', f'{top - 1.1:.3f}'], check=True)
args = ['ffmpeg', '-v', 'error', '-y']
for ad, a, b in KES: args += ['-ss', f'{a}', '-t', f'{b - a}', '-i', f'{HERE}/{CIHAZ}/{ad}.mp4']
args += ['-i', wav]
fc = [f'[{i}:v]fps=30,format=yuv420p,setpts=PTS-STARTPTS,settb=AVTB[v{i}]' for i in range(len(KES))]
son, t = 'v0', KES[0][2] - KES[0][1]
for i in range(1, len(KES)):
    fc.append(f'[{son}][v{i}]xfade=transition=fade:duration={XF}:offset={t - XF:.3f}[x{i}]'); son = f'x{i}'; t += KES[i][2] - KES[i][1] - XF
fc.append(f'[{son}]fade=t=out:st={top - 0.45:.3f}:d=0.45[vout]')
fc.append(f'[{len(KES)}:a]afade=t=in:d=0.25,afade=t=out:st={top - 0.9:.3f}:d=0.9,volume=-1.5dB,aresample=48000[aout]')
args += ['-filter_complex', ';'.join(fc), '-map', '[vout]', '-map', '[aout]', '-t', f'{top:.3f}',
         '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.0' if CIHAZ == 'iphone' else '4.2', '-pix_fmt', 'yuv420p', '-r', '30',
         '-b:v', '10M', '-maxrate', '12M', '-bufsize', '20M', '-preset', 'slow', '-g', '30',
         '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
         '-c:a', 'aac', '-b:a', '256k', '-ac', '2', '-ar', '48000', '-movflags', '+faststart', CIK]
subprocess.run(args, check=True); os.remove(wav); print(CIHAZ, f'{top:.2f} sn', CIK)
