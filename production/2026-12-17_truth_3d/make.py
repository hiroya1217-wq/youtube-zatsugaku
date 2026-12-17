"""心理学のなぜ？ 実験枠2/4「真実錯覚効果」： python3 production/2026-12-17_truth_3d/make.py [--stills 1,5]
台本: scripts/2026-12-17_心理学_真実錯覚効果.md（出典 Ye et al. 2026, Nature Communications 17, 3270）
3D場面: production/remotion/src/scenes/truth3d.tsx（立体感を強めた版：机・厚みのあるカード・立体の計器・影・斜めのカメラ）
  旧版（正面からの平らな見た目）は scenes/truth.tsx。--flat で旧版を書き出す
うわさのカードは伏せ字。メーターの目盛りの数字は出さない
断定を避けるため、1行目と3行目は言い方を変えている（台本の確認事項に記録）"""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
from lib import short3d
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-17_truth_3d"))
FLAT = "--flat" in sys.argv
SCENE = "truth" if FLAT else "truth3d"
OUT = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-17_心理学_真実錯覚効果_3D.mp4" if FLAT else "2026-12-17_心理学_真実錯覚効果_3D_v2.mp4"))
LINES = [
    ("hook", "何回も聞いた嘘は、|本当っぽく聞こえやすいんだって。", None, 1.0),
    ("exp", "同じ文を繰り返し見ると、|新しい文より|「本当っぽい」と感じやすくなる。", "同じ文を繰り返し見ると、新しい文より、本当っぽい、と感じやすくなる。", 0.6),
    ("name", "これを真実錯覚効果と言うよ。", "これを、しんじつさっかくこうかと言うよ。", 0.9),
    ("meta", "2026年のメタ分析でも、|小さいけれど、たしかにある|効果だったんだって。", "にせんにじゅうろくねんのメタ分析でも、小さいけれど、たしかにある効果だったんだって。", 0.9),
    ("warn", "だから、怪しい情報ほど|「前に聞いたことがある」で|信じないでね。", "だから、怪しい情報ほど、前に聞いたことがある、で信じないでね。", 0.9),
    ("ask", "この動画の最初の文、|2回目に聞いたとき|本当っぽく感じなかった？", "この動画の最初の文、にかいめに聞いたとき、本当っぽく感じなかった？", 0.0),
]
EXPR = dict(hook="think", exp="normal", name="quiz", meta="think", warn="trouble", ask="surprise")
os.makedirs(WORK, exist_ok=True)
short3d.prepare_public([])
if "--skip-voice" in sys.argv: tl = json.load(open(f"{WORK}/timeline.json"))
else: tl = short3d.timeline(WORK, LINES, speed=0.97)
short3d.props(WORK, tl, SCENE, "心理学のなぜ？", "音声：VOICEVOX:青山龍星",
              mascot=lambda e: EXPR[e["vis"]],
              telops=[("hook", "くり返すと本当っぽい？", 0.0, 2.6, 84), ("name", "真実錯覚効果", 0.0, 3.0, 110)],
              next_text="次回も「心理学のなぜ？」",
              notes=[("exp", "※イメージ。メーターは目安"), ("meta", "※イメージ。メーターは目安")])
if "--stills" in sys.argv: short3d.stills(WORK, [float(x) for x in sys.argv[sys.argv.index("--stills") + 1].split(",")])
else: print(short3d.render(WORK, OUT))
