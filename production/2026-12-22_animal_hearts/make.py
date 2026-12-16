"""動物の心臓の長尺を生成する： python3 production/2026-12-22_animal_hearts/make.py [--skip-voice] [--skip-visuals]
なべちゃんこ（assets/mascot/）を、導入・章カード・まとめは大きく、解説中は右下に小さく常駐させる（上下に揺れる）。"""
import sys, os, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..")); sys.path.insert(0, HERE)
from script_data import SEGS
from lib.voicevox import synth
from lib import longform
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-22_animal_hearts"))
OUT = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-22_動物の心臓の秘密7選.mp4"))
LOOPS = dict(intro="heartbg", c1="octo", c2="giraffe", c3="whale", c4="hum", c5="fish", c6="frog", c7="woodfrog", outro="heartbg")
NOTES = {k: "※イラストはイメージ" for k in ("octo", "giraffe", "whale", "fish", "frog", "woodfrog")}
NOTES["hum"] = "※イラスト・心拍の速さはイメージ"
CARD_EXPR = dict(c1="surprise", c2="think", c3="surprise", c4="joy", c5="think", c6="quiz", c7="surprise")
_prev = {"q": False}
def mascot_plan(e):
    if e["kind"] == "card": return (CARD_EXPR.get(e["seg"], "normal"), "big")
    txt, vis, seg = e["text"], e["vis"], e["seg"]
    after_q = _prev["q"]; _prev["q"] = "問題" in txt
    if seg == "intro":
        if vis == "T": return ("quiz" if "知っていますか" in txt else "normal", "big")
        return ("think", "small")
    if vis == "D:summary":
        if txt.startswith("今日は"): return ("joy", "big")
        if "コメント" in txt: return ("quiz", "big")
        return ("normal", "small")
    if vis == "D:next": return ("normal", "big")
    if "問題" in txt: return ("quiz", "small")
    if after_q: return ("surprise", "small")
    if any(w in txt for w in ("弱点", "止まってしまう", "大変", "考えられない", "足りなく")): return ("trouble", "small")
    if txt.endswith("？") or txt.endswith("でしょう。") or txt.endswith("でしょうか。"): return ("think", "small")
    return ("normal", "small")
if "--skip-voice" not in sys.argv: synth(SEGS, WORK)
if "--skip-visuals" not in sys.argv:
    subprocess.run([sys.executable, os.path.join(HERE, "visuals.py"), "diag"], check=True)
    subprocess.run([sys.executable, os.path.join(HERE, "visuals.py"), "loops"], check=True)
    subprocess.run([sys.executable, os.path.join(HERE, "visuals.py"), "thumb"], check=True)
longform.build(WORK, lambda seg: LOOPS[seg], "音声：VOICEVOX:青山龍星　イラスト：自作（模式図）", loop_notes=NOTES, out_mp4=OUT,
               mascot_plan=mascot_plan, card_pos=(760, 540), card_loop="heartbg")
for t, name in longform.chapters(WORK): print(t, name)
