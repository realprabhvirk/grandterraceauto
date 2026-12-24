# Speaks the lines with Kokoro (local, offline once downloaded).  .tools/voice/venv/Scripts/python.exe tools/voices/kokoro.py <jobs.json>
# A character's voice is one Kokoro voice or a blend: {"am_fenrir": 0.6, "am_onyx": 0.4}.
import json, sys
from pathlib import Path
import soundfile as sf
from kokoro_onnx import Kokoro

root = Path(__file__).resolve().parents[2] / '.tools' / 'voice' / 'model'
k = Kokoro(str(root / 'kokoro-v1.0.onnx'), str(root / 'voices-v1.0.bin'))
if '--list' in sys.argv:
    print(' '.join(k.get_voices())); sys.exit()
for j in json.loads(Path(sys.argv[1]).read_text(encoding='utf8')):
    v = sum(k.get_voice_style(n) * w for n, w in j['mix'].items())
    audio, rate = k.create(j['say'], voice=v, speed=j['speed'], lang=j['lang'])
    sf.write(j['out'], audio, rate)
