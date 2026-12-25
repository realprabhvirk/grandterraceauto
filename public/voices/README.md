# Character voices

Every spoken line is one file here; `manifest.json` lists them. They are made on this computer with Kokoro (a free, local
AI voice) by `.\dev.cmd node tools/voices/make.mjs` from `tools/voices/lines.json` (who says what, and each character's pitch, speed and tone).

SL Cleaner, Sunny, the people in the street, shopkeepers, the chauffeur, waiter, jeweller, nurse and customers are made with Fish Audio
(its own official voices, model `drama-3`, with a direction for every line). One take holds several lines; `tools/voices/fish.json` lists the takes
and `python tools/voices/fish.py` cuts them into `own/`. Big Yahu and the radio are still Kokoro. Harmz is silent until his voice is recorded
(`HARMZ_SPEAKS` in `src/story/voice.js`).

**To use a real recording or a better voice:** save it as `own/<same file name>.mp3` and run the command above. Your file wins.

Kokoro itself is in `.tools/voice` (not in git): a Python venv with `kokoro-onnx` and `soundfile`, and in `model/` the two files
`kokoro-v1.0.onnx` and `voices-v1.0.bin` from the kokoro-onnx GitHub release `model-files-v1.0`. Without it the script falls back to
Windows' own voices. `sayAs` in `lines.json` spells out words it would say wrongly.
