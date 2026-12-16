"""錯覚クイズ3問Shorts（scripts/2026-12-16_錯覚クイズ3問.md）を生成する。
錯視図形（エビングハウス／ミュラー・リヤー／ポンゾ）はすべてコードで自作描画。
答えの場面では、補助線（点線）と重ね表示で「同じ」であることを画面上で示す。"""
import sys, os, math, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
from lib.common import F
from lib import shortform, brand
from PIL import Image, ImageDraw
W, H = 1080, 1920
YEL = (255, 214, 70); WHITE = (250, 250, 250); CYAN = (90, 220, 230); ORANGE = (255, 140, 60); GREY = (150, 160, 180); RED = (240, 80, 80); NAVY = (14, 22, 52)
SERIES = "目の錯覚クイズ"
LINES = [
 ("hook", "あなたは何回だまされる？目の錯覚クイズ3問！"),
 ("q1", "第1問。真ん中のオレンジの円、大きいのはAとB、どっち？"),
 ("q1t", "3、2、1。"),
 ("q1a", "正解は、どちらも同じ大きさ。"),
 ("q1w", "まわりの円と比べて、脳が大きさを判断してしまうと考えられています。"),
 ("q2", "第2問。AとBの線、長いのはどっち？"),
 ("q2t", "3、2、1。"),
 ("q2a", "正解は、どちらも同じ長さ。"),
 ("q2w", "線の端の矢羽の向きにつられて、長さの感じ方が変わるといわれています。"),
 ("q3", "第3問。線路の上の2本の横線、長いのはAとB、どっち？"),
 ("q3t", "3、2、1。"),
 ("q3a", "正解は、どちらも同じ長さ。"),
 ("q3w", "奥行きの手がかりがあると、脳が遠くにあるものを大きく見積もるためと考えられています。"),
 ("end", "何問正解した？コメントで教えて。次の錯覚クイズも、登録して待っててね。"),
]
BG = Image.new("RGB", (W, H), (20, 26, 48))
def dashed(d, p0, p1, col, w=5, dash=18, gap=12):
    (x0, y0), (x1, y1) = p0, p1; L = math.hypot(x1 - x0, y1 - y0)
    if L < 2: return
    n = int(L // (dash + gap)) + 1
    for k in range(n):
        a = k * (dash + gap) / L; b = min(1, (k * (dash + gap) + dash) / L)
        d.line((x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b), fill=col, width=w)
def label(d, x, y, s): d.text((x, y), s, font=F(64), fill=WHITE, anchor="mm", stroke_width=6, stroke_fill=(0, 0, 0))
def ease(x): x = max(0, min(1, x)); return x * x * (3 - 2 * x)
def countdown(d, tl, dur):
    n = 3 - int(tl / max(dur, 0.1) * 3); n = max(1, min(3, n))
    d.ellipse((465, 1225, 615, 1375), fill=RED, outline=WHITE, width=8); d.text((540, 1300), str(n), font=F(100), fill=WHITE, anchor="mm")

# ---- figure 1: Ebbinghaus (A: big surround, B: small surround); center radius identical
C = 62; FA = (540, 650); FB = (540, 1090)
def ebbinghaus(d, fade=1.0):
    g = tuple(int(GREY[i] * fade + 20 * (1 - fade)) for i in range(3))
    for k in range(6):
        a = k * math.pi / 3; x, y = FA[0] + 205 * math.cos(a), FA[1] + 205 * math.sin(a); d.ellipse((x - 105, y - 105, x + 105, y + 105), fill=g) if fade > 0.02 else None
    for k in range(8):
        a = k * math.pi / 4; x, y = FB[0] + 105 * math.cos(a), FB[1] + 105 * math.sin(a); d.ellipse((x - 28, y - 28, x + 28, y + 28), fill=g) if fade > 0.02 else None
    for (x, y) in (FA, FB): d.ellipse((x - C, y - C, x + C, y + C), fill=ORANGE)
    label(d, 160, FA[1], "A"); label(d, 160, FB[1], "B")
# ---- figure 2: Müller-Lyer, both shafts 560 px
L2 = 560; X0 = (W - L2) / 2; YA, YB = 640, 1020
def muller(d):
    for y, out in ((YA, True), (YB, False)):
        d.line((X0, y, X0 + L2, y), fill=WHITE, width=10)
        s = 70 if out else -70
        for x, sg in ((X0, 1), (X0 + L2, -1)):
            d.line((x, y, x + sg * s, y - 60), fill=WHITE, width=10); d.line((x, y, x + sg * s, y + 60), fill=WHITE, width=10)
    label(d, 120, YA, "A"); label(d, 120, YB, "B")
# ---- figure 3: Ponzo, bars 300 px
BAR = 300; Y3A, Y3B = 560, 1120; APEX = (540, 300)
def ponzo(d):
    for sx in (-1, 1):
        d.line((APEX[0], APEX[1], APEX[0] + sx * 470, 1330), fill=GREY, width=8)
    for k in range(9):
        y = 400 + k * 110; half = (y - APEX[1]) / (1330 - APEX[1]) * 470
        d.line((540 - half, y, 540 + half, y), fill=(70, 80, 100), width=4)
    for y in (Y3A, Y3B): d.line((540 - BAR / 2, y, 540 + BAR / 2, y), fill=ORANGE, width=16)
    label(d, 160, Y3A, "A"); label(d, 160, Y3B, "B")

def answer_text(d, s): brand.telop(d, 540, 255, s, 92, YEL)
def why_box(d): pass
def scene(key, tl, dur, tg):
    im = BG.copy(); d = ImageDraw.Draw(im)
    if key == "hook":
        brand.series_band(d, SERIES)
        brand.telop(d, 540, 520, "あなたは", 120, WHITE); brand.telop(d, 540, 680, "何回", 150, YEL); brand.telop(d, 540, 850, "だまされる？", 120, WHITE)
        d.ellipse((330, 1040, 450, 1160), fill=ORANGE); d.ellipse((630, 1040, 750, 1160), fill=ORANGE)
        return im
    q = key[:2]; phase = key[2:] or "q"
    brand.series_band(d, SERIES); d.text((W - 60, 150), f"第{q[1]}問", font=F(44), fill=WHITE, anchor="rm")
    if q == "q1":
        fade = 1 - ease((tl - 0.3) / 1.0) if phase == "a" else (0.0 if phase == "w" else 1.0)
        ebbinghaus(d, fade)
        if phase in ("a", "w"):
            k = ease((tl - 0.3) / 1.0) if phase == "a" else 1
            for xx in (540 - C, 540 + C): dashed(d, (xx, FA[1] - 120), (xx, FA[1] + (FB[1] - FA[1] + 120) * k), CYAN)
            d.text((540, (FA[1] + FB[1]) / 2), "同じ幅", font=F(48), fill=CYAN, anchor="mm") if k > 0.95 else None
    elif q == "q2":
        muller(d)
        if phase in ("a", "w"):
            k = ease((tl - 0.2) / 1.0) if phase == "a" else 1
            for xx in (X0, X0 + L2): dashed(d, (xx, YA - 120), (xx, YA - 120 + (YB - YA + 240) * k), CYAN)
            if k > 0.95:
                for y in (YA, YB): d.line((X0, y, X0 + L2, y), fill=CYAN, width=10)
    elif q == "q3":
        ponzo(d)
        if phase in ("a", "w"):
            k = ease((tl - 0.2) / 1.2) if phase == "a" else 1
            y = Y3A + (Y3B - Y3A) * k
            d.line((540 - BAR / 2, y, 540 + BAR / 2, y), fill=CYAN, width=10)
            for xx in (540 - BAR / 2, 540 + BAR / 2): dashed(d, (xx, Y3A - 50), (xx, Y3B + 50), CYAN, w=4)
            if k > 0.95: d.text((540, Y3B + 80), "Aを重ねると、ぴったり同じ", font=F(44), fill=CYAN, anchor="mm", stroke_width=5, stroke_fill=(0, 0, 0))
    if phase == "q": brand.telop(d, 540, 1300, "どっち？", 110, YEL)
    if phase == "t": countdown(d, tl, dur); brand.telop(d, 540, 255, "3秒考えて！", 92, WHITE)
    if phase == "a": answer_text(d, "正解：同じ大きさ！" if q == "q1" else "正解：同じ長さ！")
    if phase == "w": answer_text(d, "なぜ？")
    if key == "end":
        pass
    return im
def scene_all(key, tl, dur, tg):
    if key == "end":
        im = BG.copy(); d = ImageDraw.Draw(im); brand.series_band(d, SERIES)
        brand.telop(d, 540, 560, "何問", 150, YEL); brand.telop(d, 540, 730, "正解した？", 120, WHITE)
        d.text((540, 920), "コメントで教えてね", font=F(64), fill=WHITE, anchor="mm", stroke_width=6, stroke_fill=(0, 0, 0))
        brand.next_band(d, "次回も錯覚クイズ！登録して待っててね", y=1150)
        return im
    return scene(key, tl, dur, tg)
OUT = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-16_錯覚クイズ3問.mp4"))
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-16_illusion_short"))
tl = shortform.build(WORK, LINES, scene_all, "音声：VOICEVOX:青山龍星", OUT, speed=1.2)
print("duration", round(tl[-1]["t1"], 1))
