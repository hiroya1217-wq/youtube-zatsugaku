"""心理学のなぜ？ 第4回「ライキング・ギャップ」（3D強化版の試作）：
  python3 production/2026-12-27_liking_gap_3d/make.py [--skip-voice] [--stills 1,5] [--chunk i/n]
台本: scripts/2026-12-27_心理学_ライキングギャップ.md（出典 Boothby et al. 2018, Psychological Science）
3D場面: production/remotion/src/scenes/likinggap.tsx（なべちゃんこ3D・カフェ→頭の中の反省会議室→7段階のメーター。ポストプロセスつき）
--chunk i/n : 書き出しを n 分割した i 番目だけ行う（1本が長いので分けて書き出し、最後に --join でつなぐ）"""
import sys, os, json, wave, subprocess
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
from lib import short3d
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-27_liking_gap_3d"))
OUT = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-27_心理学_ライキングギャップ_3D.mp4"))
LINES = [
    ("hook", "話したあとの|「嫌われたかも」、|思い込みかもしれません。", "話したあとの、嫌われたかも、思い込みかもしれません。", 0.2),
    ("name", "これ、ライキング・|ギャップといいます。", "これ、ライキング・ギャップといいます。", 0.2),
    ("head", "初対面で話したあと、|頭の中でひとり反省会、|しませんか？", None, 0.25),
    ("lab", "ある研究で、初対面の2人に|5分ほど話してもらい、|相手への好意と、|好かれたと思う度合いを聞くと、",
     "ある研究で、初対面の二人に、五分ほど話してもらい、相手への好意と、好かれたと思う度合いを聞くと、", 0.15),
    ("meter", "7段階で、相手の実際の好意は|平均5.8。|本人の予想は5.2でした。",
     "七段階で、相手の実際の好意は、平均ごーてんはち。本人の予想は、ごーてんにでした。", 0.25),
    ("signal", "反省で頭がいっぱいで、|相手の「好き」のサインを|見落とすと|考えられています。", None, 0.2),
    ("observer", "会話の映像を見た第三者には、|その好意が|ある程度見えていました。", None, 0.2),
    ("months", "寮で暮らし始めた|学生どうしでは、|このズレが数か月|続いたことも。", None, 0.25),
    ("flip", "だから「嫌われたかも」は、|いったん保留でいいかも。", None, 0.2),
    ("askc", "最近の反省会、|いつでした？", None, 0.2),
    ("next", "次回も「心理学のなぜ？」。|長尺版も準備中です。", "次回も、心理学のなぜ。長尺版も準備中です。", 0.6),
]
FPS = 30
def amp_env(work, n):
    """口パク用：声の大きさをフレームごとに 0〜1 で"""
    with wave.open(f"{work}/voice.wav") as w:
        sr = w.getframerate(); v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    hop = sr // FPS; out = []
    for i in range(n):
        s = v[i * hop:(i + 1) * hop]; out.append(float(np.sqrt(np.mean(s * s))) if len(s) else 0.0)
    a = np.array(out); a = np.clip(a / (np.percentile(a[a > 0.01], 90) + 1e-6), 0, 1) if (a > 0.01).any() else a
    return [round(float(x), 3) for x in a]

os.makedirs(WORK, exist_ok=True)
short3d.prepare_public([])
if "--skip-voice" in sys.argv: tl = json.load(open(f"{WORK}/timeline.json"))
else: tl = short3d.timeline(WORK, LINES, speed=1.05, gap=0.2)
CREDIT = "音声：VOICEVOX:青山龍星　出典：Boothby et al. (2018), Psychological Science"
short3d.props(WORK, tl, "likinggap", "心理学のなぜ？", CREDIT, mascot=False,
              telops=[("hook", "実は好かれてる？", 0.1, 3.2, 110), ("name", "ライキング・ギャップ", 0.3, None, 104)],
              next_text="次回も「心理学のなぜ？」\n▶ 長尺は関連動画から",
              notes=[("head", "※イメージ"), ("lab", "※研究を再現したイメージ"), ("meter", "※高さは平均値（0〜7）の比"),
                     ("signal", "※イメージ"), ("observer", "※イメージ"), ("months", "※イメージ")])
p = json.load(open(f"{WORK}/props.json")); p["amp"] = amp_env(WORK, int(np.ceil(p["duration"] * FPS)) + 2)
json.dump(p, open(f"{WORK}/props.json", "w"), ensure_ascii=False)
subprocess.run(["node", os.path.join(short3d.REMOTION, "tools", "framecheck.mjs"), "likinggap", f"{WORK}/props.json"], cwd=short3d.REMOTION)
print("duration", round(p["duration"], 2), {e["vis"]: (round(e["t0"], 2), round(e["t1"], 2)) for e in tl})
if "--stills" in sys.argv: short3d.stills(WORK, [float(x) for x in sys.argv[sys.argv.index("--stills") + 1].split(",")])
elif "--chunk" in sys.argv:
    i, n = map(int, sys.argv[sys.argv.index("--chunk") + 1].split("/")); nf = int(np.ceil(p["duration"] * FPS))
    a = nf * (i - 1) // n; b = nf * i // n - 1
    env = dict(os.environ, FRAMES=f"{a}-{b}")
    subprocess.run(["node", os.path.join(short3d.REMOTION, "render.mjs"), f"{WORK}/props.json", f"{WORK}/part{i}.mp4"], check=True, cwd=short3d.REMOTION, env=env)
elif "--join" in sys.argv:
    n = int(sys.argv[sys.argv.index("--join") + 1])
    with open(f"{WORK}/parts.txt", "w") as f: f.writelines(f"file 'part{i}.mp4'\n" for i in range(1, n + 1))
    subprocess.run(f'ffmpeg -y -loglevel error -f concat -safe 0 -i "{WORK}/parts.txt" -c copy "{WORK}/video_noaudio.mp4"', shell=True, check=True)
    short3d.repair_dark(WORK)  # 黒画面・描きかけのフレームを探して描き直す
    print(short3d.mux(WORK, OUT))
elif "--skip-render" not in sys.argv: print(short3d.render(WORK, OUT))
