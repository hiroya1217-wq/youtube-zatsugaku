"""みんなの悩み解決 1「ニキビ、潰すと中で何が起きてる？」（3D強化版）：
  python3 production/2026-12-20_acne_3d/make.py [--skip-voice] [--stills 1,5] [--chunk i/n] [--join n]
台本: scripts/2026-12-20_悩み解決_ニキビ.md（出典：日本皮膚科学会 尋常性痤瘡・酒皶治療ガイドライン2023、NIAMS Acne）
3D場面: production/remotion/src/scenes/acne.tsx（皮膚の断面ジオラマ。なべちゃんこが表面を歩き、カメラが毛穴の中へ入る）"""
import sys, os, json, wave, subprocess
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
from lib import short3d
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-20_acne_3d"))
OUT = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-20_悩み解決_ニキビ_3D.mp4"))
SCENE = "acne"
LINES = [
    ("hook", "ニキビ、|潰したくなるよね。|でも中で起きてるのは、|これ。", "ニキビ、潰したくなるよね。でも、中で起きてるのは、これ。", 0.35),
    ("clog", "ニキビは、毛穴に|皮脂と古い皮膚細胞が|詰まってできる。", "ニキビは、毛穴に、皮脂と、古い皮膚細胞が、詰まってできる。", 0.2),
    ("jp90", "日本では90％以上の人が|経験する、|身近な皮膚の病気だよ。", "日本では、きゅうじゅっパーセント以上の人が経験する、身近な皮膚の病気だよ。", 0.3),
    ("inflame", "詰まった毛穴の中では、|もともと皮膚にいる菌が増えて、|赤みや腫れの炎症が起きる。", None, 0.3),
    ("press", "ここで潰したり、|強くこすったりすると、|悪化のきっかけに|なることがある。", None, 0.2),
    ("wall", "毛包の壁が壊れると、|中身が周りの皮膚へ|漏れてしまうんだ。", "もうほうの壁が壊れると、中身が、周りの皮膚へ漏れてしまうんだ。", 0.35),
    ("close", "だから、気になっても|触らないことが大事。", None, 0.25),
    ("derm", "繰り返したり、|跡が心配なときは、|皮膚科に相談する|選択肢もあるよ。", "繰り返したり、跡が心配なときは、皮膚科に相談する選択肢もあるよ。", 0.3),
    ("next", "体のウソ常識、|長尺で9つまとめたよ。|関連動画から見てね。", "体のウソ常識、長尺で、ここのつまとめたよ。関連動画から見てね。", 0.6),
]
FPS = 30
def amp_env(work, n):
    with wave.open(f"{work}/voice.wav") as w:
        sr = w.getframerate(); v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    hop = sr // FPS; a = np.array([float(np.sqrt(np.mean(v[i * hop:(i + 1) * hop] ** 2))) if len(v[i * hop:(i + 1) * hop]) else 0.0 for i in range(n)])
    a = np.clip(a / (np.percentile(a[a > 0.01], 90) + 1e-6), 0, 1) if (a > 0.01).any() else a
    return [round(float(x), 3) for x in a]

os.makedirs(WORK, exist_ok=True)
short3d.prepare_public([])
if "--skip-voice" in sys.argv: tl = json.load(open(f"{WORK}/timeline.json"))
else: tl = short3d.timeline(WORK, LINES, speed=float(os.environ.get("SPEED", "0.98")), gap=0.2)
CREDIT = "音声：VOICEVOX:青山龍星　出典：日本皮膚科学会 尋常性痤瘡・酒皶治療ガイドライン2023／NIAMS「Acne」"
short3d.props(WORK, tl, SCENE, "みんなの悩み解決", CREDIT, mascot=False,
              telops=[("hook", "潰すと、中で何が？", 0.1, 3.0, 104)],
              next_text="長尺「体のウソ常識9選」\n▶ 関連動画から",
              notes=[("hook", "※模式図"), ("clog", "※模式図"), ("jp90", "※模式図"), ("inflame", "※模式図"), ("press", "※模式図。潰し方の説明ではありません"), ("wall", "※模式図"),
                     ("derm", "※一般的な情報で、医療上の助言ではありません")])
p = json.load(open(f"{WORK}/props.json")); p["amp"] = amp_env(WORK, int(np.ceil(p["duration"] * FPS)) + 2)
json.dump(p, open(f"{WORK}/props.json", "w"), ensure_ascii=False)
if os.path.exists(os.path.join(short3d.REMOTION, "src", "scenes", f"{SCENE}_state.ts")):
    subprocess.run(["node", os.path.join(short3d.REMOTION, "tools", "framecheck.mjs"), SCENE, f"{WORK}/props.json"], cwd=short3d.REMOTION)
print("duration", round(p["duration"], 2), {e["vis"]: (round(e["t0"], 2), round(e["t1"], 2)) for e in tl})
if "--stills" in sys.argv: short3d.stills(WORK, [float(x) for x in sys.argv[sys.argv.index("--stills") + 1].split(",")])
elif "--chunk" in sys.argv:
    i, n = map(int, sys.argv[sys.argv.index("--chunk") + 1].split("/")); nf = int(np.ceil(p["duration"] * FPS))
    env = dict(os.environ, FRAMES=f"{nf * (i - 1) // n}-{nf * i // n - 1}")
    subprocess.run(["node", os.path.join(short3d.REMOTION, "render.mjs"), f"{WORK}/props.json", f"{WORK}/part{i}.mp4"], check=True, cwd=short3d.REMOTION, env=env)
elif "--join" in sys.argv:
    n = int(sys.argv[sys.argv.index("--join") + 1])
    with open(f"{WORK}/parts.txt", "w") as f: f.writelines(f"file 'part{i}.mp4'\n" for i in range(1, n + 1))
    subprocess.run(f'ffmpeg -y -loglevel error -f concat -safe 0 -i "{WORK}/parts.txt" -c copy "{WORK}/video_noaudio.mp4"', shell=True, check=True)
    short3d.repair_dark(WORK)  # 黒画面・描きかけのフレームを探して描き直す
    print(short3d.mux(WORK, OUT))
