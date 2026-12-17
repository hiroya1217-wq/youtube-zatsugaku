"""3D実験枠1/4「月まで、地球が30個入る」： python3 production/2026-12-23_moon30_3d/make.py [--stills]
台本: scripts/2026-12-23_3D実験_月まで地球30個.md（数字は台本と NASA Moon Facts／NASA Earth Fact Sheet で確認済み）
3D場面: production/remotion/src/scenes/moon30.tsx"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
from lib import short3d
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-23_moon30_3d"))
OUT = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-23_月まで地球30個_3D.mp4"))
# 台本の文をそのまま、映像の切り替えに合わせて行に分けた（4つ目の要素は行のあとの間）
LINES = [
    ("hook", "月って、すぐそこに見えるよね。", None, 0.6),
    ("count", "でも地球と月の間には、地球が約30個も並ぶんだ。", "でも地球と月の間には、地球が、やく、さんじゅっこも並ぶんだ。", 1.6),
    ("diam", "地球の直径は約12,742km。", "地球の直径は、やく、いちまんにせんななひゃくよんじゅうにキロ。", 0.5),
    ("dist", "月までの距離は約384,400km。", "月までの距離は、やく、さんじゅうはちまんよんせんよんひゃくキロ。", 0.9),
    ("pong", "もし地球をピンポン玉にしたら、月は約1.2m先の小さな玉になる。", "もし地球をピンポン玉にしたら、月は、やく、いってんにメートル先の、小さな玉になる。", 1.4),
    ("wide", "近いようで、宇宙の距離はとんでもないんだね。", None, 0.5),
    ("next", "次回は太陽の大きさを3Dで見るよ。", "次回は、太陽の大きさを、スリーディーで見るよ。", 0.0),
]
EXPR = dict(hook="normal", count="surprise", diam="think", dist="surprise", pong="think", wide="surprise", next="joy")
os.makedirs(WORK, exist_ok=True)
short3d.prepare_public(["earth", "moon"])
if "--skip-voice" not in sys.argv: tl = short3d.timeline(WORK, LINES, speed=1.0)
else:
    import json; tl = json.load(open(f"{WORK}/timeline.json"))
short3d.props(WORK, tl, "moon30", "3Dで見る宇宙のスケール", "音声：VOICEVOX:青山龍星　陸地データ：Natural Earth",
              mascot=lambda e: EXPR[e["vis"]], telops=[("hook", "月まで地球30個!?", 0.0, 2.4)],
              next_text="次回：太陽の大きさを3Dで", notes=[("hook", "※地球・月はイメージ図"), ("pong", "※大きさと距離の比は実物どおり")])
if "--stills" in sys.argv: short3d.stills(WORK, [float(x) for x in sys.argv[sys.argv.index("--stills") + 1].split(",")])
else: print(short3d.render(WORK, OUT))
