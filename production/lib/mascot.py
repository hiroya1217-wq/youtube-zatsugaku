"""マスコット「なべちゃんこ」の配置（channel/mascot.md の配置ルール）。
素材は assets/mascot/mascot_<表情>.png（535x800・下端揃え・透過PNG）をそのまま使う。再生成しない。
表情: normal / surprise / think / quiz / joy / trouble

- 動画: ffmpeg の overlay で重ねる。上下にゆっくり揺らす（周期2秒）。
  plan は [(t0, t1, 表情, "small"|"big"), ...]。small＝右下に常駐、big＝導入・章の切れ目・まとめ用。
- 静止画（サムネ）: paste() で右側に置く。
"""
import os
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DIR = os.environ.get("MASCOT_DIR", os.path.join(ROOT, "assets", "mascot"))
EXPRS = ("normal", "surprise", "think", "quiz", "joy", "trouble")
SRC_W, SRC_H = 535, 800

def path(expr): return os.path.join(DIR, f"mascot_{expr}.png")
def available(): return all(os.path.exists(path(e)) for e in EXPRS)

# 横長（1920x1080）と縦長（1080x1920）の配置。y は下端の位置。
LAYOUT = {
    (1920, 1080): dict(small=dict(h=250, right=28, bottom=1062, amp=5), big=dict(h=640, right=70, bottom=900, amp=8)),
    (1080, 1920): dict(small=dict(h=300, right=24, bottom=1880, amp=6), big=dict(h=620, right=40, bottom=1500, amp=8)),
}

def merge(plan):
    """隣り合う同じ（表情, 大きさ）の区間をつなぐ。"""
    out = []
    for t0, t1, e, s in sorted(plan):
        if out and out[-1][2] == e and out[-1][3] == s and abs(out[-1][1] - t0) < 0.02: out[-1] = (out[-1][0], t1, e, s)
        else: out.append((t0, t1, e, s))
    return out

def filter_graph(plan, size=(1920, 1080), first_input=2, src="[vin]", dst="[vout]", period=2.0):
    """ffmpeg 用の入力引数と filter_complex の文字列を返す。"""
    plan = merge(plan); lay = LAYOUT[size]
    combos = sorted({(e, s) for _, _, e, s in plan})
    inputs, chains, cur = [], [], src
    for i, (e, s) in enumerate(combos):
        L = lay[s]; w = round(SRC_W * L["h"] / SRC_H)
        inputs.append(f'-loop 1 -framerate 24 -i "{path(e)}"')
        en = "+".join(f"between(t,{a:.3f},{b:.3f})" for a, b, ee, ss in plan if (ee, ss) == (e, s))
        x = size[0] - w - L["right"]; y = f"{L['bottom'] - L['h']}+{L['amp']}*sin(2*PI*t/{period})"
        lab = f"[m{i}]"; nxt = dst if i == len(combos) - 1 else f"[o{i}]"
        chains.append(f"[{first_input + i}:v]scale={w}:{L['h']},format=rgba{lab}")
        chains.append(f"{cur}{lab}overlay=x={x}:y='{y}':enable='{en}':shortest=1:format=auto{nxt}")
        cur = nxt
    if not combos: chains.append(f"{src}null{dst}")
    return " ".join(inputs), ";\n".join(chains)

def paste(im, expr, h, right=40, bottom=None, trim=False):
    """静止画に貼る（サムネ用）。右端から right px、下端を bottom に揃える。
    trim=True で透明な余白を左右だけ切り落とす（normal 以外は切り出し素材で湯気の端が切れているため、right=0 と合わせて画面の右端に付けると切れ目が目立たない）。"""
    m = Image.open(path(expr)).convert("RGBA")
    if trim: b = m.getbbox(); m = m.crop((b[0], 0, b[2], SRC_H))
    w = round(m.width * h / SRC_H); m = m.resize((w, h), Image.LANCZOS)
    bottom = im.height if bottom is None else bottom
    im.paste(m, (im.width - w - right, bottom - h), m); return im
