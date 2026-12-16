"""宇宙のゲップShorts（scripts/2026-12-19_宇宙でゲップすると吐く.md）を生成する。
イラストはすべて自作（実在人物の写真・肖像は使わない）。
台本の「宇宙飛行士の間では、これを『ウェットバープ』…と呼びます」は、出典では一般的な呼び方として書かれており
「宇宙飛行士の間で」の部分が出典と一致しないため、ナレーションから外した（確認事項に記録）。用語は画面表示のみ。"""
import sys, os, math, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
from lib.common import F
from lib import shortform
from PIL import Image, ImageDraw
W, H = 1080, 1920
YEL = (255, 214, 70); WHITE = (250, 250, 250); CYAN = (120, 220, 230); RED = (240, 90, 80); GREY = (170, 175, 190)
LINES = [
 ("hook", "宇宙でゲップをすると、吐きます。"),
 ("earth", "地球では、胃の中で軽いガスが上に集まって、ゲップとして出ていきます。"),
 ("space", "でも無重力では、ガスも食べ物も胃液も、全部まざって浮いたまま。"),
 ("wet", "だからゲップをすると、ガスと一緒に中身まで逆流してくるんです。"),
 ("quote", "元ISS船長のクリス・ハドフィールドも、「ゲップをすれば、口の中に吐く」と言っています。"),
 ("soda", "だから宇宙では、炭酸飲料もほぼ飲みません。"),
 ("next", "次回は、宇宙でくしゃみをするとどうなるか。気になったら登録して待っててください。"),
]
rng = np.random.default_rng(5)
BG = np.zeros((H, W, 3), np.uint8); BG[:] = (8, 10, 28)
for _ in range(1500):
    x, y = rng.integers(0, W - 2), rng.integers(0, H - 2); BG[y:y + 2, x:x + 2] = rng.integers(70, 220)
BGI = Image.fromarray(BG)
PART = [(rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(0, 6.28), rng.integers(0, 3)) for _ in range(46)]
def txt(d, x, y, s, size, fill=WHITE, sw=10): d.text((x, y), s, font=F(size), fill=fill, anchor="mm", stroke_width=sw, stroke_fill=(0, 0, 0))
def pop(tl): return min(1, 0.4 + tl * 3)
def astronaut(d, cx, cy, s, t):
    bob = 18 * math.sin(t * 1.6); cy += bob
    d.rounded_rectangle((cx - 1.0 * s, cy - 0.2 * s, cx + 1.0 * s, cy + 1.5 * s), int(0.4 * s), fill=(235, 238, 245), outline=(60, 70, 90), width=6)
    d.rounded_rectangle((cx - 0.55 * s, cy + 0.15 * s, cx + 0.55 * s, cy + 0.6 * s), 12, fill=(200, 210, 225))
    for sx in (-1, 1):
        d.rounded_rectangle((cx + sx * 1.0 * s - (0.35 * s if sx > 0 else 0) + (0 if sx > 0 else -0.0), cy, cx + sx * 1.0 * s + (0.0 if sx > 0 else 0.35 * s) + (0.35 * s if sx > 0 else -0.35 * s) * 0, cy + 1.0 * s), 30, fill=(225, 228, 238), outline=(60, 70, 90), width=5)
    d.ellipse((cx - 0.85 * s, cy - 1.75 * s, cx + 0.85 * s, cy - 0.05 * s), fill=(240, 242, 248), outline=(60, 70, 90), width=6)
    d.ellipse((cx - 0.6 * s, cy - 1.45 * s, cx + 0.6 * s, cy - 0.35 * s), fill=(30, 50, 90))
    d.ellipse((cx - 0.4 * s, cy - 1.3 * s, cx - 0.1 * s, cy - 1.05 * s), fill=(120, 160, 220))
def stomach(d, cx, cy, mode, t):
    d.rounded_rectangle((cx - 330, cy - 260, cx + 330, cy + 300), 200, outline=(240, 170, 160), width=12)
    d.rectangle((cx + 120, cy - 520, cx + 200, cy - 250), outline=(240, 170, 160), width=12); d.rectangle((cx + 126, cy - 262, cx + 194, cy - 240), fill=BG[0, 0].tolist() and (8, 10, 28))
    if mode == "earth":
        d.rounded_rectangle((cx - 315, cy + 20, cx + 315, cy + 285), 150, fill=(200, 150, 60))
        for k in range(10):
            ph = (t * 0.6 + k / 10) % 1; x = cx - 250 + (k * 53) % 500; y = cy + 200 - ph * 420
            d.ellipse((x - 18, y - 18, x + 18, y + 18), outline=(190, 230, 255), width=5)
        txt(d, cx, cy - 330 - 220 + 520 - 520 + 0, "", 10)
    else:
        for (ux, uy, ph, kind) in PART:
            x = cx + ux * 270 + 25 * math.sin(t * 1.3 + ph); y = cy + 20 + uy * 230 + 25 * math.cos(t * 1.1 + ph)
            if kind == 0: d.ellipse((x - 18, y - 18, x + 18, y + 18), outline=(190, 230, 255), width=5)
            elif kind == 1: d.ellipse((x - 16, y - 16, x + 16, y + 16), fill=(200, 150, 60))
            else: d.rounded_rectangle((x - 18, y - 12, x + 18, y + 12), 6, fill=(150, 190, 90))
        if mode == "wet":
            for k in range(8):
                ph = (t * 1.2 + k / 8) % 1; y = cy - 250 - ph * 300; x = cx + 160 + 10 * math.sin(k)
                col = [(190, 230, 255), (200, 150, 60), (150, 190, 90)][k % 3]; d.ellipse((x - 16, y - 16, x + 16, y + 16), fill=col)
def scene(key, tl, dur, tg):
    im = BGI.copy(); d = ImageDraw.Draw(im)
    if key == "hook":
        astronaut(d, 540, 1000, 190, tg); txt(d, 540, 330, "ゲップ＝嘔吐！？", int(118 * pop(tl)), YEL)
    elif key == "earth":
        txt(d, 540, 280, "地球の胃", 96, WHITE); stomach(d, 540, 960, "earth", tg); txt(d, 540, 1320, "ガスは上・中身は下", 64, CYAN, 6)
    elif key == "space":
        txt(d, 540, 280, "無重力の胃", 96, WHITE); stomach(d, 540, 960, "space", tg); txt(d, 540, 1320, "全部まざって浮く", 64, CYAN, 6)
    elif key == "wet":
        stomach(d, 540, 1000, "wet", tg); txt(d, 540, 280, "ウェットバープ", int(110 * pop(tl)), YEL); txt(d, 540, 410, "（濡れたゲップ）", 60, WHITE, 6)
    elif key == "quote":
        d.rounded_rectangle((90, 560, 990, 1180), 40, fill=(25, 32, 60), outline=YEL, width=6)
        txt(d, 540, 680, "元ISS船長", 60, GREY, 6); txt(d, 540, 780, "クリス・ハドフィールド", 64, WHITE, 6)
        txt(d, 540, 950, "「ゲップをすれば、", 76, YEL, 8); txt(d, 540, 1060, "口の中に吐く」", 76, YEL, 8)
    elif key == "soda":
        cx, cy = 540, 960
        d.rounded_rectangle((cx - 150, cy - 280, cx + 150, cy + 280), 40, fill=(200, 60, 60)); d.rectangle((cx - 150, cy - 60, cx + 150, cy + 60), fill=(240, 240, 240))
        for k in range(6):
            ph = (tg * 0.8 + k / 6) % 1; d.ellipse((cx - 100 + k * 40 - 10, cy - 300 - ph * 200 - 10, cx - 100 + k * 40 + 10, cy - 300 - ph * 200 + 10), outline=(190, 230, 255), width=4)
        if tl > 0.6:
            d.line((cx - 260, cy - 260, cx + 260, cy + 260), fill=RED, width=34); d.line((cx + 260, cy - 260, cx - 260, cy + 260), fill=RED, width=34)
        txt(d, 540, 300, "炭酸飲料は", 96, WHITE); txt(d, 540, 420, "ほぼ飲まない", int(100 * pop(tl)), YEL)
    elif key == "next":
        astronaut(d, 540, 1020, 170, tg); txt(d, 540, 300, "次回", 80, WHITE); txt(d, 540, 430, "宇宙でくしゃみをすると？", int(80 * pop(tl)), CYAN)
    return im
OUT = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-19_宇宙でゲップすると吐く.mp4"))
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-19_burp_short"))
tl = shortform.build(WORK, LINES, scene, "音声：VOICEVOX:青山龍星", OUT, notes={"earth": "※図はイメージ", "space": "※図はイメージ", "wet": "※図はイメージ"})
print("duration", round(tl[-1]["t1"], 1))
