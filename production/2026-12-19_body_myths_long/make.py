"""体のウソ常識9選（長尺）を生成する： python3 production/2026-12-19_body_myths_long/make.py [--skip-voice] [--skip-visuals]
台本: scripts/2026-12-19_体のウソ常識9選_長尺.md（出典で確認できない文は外した／言い換えた。台本の確認事項に記録）
シリーズ名「体のウソ常識」を左上に常時表示、章ラベルに進捗（●●●○○○ 3/9）、なべちゃんこは右下に常駐（章カードは大きく）。"""
import sys, os, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..")); sys.path.insert(0, HERE)
from script_data import SEGS, SERIES
from lib.voicevox import synth
from lib import longform
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-19_body_myths_long"))
OUT = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-19_体のウソ常識9選_長尺.mp4"))
# --hook 信じてた？ … 冒頭カードとサムネの1行目を差し替えた版を別名で出す（元の版は残す）
if "--hook" in sys.argv:
    os.environ["BODY_HOOK"] = sys.argv[sys.argv.index("--hook") + 1]
    OUT = OUT.replace(".mp4", "_差し替え版.mp4")
CARD = ["surprise", "think", "quiz", "surprise", "think", "quiz", "surprise", "think", "quiz"]
def mascot_plan(e):
    seg, vis, txt = e["seg"], e.get("vis", ""), e.get("text", "")
    if e["kind"] == "card": return (CARD[int(seg[1:]) - 1], "big")
    if vis == "D:summary" and txt.startswith("9つの"): return ("joy", "big")
    if vis == "D:next": return ("joy", "small")
    if vis.endswith("_myth") or vis == "D:intro_x": return ("surprise" if "ウソ" in txt else "trouble", "small")
    if vis.endswith("_fact"): return ("joy", "small")
    if "？" in txt or "なぜ" in txt: return ("think", "small")
    if vis == "T": return ("quiz", "small")
    return ("normal", "small")
if "--skip-voice" not in sys.argv: synth(SEGS, WORK, speed=0.93, gap=0.45, seggap=0.9)
if "--skip-visuals" not in sys.argv:
    for a in (("diag",) if "--hook" in sys.argv else ("diag", "loops", "thumb")): subprocess.run([sys.executable, os.path.join(HERE, "visuals.py"), a], check=True)
longform.build(WORK, lambda seg: "bg", "音声：VOICEVOX:青山龍星", out_mp4=OUT, mascot_plan=mascot_plan, card_pos=(760, 540),
               card_loop="bg", series=SERIES, progress=True)
for t, name in longform.chapters(WORK): print(t, name)
