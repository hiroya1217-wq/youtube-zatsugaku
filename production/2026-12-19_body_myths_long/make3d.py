"""長尺「体のウソ常識9選」の 3D 実演カットを書き出す（2026-12-19〜）：
  python3 production/2026-12-19_body_myths_long/make3d.py [--stills 1,4] [--only c1_fact,T]
書き出した mp4 は output/2026-12-19_body_myths_long/clips3d/<図解名>.mp4 に置く。make.py（longform.build）が、その図解の場面で 3D カットを使う。
場面の中身: production/remotion/src/scenes/bodymyth3d.tsx"""
import sys, os, json, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
from lib import short3d
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-19_body_myths_long"))
OUTD = os.path.join(WORK, "clips3d"); os.makedirs(OUTD, exist_ok=True)
# 図解名 → (3Dの場面, 最長の秒数)。秒数は台本の行の長さまで（超える分は図解に戻る）
CUTS = [("T", "opening", 10.1), ("c1_fact", "brain", 8.0), ("c2_fact", "tongue", 12.0), ("c3_tip", "hair", 12.0), ("c4_res", "drop", 12.0),
        ("c5_fact", "carrot", 10.5), ("c6_temp", "nose", 12.0), ("c7_1945", "water", 12.0), ("c8_skin", "nail", 12.0), ("c9_study", "lr", 12.0)]
tl = json.load(open(f"{WORK}/timeline.json"))
span = {}
for e in tl:
    if e["kind"] != "line": continue
    v = "T" if e["vis"] == "T" else e["vis"][2:]
    span.setdefault(v, [e["t0"], e["t1"]]); span[v][1] = e["t1"]
only = sys.argv[sys.argv.index("--only") + 1].split(",") if "--only" in sys.argv else None
for name, kind, cap in CUTS:
    if only and name not in only: continue
    dur = round(min(cap, span[name][1] - span[name][0]), 2)
    props = {"composition": "Clip3D", "kind": kind, "duration": dur}
    pj = f"{OUTD}/{name}.json"; json.dump(props, open(pj, "w"))
    if "--stills" in sys.argv:
        subprocess.run(["node", "render.mjs", pj, f"{OUTD}/stills_{name}", "--stills", sys.argv[sys.argv.index("--stills") + 1]], check=True, cwd=short3d.REMOTION)
        continue
    out = f"{OUTD}/{name}.mp4"
    if os.path.exists(out) and "--force" not in sys.argv and not os.path.exists(out + ".part"): print(name, "書き出し済み"); continue
    open(out + ".part", "w").close()
    subprocess.run(["node", "render.mjs", pj, out], check=True, cwd=short3d.REMOTION); os.remove(out + ".part")
    bad = short3d.dark_frames(out); segs = short3d.black_segments(out, 0, 1080)
    print(f"{name}: {dur}s 急に暗いフレーム {len(bad)} / 黒い区間 {len(segs)}")
