"""長尺 v2 のナレーション合成。timeline.json に演出（fx）も入れる。
python3 voice_v2.py [speed]"""
import os, sys, json
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.dirname(__file__))
from lib.voicevox import synth
from script_data_v2 import SEGS
WORK = os.path.join(os.path.dirname(__file__), "..", "output", "2026-12-19_body_myths_long_v2")
speed = float(sys.argv[1]) if len(sys.argv) > 1 else 1.1
import lib.voicevox as vv
# 冒頭（intro）だけ少し速く読む：15秒以内に第1章へ入るため。行ごとに speed を変えられるよう synth を包む
_orig = vv.synth
def synth_mixed(segs):
    parts = []
    for seg in segs:
        sp = speed * (1.1 if seg[0] == "intro" else 1.0)
        parts.append((seg, sp))
    return parts
tl_all, t_off, wavs = [], 0.0, []
import numpy as np, wave
for (seg, sp) in synth_mixed(SEGS):
    d = WORK + "/_seg_" + seg[0]; t = _orig([seg], d, card=0.7, gap=0.12, seggap=0.15, speed=sp)
    w = wave.open(d + "/voice.wav"); a = np.frombuffer(w.readframes(w.getnframes()), np.int16); wavs.append(a)
    for e in t: e["t0"] += t_off; e["t1"] += t_off; tl_all.append(e)
    t_off += len(a) / vv.SR
tl = tl_all
with wave.open(WORK + "/voice.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(vv.SR); w.writeframes(np.concatenate(wavs).tobytes())
fx = [(it[4] if len(it) > 4 else {}) for _, _, ls in SEGS for it in ls]
i = 0
for e in tl:
    if e["kind"] == "line": e["fx"] = fx[i]; i += 1
json.dump(tl, open(os.path.join(WORK, "timeline.json"), "w"), ensure_ascii=False, indent=0)
chars = sum(len(e["text"]) for e in tl if e["kind"] == "line"); T = tl[-1]["t1"]
print(f"total {T:.1f}s = {T/60:.2f}min, chars {chars}, {chars/(T/60):.0f} chars/min")
for e in tl:
    if e["kind"] == "card" or e["seg"] == "intro": print(f'{e["t0"]:7.2f} {e["kind"]} {e.get("text", e["title"])[:30]}')
