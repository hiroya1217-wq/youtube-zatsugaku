"""長尺「体のウソ常識9選」v2 の組み立て（2026-12-19 指示の構成）。
  python3 voice_v2.py 1.06                 … ナレーション合成（timeline.json / voice.wav）
  python3 make_v2.py --proto 0-45          … 冒頭 0〜45 秒の試作（必要な 3D カットだけ書き出す）
  python3 make_v2.py                       … 全編
下地：3D カット（remotion/src/scenes/bodymyth3d.tsx の kind）か、解説ボード（remotion/src/LongV2.tsx の BoardView）。
上に重ねる：字幕・章カード（1秒未満）・答え合わせのスタンプ・予想の間（本当だと思う？）・進行 n/9・信じてた数の表・予告。
文言は台本（script_data_v2.py）の文だけ。ボードの見出しは台本の言葉の言いかえで、新しい数字・主張は入れない。"""
import sys, os, json, re, wave, shutil, subprocess
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
from lib import short3d
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-19_body_myths_long_v2"))
CLIPS = os.path.join(WORK, "v2clips"); os.makedirs(CLIPS, exist_ok=True)
PUB = os.path.join(short3d.REMOTION, "public", "v2"); os.makedirs(PUB, exist_ok=True)
SR = 24000

# ---------- 1. 冒頭の行の「間」を詰める（0〜3秒で「全部ウソ！？」まで届かせる） ----------
def tighten():
    tl = json.load(open(f"{WORK}/timeline.json"))
    with wave.open(f"{WORK}/voice.wav") as w: v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    e0 = tl[0]; a, b = int(e0["t0"] * SR), int(e0["t1"] * SR); seg = v[a:b]
    f = int(SR * 0.02); env = np.array([np.sqrt(np.mean(seg[i:i + f] ** 2)) for i in range(0, len(seg) - f, f)]); on = env > 0.024
    keep, runs, i = np.ones(len(seg), bool), [], 0
    while i < len(on):  # 無音の区間を探す
        if not on[i]:
            j = i
            while j < len(on) and not on[j]: j += 1
            runs.append((i, j)); i = j
        else: i += 1
    phr = []  # 声の出だし（詰めたあとの秒）
    for (i, j) in runs:
        if i == 0 or j >= len(on): continue
        L = (j - i) * f; cut = L - int(SR * 0.1)
        if cut > 0: keep[i * f + int(SR * 0.05): i * f + int(SR * 0.05) + cut] = False
    new = seg[keep]; d = (len(seg) - len(new)) / SR
    # 声の出だしを詰めたあとの音で数え直す
    env2 = np.array([np.sqrt(np.mean(new[i:i + f] ** 2)) for i in range(0, len(new) - f, f)]); on2 = env2 > 0.024
    for i in range(1, len(on2)):
        if on2[i] and not on2[i - 1]: phr.append(round(i * 0.02, 2))
    v2 = np.concatenate([v[:a], new, v[b:]])
    for e in tl:
        if e is e0: e["t1"] -= d
        elif e["t0"] >= e0["t1"] - 1e-6: e["t0"] -= d; e["t1"] -= d
    e0["phrases"] = [0.0] + phr
    with wave.open(f"{WORK}/voice_t.wav", "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((v2 * 32767).astype(np.int16).tobytes())
    json.dump(tl, open(f"{WORK}/timeline_t.json", "w"), ensure_ascii=False, indent=0)
    return tl

# ---------- 2. 章ごとの設定 ----------
PALS = {0: ('#f4e6dc', '#E36414'), 1: ('#ece4fb', '#5E3FC8'), 2: ('#fde3e6', '#D3263A'), 3: ('#f6ead9', '#7B5234'), 4: ('#e2ecfa', '#1F6FEB'),
        5: ('#fff0d9', '#E07A00'), 6: ('#e3f1ff', '#2D6CDF'), 7: ('#dff3f7', '#1A8FB0'), 8: ('#f1e6f7', '#8E3FB0'), 9: ('#e8eefc', '#3A5BD9'), 10: ('#f4e6dc', '#E36414')}
SHORT = {1: '脳は10%？', 2: '舌の地図？', 3: '剃ると濃くなる？', 4: '5秒ルール？', 5: 'ニンジンで夜目？', 6: '寒いと風邪？', 7: '水は1日8杯？', 8: '死後も髪と爪？', 9: '右脳・左脳タイプ？'}
STAMP_COL = {'ウソ！': '#D3263A', '半分ホント': '#E0A100'}
MARK_KIND = {'ウソ！': 'uso', '半分ホント': 'half'}
# 3D カット：vis（と、その章で何回目か）→ kind。q = 主張と予想（その章の最初の D 行の並び＋Q）
CLIP3D = {'3D:hook': ['hook'], '3D:promise': ['promise'], '3D:teaser': ['teaser'], 'q1': ['brainq'], '3D:c1_ans': ['brainin', 'brainall'], '3D:c4_ans': ['dropans']}
# 解説ボード（vis ＋ 何回目か → 中身）。items の文は台本の文の要約。li = その並びの何行目で出すか
B = lambda **k: k
BOARDS = {
 ('D:c1_myth', 1): B(style='col', head='なぜ信じられた？', nabe=[(0, 'think'), ('li1', 'joy')], items=[dict(li=0, sub='物語でおなじみ', text='眠っている90%を解放すると…', at=0.3), dict(li=0, text='→ 超人的な能力が手に入る？', color='#D3263A', at=3.6), dict(li=1, sub='ちょっと嬉しい話', text='「まだ本気を出していないだけ」')]),
 ('D:c1_neuro', 0): B(style='col', head='2017年の調査研究', nabe='point', nabeSide='L', items=[dict(li=0, text='古典的なニューロミスの一つ', sub='ニューロミス＝脳に関する誤解', at=0.6), dict(li=0, text='信じている人も少なくなかった', at=3.2)]),
 ('D:c1_src', 0): B(style='col', head='出典', nabe='joy', items=[dict(li=0, sub='Frontiers in Psychology（2017）', text='Macdonald ほか', at=0.3)], score=('信じてた人は', '+1つ')),
 ('D:c4_myth', 0): B(style='col', head='次は…', nabe='pointL', nabeSide='L', pal=4, items=[dict(li=0, text='みんなやったことがある、あのルール', big=False, at=0.3)]),
 ('D:c4_myth', 1): B(style='col', head='5秒ルール', nabe=[(0, 'think'), ('li1', 'joy')], items=[dict(li=0, sub='床に落とした食べ物も', text='5秒以内に拾えば安全？', big=True, at=0.8), dict(li=1, text='すぐ拾って食べたこと、ある？', color='#E36414')]),
 ('D:c4_exp', 0): B(style='row', head='ラトガース大学の実験', nabe='pointL', nabeSide='L', items=[dict(li=0, sub='表面', text='4種類', at=3.2), dict(li=0, sub='食品', text='4種類', at=4.6), dict(li=0, sub='接触時間', text='変えて', at=6.0), dict(li=0, sub='合計', text='{n}回の測定', count=2560, big=True, color='#D3263A', at=8.0)]),
 ('D:c2_myth', 0): B(style='col', head='次は…', nabe='pointL', nabeSide='L', pal=2, items=[dict(li=0, text='教科書で見た、あの図', big=True, at=0.3)]),
}

def chunks(text, n=30):
    parts = re.split(r'(?<=[。、！？])', text); out, cur = [], ''
    for p in parts:
        if not p: continue
        if len(cur) + len(p) <= n or not cur: cur += p
        else: out.append(cur); cur = p
    if cur: out.append(cur)
    res = []
    for c in out:  # まだ長いものは半分に
        while len(c) > n + 6: res.append(c[:len(c) // 2]); c = c[len(c) // 2:]
        res.append(c)
    return [r.rstrip('、') for r in res]

def build_plan(tl):
    lines = [e for e in tl if e["kind"] == "line"]; cards = [e for e in tl if e["kind"] == "card"]
    segn = lambda seg: 0 if seg == 'intro' else 10 if seg == 'outro' else int(seg[1:])
    plan = dict(total=tl[-1]["t1"], bases=[], subs=[], cards=[], chapters=[], stamps=[], asks=[], marks=[], notes=[], teasers=[], sfx=[])
    # 字幕
    for e in lines:
        cs = chunks(e["text"]); tot = sum(len(c) for c in cs); t = e["t0"]; speak = e["t1"] - e["t0"] - 0.1
        for c in cs: d = speak * len(c) / tot; plan["subs"].append(dict(t0=round(t, 3), t1=round(t + d + (0.1 if c is cs[-1] else 0), 3), text=c)); t += d
    for c in cards:
        n = int(c["seg"][1:]); plan["cards"].append(dict(t0=c["t0"], n=n, title=c["title"].split("　")[1])); plan["sfx"].append(("whoosh", c["t0"]))
    for n in range(1, 10):
        segl = [e for e in lines if e["seg"] == f"c{n}"]; c = [x for x in cards if x["seg"] == f"c{n}"][0]
        plan["chapters"].append(dict(t0=c["t0"], t1=segl[-1]["t1"], n=n, short=SHORT[n]))
    for e in lines:
        fx = e.get("fx", {})
        if fx.get("stamp"):
            if e is lines[0]: at = e["t0"] + (e.get("phrases") or [0, 0, 0, 0, 2.0])[-1]
            else: at = e["t0"] + 0.55 * (e["t1"] - e["t0"])  # 「答えは…」のあと
            col = STAMP_COL.get(fx["stamp"], '#E36414' if e is not lines[0] else '#D3263A')
            plan["stamps"].append(dict(t0=round(at, 3), text=fx["stamp"], color=col, **({"y": -300} if e is lines[0] else {}))); plan["sfx"].append(("stamp", at))
            if e is not lines[0]: plan["marks"].append(dict(t0=round(at + 0.25, 3), n=segn(e["seg"]), kind=MARK_KIND.get(fx["stamp"], 'none'))); plan["sfx"].append(("pop", at + 0.25))
        if fx.get("ask"): plan["asks"].append(dict(t0=e["t0"], t1=e["t1"])); plan["sfx"] += [("tick", e["t0"] + k * (e["t1"] - e["t0"]) / 3) for k in range(3)]
        if fx.get("note"): plan["notes"].append(dict(t0=e["t0"], t1=e["t1"], text=fx["note"]))
        if fx.get("teaser"): plan["teasers"].append(dict(t0=e["t0"], t1=e["t1"], items=fx["teaser"])); plan["sfx"] += [("pop", e["t0"] + 0.25 + j * 0.3) for j in range(len(fx["teaser"]))]
        if fx.get("score_intro"): plan["promise"] = dict(t0=e["t0"], t1=e["t1"])
    # 下地の並び（run）：同じ vis が続く行をまとめる。Q はひとつ前の並びにつなぐ。章カードは次の並びに含める
    runs = []
    for e in lines:
        v = e["vis"]; n = segn(e["seg"])
        if v == 'Q': runs[-1]["lines"].append(e); runs[-1]["t1"] = e["t1"]; continue
        if runs and runs[-1]["vis"] == v and runs[-1]["seg"] == e["seg"]: runs[-1]["lines"].append(e); runs[-1]["t1"] = e["t1"]; continue
        runs.append(dict(vis=v, seg=e["seg"], n=n, t0=e["t0"], t1=e["t1"], lines=[e]))
    for c in cards:  # カードの時間は次の並びに
        for r in runs:
            if abs(r["t0"] - c["t1"]) < 0.02: r["t0"] = c["t0"]
    count, clips = {}, []
    for r in runs:
        key = r["vis"]; idx = count.get(key, 0); count[key] = idx + 1
        has_q = any(x["vis"] == 'Q' for x in r["lines"]) or any(x.get("fx", {}).get("ask") for x in r["lines"])
        kind = None
        if has_q and f"q{r['n']}" in CLIP3D: kind = CLIP3D[f"q{r['n']}"][0]
        elif key in CLIP3D and idx < len(CLIP3D[key]): kind = CLIP3D[key][idx]
        if kind:
            name = f"{kind}_{r['t1'] - r['t0']:.2f}"; dur = round(r["t1"] - r["t0"], 2) + 0.1
            clips.append(dict(name=name, kind=kind, dur=dur, t0=r["t0"], t1=r["t1"]))
            plan["bases"].append(dict(t0=r["t0"], t1=r["t1"], type='clip', src=f"v2/{name}.mp4", **{"from": 0}))
        else:
            spec = BOARDS.get((key, idx)) or dict(style='col', head=None, items=[dict(li=i, text=x["text"][:24]) for i, x in enumerate(r["lines"][:3])])
            pal = PALS[spec.get('pal', r['n'])]; items = []
            for it in spec["items"]:
                li = it.get("li", 0); ln = r["lines"][min(li, len(r["lines"]) - 1)]
                at = (it["at"] + ln["t0"] - r["t0"]) if "at" in it else (ln["t0"] - r["t0"] + 0.2)
                items.append(dict(at=round(at, 2), text=it["text"], sub=it.get("sub"), color=it.get("color"), big=it.get("big", False), count=it.get("count"))); plan["sfx"].append(("pop", r["t0"] + at))
            nabe = spec.get("nabe") or 'point'
            if isinstance(nabe, str): nabe = [(0, nabe)]
            nabe = [(round(r["lines"][int(a[2:])]["t0"] - r["t0"], 2) if isinstance(a, str) else a, pose) for a, pose in nabe]
            b = dict(style=spec["style"], pal=list(pal), head=spec.get("head"), items=items, nabe=nabe, nabeSide=spec.get("nabeSide", 'R'))
            if spec.get("score"):
                ln = r["lines"][-1]; k = ln["text"].find(spec["score"][0]); at = ln["t0"] - r["t0"] + (ln["t1"] - ln["t0"]) * max(0, k) / len(ln["text"])
                b["score"] = dict(at=round(at, 2), text=f"{spec['score'][0]} {spec['score'][1]}"); plan["sfx"].append(("pop", r["t0"] + at))
            plan["bases"].append(dict(t0=r["t0"], t1=r["t1"], type='board', board=b))
    # 最初の行の前に隙間を作らない
    plan["bases"][0]["t0"] = 0.0
    return plan, clips

# ---------- 3. 3D カット ----------
def render_clips(clips, t_end, t_start=0.0):
    for c in clips:
        if c["t0"] >= t_end or c["t1"] <= t_start: continue
        out = f"{CLIPS}/{c['name']}.mp4"
        if not os.path.exists(out) or os.path.exists(out + ".part"):
            pj = f"{CLIPS}/{c['name']}.json"; json.dump({"composition": "Clip3D", "kind": c["kind"], "duration": c["dur"]}, open(pj, "w"))
            open(out + ".part", "w").close(); print("3D", c["name"], flush=True)
            subprocess.run(["node", "render.mjs", pj, out], check=True, cwd=short3d.REMOTION, stdout=subprocess.DEVNULL); os.remove(out + ".part")
            bad = short3d.dark_frames(out); segs = short3d.black_segments(out, 0, 1080)
            print(f"  {c['name']}: 急に暗いフレーム {len(bad)} / 黒い区間 {len(segs)}", flush=True)
        shutil.copy(out, f"{PUB}/{c['name']}.mp4")

# ---------- 4. 音（声＋BGM＋効果音） ----------
def tone(f0, f1, d, decay, kind='sin'):
    x = np.arange(int(SR * d)) / SR; ph = 2 * np.pi * np.cumsum(np.linspace(f0, f1, len(x))) / SR
    w = np.sin(ph) if kind == 'sin' else np.sign(np.sin(ph)) * 0.5
    return (w * np.exp(-x * decay)).astype(np.float32)
def noise(d, decay, seed=1):
    r = np.random.default_rng(seed); x = np.arange(int(SR * d)) / SR; return (r.standard_normal(len(x)) * np.exp(-x * decay)).astype(np.float32)
def sfx_bank():
    padd = lambda a, b: np.concatenate([a, np.zeros(max(0, len(b) - len(a)), np.float32)])[:max(len(a), len(b))] + np.concatenate([b, np.zeros(max(0, len(a) - len(b)), np.float32)])
    stamp = padd(tone(110, 45, 0.45, 9) * 0.9, noise(0.06, 60) * 0.25)
    pop = tone(700, 1500, 0.09, 30) * 0.35
    tick = padd(tone(1800, 1800, 0.05, 80) * 0.3, noise(0.02, 200, 3) * 0.1)
    n = noise(0.45, 4, 5); k = np.convolve(n, np.ones(12) / 12, 'same'); whoosh = (k * np.sin(np.linspace(0, np.pi, len(k))) * 0.5).astype(np.float32)
    return dict(stamp=stamp, pop=pop, tick=tick, whoosh=whoosh)
def bgm(n):
    t = np.arange(n) / SR; out = np.zeros(n, np.float32); bpm = 112; beat = 60 / bpm
    prog = [(261.63, 329.63, 392.0), (220.0, 261.63, 329.63), (174.61, 220.0, 261.63), (196.0, 246.94, 293.66)]
    nb = int(n / SR / beat) + 1
    for b in range(nb):
        a = int(b * beat * SR); ch = prog[(b // 8) % 4]
        for s in range(2):  # 8分の pluck（アルペジオ）
            f = ch[(b * 2 + s) % 3] * (2 if (b + s) % 4 == 3 else 1); st = a + int(s * beat / 2 * SR); L = min(int(SR * 0.3), n - st)
            if L <= 0: continue
            x = np.arange(L) / SR; out[st:st + L] += (np.sin(2 * np.pi * f * x) + 0.3 * np.sin(4 * np.pi * f * x)) * np.exp(-x * 9) * 0.22
        L = min(int(SR * 0.25), n - a)  # キック（1・3拍）とベース
        if L > 0 and b % 2 == 0: x = np.arange(L) / SR; out[a:a + L] += np.sin(2 * np.pi * (50 + 60 * np.exp(-x * 30)) * x) * np.exp(-x * 14) * 0.45
        L = min(int(SR * beat), n - a)
        if L > 0: x = np.arange(L) / SR; out[a:a + L] += np.sin(2 * np.pi * ch[0] / 2 * x) * np.exp(-x * 3) * 0.18
    return out / (np.abs(out).max() + 1e-6) * 0.075
def mix_audio(plan):
    with wave.open(f"{WORK}/voice_t.wav") as w: v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    n = len(v) + SR; m = np.zeros(n, np.float32); m[:len(v)] += v; m += bgm(n); bank = sfx_bank()
    for name, t in plan["sfx"]:
        s = bank[name]; a = int(t * SR); L = min(len(s), n - a)
        if L > 0: m[a:a + L] += s[:L] * (0.55 if name == 'pop' else 0.7)
    m = np.clip(m, -1, 1)
    with wave.open(f"{WORK}/mix.wav", "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((m * 32767).astype(np.int16).tobytes())

# ---------- 5. 書き出し ----------
def render_long(plan, t0, t1, out_mp4):
    p = dict(plan); p["start"] = t0
    props = {"composition": "LongV2", "plan": {k: v for k, v in p.items() if k != "sfx"}, "duration": round(t1 - t0, 3)}
    pj = f"{WORK}/longv2_props.json"; json.dump(props, open(pj, "w"), ensure_ascii=False)
    vid = f"{WORK}/video_noaudio.mp4"
    subprocess.run(["node", "render.mjs", pj, vid], check=True, cwd=short3d.REMOTION, env={**os.environ, "REMOTION_CONCURRENCY": os.environ.get("LONG_CONC", "1")})
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(t0), "-t", str(t1 - t0), "-i", f"{WORK}/mix.wav", f"{WORK}/mix_cut.wav"], check=True)
    af = short3d.loudnorm_filter(f"{WORK}/mix_cut.wav")
    subprocess.run(f'ffmpeg -y -loglevel error -i "{vid}" -i "{WORK}/mix_cut.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -ar 48000 -af "{af}" -shortest -movflags +faststart "{out_mp4}"', shell=True, check=True)
    return out_mp4

if __name__ == "__main__":
    tl = tighten(); plan, clips = build_plan(tl)
    json.dump(plan, open(f"{WORK}/plan.json", "w"), ensure_ascii=False, indent=1)
    t0, t1 = 0.0, plan["total"]
    if "--proto" in sys.argv: t0, t1 = map(float, sys.argv[sys.argv.index("--proto") + 1].split("-"))
    if "--plan-only" in sys.argv: print(json.dumps(clips, ensure_ascii=False, indent=0)); sys.exit()
    render_clips(clips, t1, t0); mix_audio(plan)
    out = os.path.join(WORK, f"proto_{int(t0)}-{int(t1)}.mp4" if "--proto" in sys.argv else "body_myths_v2.mp4")
    render_long(plan, t0, t1, out); print("OK", out)
