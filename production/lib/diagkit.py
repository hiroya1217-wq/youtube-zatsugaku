"""長尺の図解（1920x1080）をPILで描くための共通部品。2倍の大きさで描いて縮小する（ふちが滑らかになる）。
画面の使い方（lib/longform.py の重ねと合わせる）:
  左上＝シリーズ名の帯と章ラベル（y<160）、右上＝クレジット、下中央＝字幕（y>900）、右下＝なべちゃんこ（x>1680, y>780）
  図解の中身は x 80〜1840, y 200〜890 に収める。注記は note()（右上、クレジットの下）。"""
import math, numpy as np
from PIL import Image, ImageDraw
from .common import F, text_c
W, H, S = 1920, 1080, 2
WHITE = (246, 246, 246); GREY = (170, 176, 192); YEL = (255, 214, 70); RED = (236, 72, 82); BLUE = (80, 150, 255)
NAVY = (14, 22, 52); CYAN = (120, 220, 235); GREEN = (90, 200, 120); ORANGE = (245, 150, 60); PINK = (255, 140, 170); PURPLE = (170, 120, 230)
THEMES = dict(base=((16, 24, 58), (38, 20, 52)), myth=((52, 16, 30), (20, 12, 40)), fact=((12, 40, 46), (14, 22, 52)),
              src=((24, 26, 40), (14, 16, 28)), warm=((48, 30, 20), (24, 16, 34)))
_BG = {}

def bg(theme="base"):
    if theme not in _BG:
        c1, c2 = THEMES[theme]; w, h = W * S, H * S
        y = np.linspace(0, 1, h)[:, None, None]; g = np.array(c1, np.float32) * (1 - y) + np.array(c2, np.float32) * y
        xx = np.linspace(-1, 1, w)[None, :]; yy = np.linspace(-1, 1, h)[:, None]
        g = g * np.clip(1.25 - 0.45 * np.sqrt(xx ** 2 + yy ** 2), 0.55, 1.2)[..., None]
        _BG[theme] = Image.fromarray(np.clip(g * np.ones((h, w, 1)), 0, 255).astype(np.uint8))
    return _BG[theme].copy()

def canvas(theme="base"): im = bg(theme); return im, ImageDraw.Draw(im)
def down(im): return im.resize((W, H), Image.LANCZOS)
def P(pts): return [(x * S, y * S) for x, y in pts]
def T(d, x, y, s, size, fill=WHITE, sw=0, anchor="mm", bold=True): text_c(d, x * S, y * S, s, size * S, fill, sw=sw * S, anchor=anchor, bold=bold)
def tw(d, s, size, bold=True): return d.textlength(s, font=F(size * S, bold)) / S
def fit(d, s, size, maxw, bold=True):
    while size > 20 and tw(d, s, size, bold) > maxw: size -= 2
    return size
def rr(d, box, r, fill=None, outline=None, w=0): d.rounded_rectangle(P([box[:2], box[2:]]), r * S, fill=fill, outline=outline, width=w * S)
def ell(d, box, fill=None, outline=None, w=0): d.ellipse(P([box[:2], box[2:]]), fill=fill, outline=outline, width=w * S)
def line(d, pts, col=WHITE, w=6): d.line(P(pts), fill=col, width=w * S, joint="curve")
def arrow(d, x0, y0, x1, y1, col=YEL, w=10, head=34):
    line(d, [(x0, y0), (x1, y1)], col, w); a = math.atan2(y1 - y0, x1 - x0)
    d.polygon(P([(x1 + math.cos(a) * 6, y1 + math.sin(a) * 6), (x1 - head * math.cos(a - 0.45), y1 - head * math.sin(a - 0.45)), (x1 - head * math.cos(a + 0.45), y1 - head * math.sin(a + 0.45))]), fill=col)
def pill(d, x, y, s, size=40, fill=YEL, col=NAVY):
    w = tw(d, s, size) + 70; rr(d, (x - w / 2, y - size * 0.9, x + w / 2, y + size * 0.9), size * 0.9, fill=fill); T(d, x, y, s, size, col); return w
def title(d, s, sub=None, y=225, col=YEL):
    T(d, 960, y, s, fit(d, s, 64, 1500), col, sw=3)
    if sub: T(d, 960, y + 70, sub, 34, GREY, bold=False)
def note(d, s): T(d, 1880, 82, s, 24, GREY, anchor="rm", bold=False)
def xmark(d, cx, cy, r, col=RED, w=22):
    line(d, [(cx - r, cy - r), (cx + r, cy + r)], col, w); line(d, [(cx + r, cy - r), (cx - r, cy + r)], col, w)
def check(d, cx, cy, r, col=GREEN, w=22): line(d, [(cx - r, cy), (cx - r * 0.3, cy + r * 0.7), (cx + r, cy - r * 0.8)], col, w)
def wrap(d, s, size, maxw):
    """日本語を maxw に収まるよう行分け（句読点・「」の後ろを優先）"""
    out, cur = [], ""
    for ch in s:
        if ch in "、。」』）？！" and cur:  # 閉じかっこ・句読点は行頭に置かない
            cur += ch; continue
        if tw(d, cur + ch, size) > maxw and cur:
            k = max([cur.rfind(c) for c in "、。」』）？！ "] + [-1])
            if k >= len(cur) * 0.5: out.append(cur[:k + 1]); cur = cur[k + 1:] + ch
            else: out.append(cur); cur = ch
        else: cur += ch
    if cur: out.append(cur)
    return out
def para(d, x, y, s, size, maxw, col=WHITE, gap=1.35, anchor="mm"):
    ls = wrap(d, s, size, maxw); y0 = y - (len(ls) - 1) * size * gap / 2
    for i, l in enumerate(ls): T(d, x, y0 + i * size * gap, l, size, col, anchor=anchor)
    return len(ls)

def myth_card(d, text, x=960, y=520, w=1300, h=330, label="ウソ常識？"):
    rr(d, (x - w / 2, y - h / 2, x + w / 2, y + h / 2), 40, fill=(255, 246, 236), outline=RED, w=8)
    pill(d, x - w / 2 + 150, y - h / 2, label, 40, RED, WHITE)
    s = fit(d, text, 76, w - 140)
    if s < 44: para(d, x, y + 10, text, 56, w - 140, (60, 20, 30))
    else: T(d, x, y + 10, text, s, (60, 20, 30))

def fact_card(d, head, body=None, x=960, y=540, w=1400, h=400):
    rr(d, (x - w / 2, y - h / 2, x + w / 2, y + h / 2), 40, fill=(236, 252, 242), outline=GREEN, w=8)
    pill(d, x - w / 2 + 130, y - h / 2, "実際は", 40, GREEN, WHITE)
    T(d, x, y - (60 if body else 0), head, fit(d, head, 66, w - 120), (16, 70, 40))
    if body: para(d, x, y + 80, body, 40, w - 160, (40, 70, 60))

def src_card(d, lines, x=960, y=540):
    rr(d, (x - 760, y - 230, x + 760, y + 230), 36, fill=(30, 34, 54), outline=GREY, w=4)
    pill(d, x - 640, y - 230, "出典", 40, WHITE, NAVY)
    y0 = y - (len(lines) - 1) * 32
    for i, l in enumerate(lines): T(d, x, y0 + i * 64, l, fit(d, l, 38, 1420, False), WHITE if i == 0 else GREY, bold=(i == 0))
