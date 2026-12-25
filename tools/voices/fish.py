# Cuts recordings made with Fish Audio (several lines in one take, to save credits) into one file per line: public/voices/own/<key>.mp3,
# and enters them in manifest.json. The takes are in fish.json: { "url", "lines": [[who, text]], "at": [seconds between line n and n + 1] }.
#   python tools/voices/fish.py [--check]
import json
import os
import re
import subprocess
import sys
import urllib.request

import numpy as np

HERE, OUT, RATE = os.path.dirname(os.path.abspath(__file__)), 'public/voices', 44100
CACHE = '.tools/voice/fish'


def key(who, text):
    return re.sub(r'^-|-$', '', re.sub(r'[^a-z0-9]+', '-', f'{who}|{text}'.lower()))[:72]


def sound(path):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', str(RATE), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768


def gaps(x):
    """Quiet stretches: [(from, to)] in seconds."""
    n = int(RATE * 0.01)
    level = np.sqrt((x[:len(x) // n * n].reshape(-1, n) ** 2).mean(1))
    quiet, out, a = level < max(0.006, level.max() * 0.03), [], None
    for i, q in enumerate(list(quiet) + [False]):
        if q and a is None:
            a = i
        elif not q and a is not None:
            if i - a >= 8:
                out.append((a / 100, i / 100))
            a = None
    return out


def cuts(quiet, want):
    """The quiet stretch for each wanted cut: close to it and rather a long one, in order."""
    best = {-1: (0, [])}
    for w in want:
        step = {}
        for i, (a, b) in enumerate(quiet):
            off = max(0, a - w, w - b)
            prev = [v for k, v in best.items() if k < i]
            if off < 1.2 and prev:
                cost, way = min(prev, key=lambda v: v[0])
                step[i] = (cost + off * 2 - min(b - a, 0.8), way + [i])
        best = step
    return [quiet[i] for i in min(best.values(), key=lambda v: v[0])[1]]


takes, man = json.load(open(f'{HERE}/fish.json', encoding='utf-8')), json.load(open(f'{OUT}/manifest.json', encoding='utf-8'))
os.makedirs(CACHE, exist_ok=True)
os.makedirs(f'{OUT}/own', exist_ok=True)
for t in takes:
    src = f"{CACHE}/{t['url'].split('/')[-1]}"
    if not os.path.exists(src):
        req = urllib.request.Request(t['url'], headers={'User-Agent': 'voice-tool'})
        open(src, 'wb').write(urllib.request.urlopen(req, timeout=40).read())
    x = sound(src)
    assert len(t['at']) == len(t['lines']) - 1, t['lines'][0]
    c = cuts(gaps(x), t['at'])
    edges = [(0, 0)] + c + [(len(x) / RATE, len(x) / RATE)]
    for i, (who, text) in enumerate(t['lines']):
        a, b = max(0, edges[i][1] - 0.05), min(len(x) / RATE, edges[i + 1][0] + 0.12)
        k = key(who, text)
        print(f'{who:11}{a:6.2f} to {b:6.2f}  {(b - a) / max(1, len(text)):.3f} s a letter  gap {edges[i + 1][1] - edges[i + 1][0]:.2f}  {text[:60]}')
        if '--check' in sys.argv:
            continue
        # The same loudness for everybody, soft ends.
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', f'{a:.3f}', '-t', f'{b - a:.3f}', '-i', src, '-af',
                        f'silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-17:TP=-1.5:LRA=11,afade=t=in:d=0.01,areverse,afade=t=in:d=0.06,areverse', '-ar', '32000', '-ac', '1', '-b:a', '64k', f'{OUT}/own/{k}.mp3'], check=True)
        d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f'{OUT}/own/{k}.mp3'], capture_output=True, text=True, check=True).stdout)
        old = f'{OUT}/{k}.mp3'
        if os.path.exists(old):
            os.remove(old)  # the one made here with Kokoro; make.mjs can make it again
        man[k] = [f'own/{k}.mp3', round(d, 2)]
if '--check' not in sys.argv:
    json.dump(man, open(f'{OUT}/manifest.json', 'w', newline='\n'), separators=(',', ':'))
