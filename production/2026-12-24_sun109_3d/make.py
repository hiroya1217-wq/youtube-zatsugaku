"""3D実験2/4「太陽の直径に地球109個」： python3 production/2026-12-24_sun109_3d/make.py [--stills 1,5] [--skip-voice]
台本: scripts/2026-12-24_3D実験_太陽に地球109個.md（数字は NASA Sun Facts／NASA Sun Fact Sheet で確認）
3D場面: production/remotion/src/scenes/sun109.tsx（太陽の前に地球が倍々で並ぶ → 体積の点 → ピンポン玉と4.4mの玉 → 空から見た太陽）"""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
from lib import short3d
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-24_sun109_3d"))
OUT = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-24_太陽に地球109個_3D.mp4"))
LINES = [
    ("q", "太陽って、|地球よりどれくらい大きいと思う？", None, 0.8),
    ("count", "直径で比べると、|地球が約109個も並ぶんだ。", "直径で比べると、地球が、やく、ひゃくきゅうこも並ぶんだ。", 2.2),
    ("vol", "体積なら約130万個分。", "体積なら、やく、ひゃくさんじゅうまんこぶん。", 1.6),
    ("pong", "地球をピンポン玉にしたら、|太陽は直径約4.4mの|巨大な玉になる。", "地球をピンポン玉にしたら、太陽は、直径、やく、よんてんよんメートルの、巨大な玉になる。", 1.8),
    ("sky", "空では同じくらいに見えるのに、|実物は桁違いなんだね。", None, 0.8),
    ("next", "次回はタコの体の中を|3Dで見るよ。", "次回は、タコの体の中を、スリーディーで見るよ。", 0.0),
]
EXPR = dict(q="think", count="surprise", vol="surprise", pong="think", sky="surprise", next="joy")
os.makedirs(WORK, exist_ok=True)
short3d.prepare_public(["earth", "sun"])
if "--skip-voice" in sys.argv: tl = json.load(open(f"{WORK}/timeline.json"))
else: tl = short3d.timeline(WORK, LINES, speed=1.0)
short3d.props(WORK, tl, "sun109", "3Dで見る宇宙のスケール", "音声：VOICEVOX:青山龍星　陸地データ：Natural Earth",
              mascot=lambda e: EXPR[e["vis"]], telops=[("q", "太陽に地球109個!?", 0.0, 2.2, 100)],
              next_text="次回：タコの体の中を3Dで",
              notes=[("q", "※太陽・地球はイメージ図"), ("count", "※大きさの比は実物どおり"), ("vol", "※点の数はイメージ"), ("pong", "※大きさの比は実物どおり")])
if "--stills" in sys.argv: short3d.stills(WORK, [float(x) for x in sys.argv[sys.argv.index("--stills") + 1].split(",")])
else: print(short3d.render(WORK, OUT))
