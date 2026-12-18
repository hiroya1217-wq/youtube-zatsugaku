"""体のウソ常識 3D試作1本目「舌の味覚地図」： python3 production/2026-12-19_tongue_3d/make.py [--stills 1,5] [--skip-voice]
台本: scripts/2026-12-19_3D実験_舌の味覚地図.md（出典 Munger 2017, Smithsonian Magazine）
3D場面: production/remotion/src/scenes/tongue3dv2.tsx（3Dキャラ版：なべちゃんこ3Dが舌の上を歩いて実演。明るいスタジオ・影・つやのある質感）
  --v1 で最初の版（scenes/tongue3d.tsx、2Dのなべちゃんこ常駐）を書き出す"""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
from lib import short3d
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-19_tongue_3d"))
V1 = "--v1" in sys.argv
OUT = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-19_舌の味覚地図_3D.mp4" if V1 else "2026-12-19_舌の味覚地図_3Dキャラ版.mp4"))
if not V1: WORK = WORK + "_v2"
LINES = [
    ("map", "舌の先は甘い、|奥は苦い。", None, 0.3),
    ("lie", "この地図、|実はウソです。", None, 1.0),
    ("hist1", "教科書で見た味覚地図の元は、|1901年の研究で測った|「感じやすさの小さな差」でした。",
     "教科書で見た味覚地図の元は、せんきゅうひゃくいちねんの研究で測った、感じやすさの小さな差、でした。", 1.0),
    ("hist2", "ところが1940年代に|グラフが描き直される過程で、|その差が誇張されて|「甘い専用」「苦い専用」の|地図に変わってしまったんです。",
     "ところが、せんきゅうひゃくよんじゅうねんだいに、グラフが描き直される過程で、その差が誇張されて、甘い専用、苦い専用、の地図に変わってしまったんです。", 1.0),
    ("fact1", "実際は、甘い・塩辛い・|酸っぱい・苦いの受容体は|舌全体に分布しています。", "実際は、甘い、塩辛い、酸っぱい、苦いの受容体は、舌全体に分布しています。", 1.2),
    ("fact2", "場所で小さな差はあっても、|専用の区域はありません。", None, 1.0),
    ("ask1", "じゃあ、舌の先に|苦いものを置いたら？", None, 1.0),
    ("ask2", "ちゃんと苦く感じます。|試したことある？", None, 1.2),
]
EXPR = dict(map="normal", lie="surprise", hist1="think", hist2="trouble", fact1="quiz", fact2="normal", ask1="think", ask2="joy")
os.makedirs(WORK, exist_ok=True)
short3d.prepare_public([])
if "--skip-voice" in sys.argv: tl = json.load(open(f"{WORK}/timeline.json"))
else: tl = short3d.timeline(WORK, LINES, speed=0.95)
short3d.props(WORK, tl, "tongue3d" if V1 else "tongue3dv2", "体のウソ常識", "音声：VOICEVOX:青山龍星　出典：Munger (2017), Smithsonian Magazine",
              mascot=(lambda e: EXPR[e["vis"]]) if V1 else False,
              telops=[("lie", "実はウソ", 0.2, 2.4, 130),
                      # 映像指示「感じやすさの小さな差はある」を字幕で残す
                      ("fact2", "※場所による感じやすさの小さな差はある", 0.0, None, 42, 1085, "#ffffff")],
              next_text="次回も「体のウソ常識」",
              notes=[("map", "※学校で習った地図（誤り）"), ("hist1", "※グラフは形のイメージ"), ("hist2", "※グラフは形のイメージ"), ("fact1", "※3Dは模式図")])
if "--stills" in sys.argv: short3d.stills(WORK, [float(x) for x in sys.argv[sys.argv.index("--stills") + 1].split(",")])
else: print(short3d.render(WORK, OUT))
