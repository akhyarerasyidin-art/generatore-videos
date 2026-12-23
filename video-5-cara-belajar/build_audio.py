#!/usr/bin/env python3
"""Rakit narasi final: 7 klip -> vo.mp3 40 dtk + src/script.js (timestamp per kata).

Slot video (detik):
  hook [0.10 .. 3.00]   m1..m5 dalam [3.00 .. 36.00]   cta [36.00 .. 39.90]
Klip yang kepanjangan dipercepat atempo (batas AT_MAX). Jeda antar-klip = GAP.
"""
import json, re, subprocess, sys, wave, array, os, math

FF = 'ffmpeg'
CLIPS = ['hook', 'm1', 'm2', 'm3', 'm4', 'm5', 'cta']
GAP = 0.16            # jeda antar-klip
AT_MAX = 1.45         # batas percepatan suara
VO_OFFSET = 0.10
SLOT = {              # [mulai, akhir] klip di garis waktu video
    'hook': (VO_OFFSET, 3.00),
    'cta': (36.00, 39.85),
}

def run(cmd):
    return subprocess.run(cmd, check=True, capture_output=True)

def wav_dur(path):
    w = wave.open(path)
    d = w.getnframes() / w.getframerate()
    w.close()
    return d

def to_wav(src, dst):
    run([FF, '-y', '-loglevel', 'error', '-i', src, '-ar', '48000', '-ac', '1', dst])

def trim_silence(src, dst):
    """Potong sunyi di awal/akhir saja (tanpa menyentuh jeda internal)."""
    run([FF, '-y', '-loglevel', 'error', '-i', src,
         '-af', 'silenceremove=start_periods=1:start_duration=0.01:start_threshold=-38dB,areverse,'
                'silenceremove=start_periods=1:start_duration=0.01:start_threshold=-38dB,areverse',
         dst])

def atempo(src, dst, factor):
    # pecah menjadi rantai atempo <= 2.0
    f, parts, cur = factor, [], factor
    while cur > 2.0:
        parts.append('atempo=2.0'); cur /= 2.0
    parts.append(f'atempo={cur:.6f}')
    run([FF, '-y', '-loglevel', 'error', '-i', src, '-af', ','.join(parts), dst])

def speech_regions(wav_path, thr_ratio=0.02, merge_gap=0.18):
    """Return [(start, end)] region bicara (tanpa jeda internal panjang)."""
    w = wave.open(wav_path); sr = w.getframerate()
    a = array.array('h'); a.frombytes(w.readframes(w.getnframes())); w.close()
    thr = int(32767 * thr_ratio)
    n = len(a)
    # amplop per blok 10ms
    step = sr // 100
    amp = [max(abs(a[i]) for i in range(k, min(k + step, n))) for k in range(0, n, step)]
    on = [x > thr for x in amp]
    regions, i = [], 0
    while i < len(amp):
        if on[i]:
            j = i
            k = i
            while k < len(amp):
                if on[k]:
                    j = k
                elif (k - j) * 10 >= merge_gap * 1000:
                    break
                k += 1
            regions.append((i * step / sr, min((j + 1) * step / sr, n / sr)))
            i = k
        else:
            i += 1
    return regions

def words_of(text):
    return [w for w in re.split(r'\s+', text.strip()) if w]

# --- 1. siapkan klip: wav -> trim -> durasi bicara -------------------------
os.makedirs('build', exist_ok=True)
raw, durs = {}, {}
for c in CLIPS:
    to_wav(f'audio/{c}.mp3', f'build/{c}_raw.wav')
    trim_silence(f'build/{c}_raw.wav', f'build/{c}_trim.wav')
    durs[c] = wav_dur(f'build/{c}_trim.wav')
    raw[c] = speech_regions(f'build/{c}_trim.wav')
    print(f'{c}: trim {durs[c]:.2f}s, region {[(round(a,2), round(b,2)) for a,b in raw[c]]}')

# --- 2. atempo global agar semua klip muat slot ---------------------------
body = ['m1', 'm2', 'm3', 'm4', 'm5']
n_gap_body = 4                     # jeda antar metode
body_slot = 36.00 - 3.00
# kebutuhan klip utuh (tanpa sunyi awal/akhir yg sudah dipotong)
need_body = sum(durs[c] for c in body) + n_gap_body * GAP
factor_body = min(AT_MAX, need_body / (body_slot - 0.35))
# hook & cta punya slot tetap
def fit(c, slot):
    need = durs[c]
    return min(AT_MAX, max(1.0, need / (slot[1] - slot[0] - 0.02)))
factors = {'hook': fit('hook', SLOT['hook']), 'cta': fit('cta', SLOT['cta'])}
factors.update({c: factor_body for c in body})
print('faktor atempo:', {k: round(v, 3) for k, v in factors.items()})

for c in CLIPS:
    if abs(factors[c] - 1.0) < 0.01:
        run([FF, '-y', '-loglevel', 'error', '-i', f'build/{c}_trim.wav', f'build/{c}_fit.wav'])
    else:
        atempo(f'build/{c}_trim.wav', f'build/{c}_fit.wav', factors[c])
    durs[c] = wav_dur(f'build/{c}_fit.wav')
    raw[c] = speech_regions(f'build/{c}_fit.wav')

# --- 3. tempatkan klip di garis waktu video --------------------------------
place = {}
place['hook'] = SLOT['hook'][0]
t = 3.00
for i, c in enumerate(body):
    place[c] = t
    t += durs[c] + GAP
end_body = t - GAP
print(f'body selesai di {end_body:.2f}s (slot s/d 36.00)')
place['cta'] = max(SLOT['cta'][0], min(end_body + 0.25, 36.00))
# jika body meleset > 36, naikkan atempo body
if end_body > 35.7:
    print('PERINGATAN: body melebihi slot')

audio_end = place['cta'] + durs['cta']
print('audio end:', round(audio_end, 2))

# --- 4. rakit vo.wav (48k mono) --------------------------------------------
DUR = 40.0
total_n = int(DUR * 48000)
out = array.array('h', bytes(2 * total_n))
for c in CLIPS:
    w = wave.open(f'build/{c}_fit.wav'); sr = w.getframerate()
    assert sr == 48000
    a = array.array('h'); a.frombytes(w.readframes(w.getnframes())); w.close()
    off = int(place[c] * 48000)
    for i, v in enumerate(a):
        if off + i < total_n:
            out[off + i] = v
w = wave.open('build/vo.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(48000)
w.writeframes(out.tobytes()); w.close()
run([FF, '-y', '-loglevel', 'error', '-i', 'build/vo.wav', '-c:a', 'libmp3lame', '-b:a', '192k', 'vo.mp3'])
print('vo.mp3 selesai')

# --- 5. timestamp per kata (proporsional + jangkar region) -----------------
TEXTS = {
    'hook': 'Otak lu bukan lemot. Nih lima caranya.',
    'm1': 'Pertama, active recall. Tutup catatan, paksa otak lu nginget, bukan baca ulang.',
    'm2': 'Kedua, spaced repetition. Belajar dikit tiap hari ngalahin ngebut semalam.',
    'm3': 'Ketiga, interleaving. Campur topiknya, jangan satu bab doang. Hasilnya? Enam puluh satu persen lawan tiga puluh delapan.',
    'm4': 'Keempat, elaboration. Tiap fakta, tanya kenapa. Yang ngejelasin sendiri nilainya sembilan puluh persen, yang enggak cuma tiga puluh.',
    'm5': 'Kelima, dual coding. Baca sambil bikin gambar atau diagram. Materi yang lewat dua jalur, nempelnya jauh lebih lama.',
    'cta': 'Nomor berapa yang belum lu coba? Tulis di komen, gue baca semua!',
}

def word_times(c):
    words = words_of(TEXTS[c])
    regs = raw[c]
    start = place[c]
    if not regs:
        # proporsional penuh
        dur = durs[c]; n = len(words); out = []
        acc = 0.0
        for i, w in enumerate(words):
            f = len(w) / sum(len(x) for x in words)
            out.append((start + acc, start + acc + f * dur)); acc += f * dur
        return out
    # total durasi region = kerangka; bagi kata proporsional di dalam tiap region
    # 1 region per frasa bila jumlahnya cocok, kalau tidak: bagi seluruh region proporsional
    total = sum(b - a for a, b in regs)
    out, acc = [], 0.0
    lens = [max(len(w), 1) for w in words]
    L = sum(lens)
    i = 0
    for (ra, rb) in regs:
        # berapa kata jatuh di region ini? proporsional panjang region
        frac_a = acc / total; frac_b = (acc + (rb - ra)) / total
        acc += (rb - ra)
        cnt = 0
        while i + cnt < len(words):
            mid = (sum(lens[:i + cnt + 1]) / L)
            if mid <= frac_b or cnt == 0:
                cnt += 1
                if mid >= frac_b: break
            else:
                break
        seg = slice(i, i + cnt)
        seglen = sum(lens[seg]) or 1
        pos = ra
        for k in range(i, i + cnt):
            wlen = lens[k] / seglen * (rb - ra)
            out.append((start + pos, start + pos + wlen))
            pos += wlen
        i += cnt
    while i < len(words):   # sisa
        last = out[-1][1] if out else start
        out.append((last, last + 0.2)); i += 1
    return out

# --- 6. tulis src/script.js -----------------------------------------------
def esc(s):
    return s.replace('|', '').replace('/', '')

phrases = []
for c in CLIPS:
    words = words_of(TEXTS[c])
    ts = word_times(c)
    cur = []
    for w, (a, b) in zip(words, ts):
        cur.append(f'{esc(w)},{a:.2f},{b:.2f}')
        if w[-1] in '.,?!:' or len(cur) >= 6:
            phrases.append('|'.join(cur)); cur = []
    if cur:
        phrases.append('|'.join(cur))
    # beri jeda antar-klip: frasa terakhir klip dibiarkan, klip baru mulai frasa baru

raw_js = '/'.join(phrases)
seg = {k: round(place[k], 3) for k in CLIPS}
seg['hook'] = 0.0
seg_js = ', '.join(f'{k}: {v}' for k, v in seg.items())
js = f'''/* Naskah & timing: hasil rakitan build_audio.py (detik video absolut, sudah termasuk VO_OFFSET). */
export const VO_OFFSET = {VO_OFFSET};
export const DURATION = {DUR};
export const SEG = {{ {seg_js} }};
const RAW = `{raw_js}`;
export const PHRASES = RAW.split('/').map(p => {{
  const words = p.split('|').map(w => {{
    const m = w.match(/^(.*?),([\\d.]+),([\\d.]+)$/);
    return {{ w: m[1], s: +m[2], e: +m[3] }};
  }});
  return {{ words, s: words[0].s, e: words[words.length - 1].e }};
}});
'''
open('src/script.js', 'w').write(js)
print('src/script.js ditulis;', len(phrases), 'frasa')
print('SELESAI')
