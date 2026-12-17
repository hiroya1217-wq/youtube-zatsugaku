"""心理学のなぜ？ 実験枠1/4「スポットライト効果」： python3 production/2026-12-17_spotlight_3d/make.py [--stills 1,5]
台本: scripts/2026-12-17_心理学_スポットライト効果.md（出典 Gilovich, Medvec & Savitsky 2000）
3D場面: production/remotion/src/scenes/spotlight.tsx（実験を再現したイメージ。人物は簡単な人形）
断定を避けるため、台本の「見られていないんだ」「大丈夫」「精一杯なんだね」は、動画では「〜かも」の言い方にしている（台本の確認事項に記録）"""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
from lib import short3d
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-17_spotlight_3d"))
OUT = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-17_心理学_スポットライト効果_3D.mp4"))
LINES = [
    ("hook", "あなたの失敗、|実は思ったほど|見られていないかも。", None, 0.5),
    ("exp1", "心理学の実験で、|恥ずかしいTシャツを着た人に|「何人が気づいたと思う？」|と聞いたら、", "心理学の実験で、恥ずかしいティーシャツを着た人に、何人が気づいたと思う？と聞いたら、", 0.3),
    ("exp2", "実際の約2倍を|見積もったんだって。", "実際の、やく、にばいを、見積もったんだって。", 1.0),
    ("def1", "人は、自分の見た目や言動が|注目されている度合いを|過大評価しやすい。", None, 0.3),
    ("def2", "これをスポットライト効果と言うよ。", None, 0.6),
    ("relief1", "だから、やらかした日も、|思うほど気にしなくて|いいのかも。", None, 0.2),
    ("relief2", "みんな案外、|自分のことで精一杯なのかもね。", None, 0.6),
    ("cta", "最近やらかして|気になってること、|コメントで供養して。", None, 0.0),
]
EXPR = dict(hook="trouble", exp1="think", exp2="surprise", def1="normal", def2="quiz", relief1="joy", relief2="joy", cta="normal")
os.makedirs(WORK, exist_ok=True)
short3d.prepare_public([])
if "--skip-voice" in sys.argv: tl = json.load(open(f"{WORK}/timeline.json"))
else: tl = short3d.timeline(WORK, LINES, speed=1.0)
short3d.props(WORK, tl, "spotlight", "心理学のなぜ？", "音声：VOICEVOX:青山龍星",
              mascot=lambda e: EXPR[e["vis"]],
              telops=[("hook", "思ったほど見られてない？", 0.0, 2.6, 82), ("def2", "スポットライト効果", 0.0, 3.2, 100)],
              next_text="次回も「心理学のなぜ？」",
              notes=[("exp1", "※実験を再現したイメージ"), ("exp2", "※実験を再現したイメージ")])
if "--stills" in sys.argv: short3d.stills(WORK, [float(x) for x in sys.argv[sys.argv.index("--stills") + 1].split(",")])
else: print(short3d.render(WORK, OUT))
