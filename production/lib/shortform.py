"""縦型Shorts（1080x1920, 30fps）の組み立て。
lines: [(scene_key, ナレーション)]、scene(key, t_local, dur, t_global, img, draw) で各フレームを描く。"""
import os, json, wave, subprocess, numpy as np
from PIL import Image, ImageDraw
from . import wrapsub
from .voicevox import synth
W, H, FPS, SR = 1080, 1920, 30, 24000

HDR = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Noto Sans CJK JP Black,62,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,6,2,2,70,70,430,1
Style: Small,Noto Sans CJK JP,28,&H00D8D8D8,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,2,0,2,40,40,330,1
Style: Note,Noto Sans CJK JP,30,&H00E0E0E0,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,2,0,9,40,40,170,1
"""
def ts(t): h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60; return f"{h}:{m:02d}:{s:05.2f}"
def tone(f, dur, vol, decay):
    x = np.arange(int(SR * dur)) / SR; return np.sin(2 * np.pi * np.cumsum(np.broadcast_to(f, x.shape)) / SR) * np.exp(-x * decay) * vol

def make_mix(work, tl):
    """voice.wav に BGM（明るい短いフレーズの繰り返し）と場面切り替えの効果音を足して mix.wav を書く。"""
    with wave.open(f"{work}/voice.wav") as w: voice = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    n = len(voice); bgm = np.zeros(n, np.float32)
    notes_ = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 698.46]; step = int(SR * 0.25)
    for k in range(n // step):
        seg = tone(notes_[k % 8], step / SR, 0.035, 10)
        if k % 2 == 0: seg = seg + tone([130.81, 146.83][(k // 8) % 2], step / SR, 0.07, 6)
        bgm[k * step:(k + 1) * step] += seg
    prev = None
    for e in tl:
        if e["vis"] != prev:
            a = int(e["t0"] * SR); s = tone(np.linspace(300, 1300, int(SR * 0.18)), 0.18, 0.12, 8); bgm[a:a + len(s)] += s[: n - a]
        prev = e["vis"]
    mix = np.clip(voice * 0.95 + bgm, -1, 1)
    with wave.open(f"{work}/mix.wav", "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
    return f"{work}/mix.wav"

def build(work, lines, scene, credit, out_mp4, notes=None, speed=1.05, tail=0.6):
    os.makedirs(work, exist_ok=True)
    tl = synth([("main", "", lines)], work, cards=False, gap=0.18, seggap=tail, speed=speed)
    total = tl[-1]["t1"]; nf = int(np.ceil(total * FPS))
    p = subprocess.Popen(f"ffmpeg -y -loglevel error -f rawvideo -pix_fmt rgb24 -s {W}x{H} -r {FPS} -i - -c:v libx264 -preset veryfast -crf 19 -pix_fmt yuv420p {work}/video_noaudio.mp4".split(), stdin=subprocess.PIPE)
    for f in range(nf):
        t = f / FPS; e = next((x for x in tl if x["t0"] <= t < x["t1"]), tl[-1])
        img = scene(e["vis"], t - e["t0"], e["t1"] - e["t0"], t)
        p.stdin.write(np.asarray(img.convert("RGB"), np.uint8).tobytes())
    p.stdin.close(); p.wait()
    wrapsub.configure(900, 62)
    ev = [f"Dialogue: 0,{ts(0)},{ts(total)},Small,,0,0,0,,{credit}"]
    for e in tl:
        pg = wrapsub.pages(e["text"]); tot = sum(len(x) for x in pg); t0 = e["t0"]; span = e["t1"] - 0.05 - e["t0"]
        for x in pg: t1 = t0 + span * len(x) / tot; ev.append(f"Dialogue: 1,{ts(t0)},{ts(t1)},Sub,,0,0,0,,{x}"); t0 = t1
    for (key, txt) in (notes or {}).items():
        for e in tl:
            if e["vis"] == key: ev.append(f"Dialogue: 0,{ts(e['t0'])},{ts(e['t1'])},Note,,0,0,0,,{txt}")
    open(f"{work}/subs.ass", "w").write(HDR + "\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n" + "\n".join(ev) + "\n")
    make_mix(work, tl)
    subprocess.run(f'ffmpeg -y -loglevel error -i "{work}/video_noaudio.mp4" -i "{work}/mix.wav" -vf "ass={work}/subs.ass" -map 0:v -map 1:a -c:v libx264 -preset veryfast -crf 19 -pix_fmt yuv420p -c:a aac -b:a 160k -ar 48000 -af loudnorm=I=-14:TP=-1.5 -shortest -movflags +faststart "{out_mp4}"', shell=True, check=True)
    return tl
