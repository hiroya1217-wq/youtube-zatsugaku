"""金星の長尺を生成する： python3 production/2026-12-18_venus/make.py [--skip-voice] [--skip-visuals]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
from script_data import SEGS
from lib.voicevox import synth
from lib import longform
import visuals
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-18_venus"))
OUT = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-18_金星が地獄の星と呼ばれる理由.mp4"))
if "--skip-voice" not in sys.argv: synth(SEGS, WORK)
if "--skip-visuals" not in sys.argv: visuals.venus_loop(); visuals.diagrams()
longform.build(WORK, lambda seg: "venus", "音声：VOICEVOX:青山龍星　画像：NASA", out_mp4=OUT)
for t, name in longform.chapters(WORK): print(t, name)
