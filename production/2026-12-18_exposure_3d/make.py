"""心理学のなぜ？ 第3回「単純接触効果」： python3 production/2026-12-18_exposure_3d/make.py [--stills 1,5] [--skip-voice]
台本: scripts/2026-12-18_心理学_単純接触効果.md（出典 Zajonc 1968／Montoya et al. 2017）
3D場面: production/remotion/src/scenes/exposure.tsx（第2回3D版と同じ「机の上」の作り。グラフの軸に数字は出さない）
台本の文はそのまま。映像の切り替えに合わせて行を分け、字幕の改行位置を「|」で指定している"""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
from lib import short3d
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-18_exposure_3d"))
OUT = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-18_心理学_単純接触効果_3D.mp4"))
LINES = [
    ("hook", "最初は変だと思ったのに、|何回も見るうちに|好きになること、ない？", None, 1.0),
    ("rep", "報酬も理由もなく、|ただ繰り返し触れるだけで|好意が上がりやすくなる。", "報酬も理由もなく、ただ繰り返し触れるだけで、好意が上がりやすくなる。", 1.2),
    ("name", "これを単純接触効果と言うよ。", "これを、たんじゅんせっしょくこうかと言うよ。", 0.9),
    ("but", "ただし、見せれば|必ず好きになるわけじゃない。", None, 0.6),
    ("meta", "2017年のメタ分析では、|好意は上がったあと、|見せすぎると下がる|逆U字の形だったんだ。", "にせんじゅうななねんのメタ分析では、好意は上がったあと、見せすぎると下がる、ぎゃくユーじの形だったんだ。", 1.8),
    ("ask", "なべちゃんこも、|見れば見るほど|好きになってもらえるかな？", None, 0.3),
]
EXPR = dict(hook="think", rep="normal", name="quiz", but="trouble", meta="think", ask="joy")
os.makedirs(WORK, exist_ok=True)
short3d.prepare_public([])
if "--skip-voice" in sys.argv: tl = json.load(open(f"{WORK}/timeline.json"))
else: tl = short3d.timeline(WORK, LINES, speed=0.95)
short3d.props(WORK, tl, "exposure", "心理学のなぜ？", "音声：VOICEVOX:青山龍星",
              mascot=lambda e: EXPR[e["vis"]],
              telops=[("hook", "見るほど好きになる？", 0.0, 2.6, 90), ("name", "単純接触効果", 0.0, 3.0, 110),
                      # 映像指示「対象や条件で変わることを字幕で一言添える」
                      ("but", "※好きになり方は、対象や条件で変わる", 0.3, None, 42, 1085, "#ffffff"),
                      ("meta", "※好きになり方は、対象や条件で変わる", 0.0, None, 42, 1085, "#ffffff")],
              next_text="次回も「心理学のなぜ？」",
              notes=[("rep", "※イメージ。メーターは目安"), ("meta", "※グラフは形のイメージ")])
if "--stills" in sys.argv: short3d.stills(WORK, [float(x) for x in sys.argv[sys.argv.index("--stills") + 1].split(",")])
else: print(short3d.render(WORK, OUT))
