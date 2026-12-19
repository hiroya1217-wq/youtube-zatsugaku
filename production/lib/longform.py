"""長尺（1920x1080）の組み立て：タイムライン → ショット → クリップ連結 → ASS字幕 → BGM・効果音ミックス → 最終書き出し。
ショットの種類：
  vis "P"      → loops/<loop>.mp4（自転アニメなど）をループ再生
  vis "T"      → diag/T.png（タイトル図）をゆっくりズーム
  vis "D:name" → diag/name.png をゆっくりズーム
マスコット：mascot_plan(entry) → (表情, "small"|"big") を渡すと、なべちゃんこを重ねる（lib/mascot.py）。
card_pos=(x, y) で章カードの文字位置を指定（大きいマスコットと重ならないよう左に寄せる）。card_loop で章カードの背景ループを固定できる。
series="…" でシリーズ名の帯を左上に常時表示。progress=True で章ラベルに「●●●○○○ 3/9」の進捗を付ける（intro/outro 以外の章を数える）。
"""
import json, os, subprocess, wave, numpy as np
from . import wrapsub
FPS = 24; LOOP = 20.0

def run(cmd): subprocess.run(cmd, shell=True, check=True)
def ts(t): h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60; return f"{h}:{m:02d}:{s:05.2f}"

HDR = """[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Noto Sans CJK JP Black,58,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,5,2,2,180,180,48,1
Style: Chap,Noto Sans CJK JP Black,40,&H0046D6FF,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,4,0,7,50,50,36,1
Style: Card,Noto Sans CJK JP Black,120,&H0046D6FF,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,8,3,5,50,50,50,1
Style: Small,Noto Sans CJK JP,26,&H00D0D0D0,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,2,0,9,40,40,30,1
Style: Series,Noto Sans CJK JP Black,38,&H0034160E,&H00FFFFFF,&H0046D6FF,&H0046D6FF,0,0,0,0,100,100,0,0,3,12,0,7,52,52,34,1
Style: Chap2,Noto Sans CJK JP Black,38,&H0046D6FF,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,4,0,7,50,50,104,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""

def build(work, loop_for_seg, credit, loop_notes=None, out_mp4=None, mascot_plan=None, card_pos=None, card_loop=None, series=None, progress=False):
    """work: フォルダ（timeline.json, voice.wav, loops/, diag/ を含む）。loop_for_seg(seg) → ループ名。"""
    loop_notes = loop_notes or {}
    tl = json.load(open(os.path.join(work, "timeline.json"))); TOTAL = tl[-1]["t1"]
    shots = []
    for e in tl:
        if e["kind"] == "card": src = ("loop", card_loop or loop_for_seg(e["seg"]))
        else:
            v = e["vis"]; src = ("png", "T") if v == "T" else ("loop", loop_for_seg(e["seg"])) if v == "P" else ("png", v[2:])
        if shots and shots[-1]["src"] == src and e["kind"] == "line" and shots[-1]["kind"] == "line": shots[-1]["t1"] = e["t1"]
        else: shots.append(dict(src=src, t0=e["t0"], t1=e["t1"], kind=e["kind"], seg=e["seg"]))
    os.makedirs(os.path.join(work, "clips"), exist_ok=True)
    off = {}; lst = []
    enc = f"-c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p -r {FPS} -an"
    for i, s in enumerate(shots):
        n = round(s["t1"] * FPS) - round(s["t0"] * FPS); out = os.path.join(work, "clips", f"c{i:03d}.mp4"); lst.append(out)
        if s["src"][0] == "loop":
            name = s["src"][1]; o = off.get(name, 0.0) % LOOP
            run(f'ffmpeg -y -loglevel error -stream_loop -1 -ss {o:.3f} -i "{work}/loops/{name}.mp4" -frames:v {n} {enc} "{out}"'); off[name] = o + n / FPS
        else:
            z = f"1+0.05*on/{n}"
            png = f'{work}/diag/{s["src"][1]}.png'
            clip3d = os.path.join(work, "clips3d", f'{s["src"][1]}.mp4')
            if os.path.exists(clip3d):
                # 3D の実演カット（2026-12-19〜）：カットの長さぶん使い、残りがあれば図解に戻す
                nc = min(n, int(round(float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", clip3d], capture_output=True, text=True).stdout.strip()) * FPS)))
                a3 = out.replace(".mp4", "_3d.mp4"); run(f'ffmpeg -y -loglevel error -i "{clip3d}" -frames:v {nc} {enc} "{a3}"')
                if n - nc > 0:
                    b2 = out.replace(".mp4", "_2d.mp4"); run(f'ffmpeg -y -loglevel error -loop 1 -framerate {FPS} -i "{png}" -vf "scale=2880:1620,zoompan=z=\'{z}\':x=\'iw/2-(iw/zoom/2)\':y=\'ih/2-(ih/zoom/2)\':d=1:s=1920x1080:fps={FPS}" -frames:v {n - nc} {enc} "{b2}"')
                    lst[-1] = a3; lst.append(b2)
                else: lst[-1] = a3
                s["clip3d"] = (s["t0"], s["t0"] + nc / FPS)
            else:
                run(f'ffmpeg -y -loglevel error -loop 1 -framerate {FPS} -i "{png}" -vf "scale=2880:1620,zoompan=z=\'{z}\':x=\'iw/2-(iw/zoom/2)\':y=\'ih/2-(ih/zoom/2)\':d=1:s=1920x1080:fps={FPS}" -frames:v {n} {enc} "{out}"')
    with open(os.path.join(work, "clips", "list.txt"), "w") as f:
        for p in lst: f.write(f"file '{p}'\n")
    run(f'ffmpeg -y -loglevel error -f concat -safe 0 -i "{work}/clips/list.txt" -c copy "{work}/video_noaudio.mp4"')
    # subtitles
    wrapsub.configure(1480, 58)
    ev = [f"Dialogue: 0,{ts(0)},{ts(TOTAL)},Small,,0,0,0,,{credit}"]
    for e in tl:
        if e["kind"] == "card":
            title = e["title"].replace("　", "\\N", 1) if card_pos else e["title"]
            longest = max(len(x) for x in title.split("\\N"))
            pos = f"\\an5\\pos({card_pos[0]},{card_pos[1]})\\fs{min(100, int(1250 / max(1, longest)))}" if card_pos else ""
            ev.append(f"Dialogue: 1,{ts(e['t0'])},{ts(e['t1'])},Card,,0,0,0,,{{\\fad(250,250){pos}}}{title}")
        else:
            pg = wrapsub.pages(e["text"]); tot = sum(len(x) for x in pg); t0 = e["t0"]; span = e["t1"] - 0.05 - e["t0"]
            for x in pg:
                t1 = t0 + span * len(x) / tot; ev.append(f"Dialogue: 1,{ts(t0)},{ts(t1)},Sub,,0,0,0,,{x}"); t0 = t1
    segs = {}
    for e in tl:
        if e["seg"] in ("intro", "outro"): continue
        s = segs.setdefault(e["seg"], [e["title"], e["t1"], e["t1"]]); s[1] = min(s[1], e["t0"] if e["kind"] == "line" else e["t1"]); s[2] = max(s[2], e["t1"])
    keys = list(segs)
    for i, (k, (title, a, b)) in enumerate(segs.items()):
        label = title
        if progress:
            dots = "{\\c&H46D6FF&}" + "●" * (i + 1) + "{\\c&H909090&}" + "○" * (len(keys) - i - 1)
            label = f"{dots}{{\\c&HFFFFFF&}} {i + 1}/{len(keys)}　{{\\c&H46D6FF&}}{title}"
        ev.append(f"Dialogue: 0,{ts(a)},{ts(b)},{'Chap2' if series else 'Chap'},,0,0,0,,{label}")
    if series: ev.append(f"Dialogue: 2,{ts(0)},{ts(TOTAL)},Series,,0,0,0,,{series}")
    for s in shots:
        if s["src"][0] == "loop" and s["src"][1] in loop_notes:
            ev.append(f"Dialogue: 0,{ts(s['t0'])},{ts(s['t1'])},Small,,0,0,70,,{loop_notes[s['src'][1]]}")
    open(os.path.join(work, "subs.ass"), "w").write(HDR + "\n".join(ev) + "\n")
    # audio: voice + soft pad BGM + chime on chapter cards
    SR = 24000
    with wave.open(os.path.join(work, "voice.wav")) as w: voice = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    n = len(voice); t = np.arange(n) / SR; bgm = np.zeros(n, np.float32)
    CH = [(220.0, 261.63, 329.63), (174.61, 220.0, 261.63), (130.81, 196.0, 261.63), (196.0, 246.94, 293.66)]
    for c in range(int(n / SR / 8.0) + 1):
        a = int(c * 8.0 * SR); b = min(n, int((c + 1) * 8.0 * SR) + SR); L = b - a
        if L <= 0: break
        x = np.arange(L) / SR; env = np.minimum(1, x / 2.0) * np.minimum(1, (L / SR - x) / 1.5)
        bgm[a:b] += (sum(np.sin(2 * np.pi * f * x) + 0.35 * np.sin(2 * np.pi * f * 2.003 * x) for f in CH[c % 4]) * env).astype(np.float32)
    bgm *= 0.5 + 0.15 * np.sin(2 * np.pi * t / 11); bgm = bgm / np.abs(bgm).max() * 0.085
    for e in tl:
        if e["kind"] == "card":
            a = int(e["t0"] * SR); x = np.arange(int(SR * 2.2)) / SR
            bell = (np.sin(2 * np.pi * 880 * x) + 0.5 * np.sin(2 * np.pi * 1320 * x)) * np.exp(-x * 2.5) * 0.18; bgm[a:a + len(bell)] += bell[: n - a]
    mix = np.clip(voice + bgm, -1, 1)
    with wave.open(os.path.join(work, "mix.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
    if out_mp4:
        from . import mascot
        plan = []
        if mascot_plan and mascot.available():
            cuts = [sh["clip3d"] for sh in shots if "clip3d" in sh]
            for e in tl:
                r = mascot_plan(e)
                if not r: continue
                spans = [(e["t0"], e["t1"])]
                for c0, c1 in cuts:  # 3D の実演カットの間は 2D のなべちゃんこを出さない（3D のなべちゃんこと二重にしない）
                    nxt = []
                    for a0, a1 in spans:
                        if c1 <= a0 or c0 >= a1: nxt.append((a0, a1)); continue
                        if a0 < c0: nxt.append((a0, c0))
                        if c1 < a1: nxt.append((c1, a1))
                    spans = nxt
                for a0, a1 in spans:
                    if a1 - a0 > 0.05: plan.append((a0, a1, r[0], r[1]))
        ins, fg = mascot.filter_graph(plan, (1920, 1080), first_input=2, src="[0:v]", dst="[mv]")
        open(os.path.join(work, "filter.txt"), "w").write(fg + f";\n[mv]ass={work}/subs.ass[v]")
        from .short3d import loudnorm_filter  # 2パスで -14 LUFS にそろえる
        af = loudnorm_filter(os.path.join(work, "mix.wav"))
        run(f'ffmpeg -y -loglevel error -i "{work}/video_noaudio.mp4" -i "{work}/mix.wav" {ins} -filter_complex_script "{work}/filter.txt" -map "[v]" -map 1:a -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -ar 48000 -af "{af}" -shortest -movflags +faststart "{out_mp4}"')
    return shots

def chapters(work):
    tl = json.load(open(os.path.join(work, "timeline.json"))); seen = []; out = []
    for e in tl:
        if e["seg"] in seen: continue
        seen.append(e["seg"]); t = int(e["t0"]); out.append((f"{t // 60}:{t % 60:02d}", e["title"]))
    return out
