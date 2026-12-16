"""動物の心臓の長尺用：動物イラスト・心臓図解（diag/*.png）、動くイラスト（loops/*.mp4）、サムネ（thumb.png）。
素材はすべてこのスクリプトでの自作描画（動物・心臓は模式的なイラスト）。マスコットは assets/mascot/ をそのまま使う。
右下（x>1680, y>780）はマスコット常駐の位置なので空けておく。T・summary・next は右側（x>1400）を大きいマスコット用に空ける。"""
import sys, os, math, subprocess, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from PIL import Image, ImageDraw, ImageFilter
from lib.common import F, text_c
from lib import mascot
from script_data import SERIES
W, H = 1920, 1080; S = 2  # 2倍で描いて縮小（アンチエイリアス）
WORK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "output", "2026-12-22_animal_hearts")
WHITE = (246, 246, 246); GREY = (175, 180, 195); YEL = (255, 214, 70); RED = (236, 72, 82); BLUE = (80, 150, 255)
NAVY = (14, 22, 52); CYAN = (120, 220, 235); PURPLE = (170, 110, 220); GREEN = (110, 200, 120); ORANGE = (245, 150, 60)
ICE = (190, 230, 255)

# ---------- 背景 ----------
def gradient(c1=(16, 26, 60), c2=(46, 18, 40), w=W, h=H):
    y = np.linspace(0, 1, h)[:, None, None]; x = np.linspace(-1, 1, w)[None, :, None]
    g = np.array(c1, np.float32) * (1 - y) + np.array(c2, np.float32) * y
    yy = np.linspace(-1, 1, h)[:, None]; r = np.sqrt(x[..., 0] ** 2 + yy ** 2)
    g = g * np.clip(1.25 - 0.45 * r, 0.5, 1.2)[..., None]
    return Image.fromarray(np.clip(g, 0, 255).astype(np.uint8))
BGS = {}
def bg(theme="base"):
    th = dict(base=((16, 26, 60), (46, 18, 40)), sea=((10, 40, 80), (6, 18, 44)), sky=((24, 40, 90), (60, 30, 70)),
              savanna=((40, 34, 70), (90, 50, 40)), night=((8, 10, 30), (20, 20, 60)), ice=((30, 60, 100), (12, 26, 56)), red=((60, 14, 28), (18, 10, 36)))[theme]
    if theme not in BGS: BGS[theme] = gradient(*th, w=W * S, h=H * S)
    return BGS[theme].copy()

def canvas(theme="base"): im = bg(theme); return im, ImageDraw.Draw(im)
def down(im): return im.resize((W, H), Image.LANCZOS)
def T(d, x, y, s, size, fill=WHITE, sw=0, anchor="mm", bold=True): text_c(d, x * S, y * S, s, size * S, fill, sw=sw * S, anchor=anchor, bold=bold)
def title(d, s, sub=None):
    T(d, 960, 150, s, 66, YEL, sw=3)
    if sub: T(d, 960, 222, sub, 34, GREY, bold=False)
def note(d, s): T(d, 1880, 80, s, 24, GREY, anchor="rm", bold=False)  # 右上（クレジットの下）。下部は字幕用に空ける
def P(pts): return [(x * S, y * S) for x, y in pts]

# ---------- 形 ----------
def heart_pts(cx, cy, s, n=80):
    t = np.linspace(0, 2 * np.pi, n)
    x = 16 * np.sin(t) ** 3; y = -(13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t))
    return [(cx + a * s / 17, cy + b * s / 17) for a, b in zip(x, y)]
def heart(d, cx, cy, s, fill=RED, outline=None, w=0):
    d.polygon(P(heart_pts(cx, cy, s)), fill=fill, outline=outline, width=w * S if w else 0)
    d.ellipse(P([(cx - s * 0.55, cy - s * 0.55), (cx - s * 0.25, cy - s * 0.3)]), fill=tuple(min(255, c + 60) for c in fill) if fill else None)
def arrow(d, x0, y0, x1, y1, col=YEL, w=8, head=26):
    d.line(P([(x0, y0), (x1, y1)]), fill=col, width=w * S); a = math.atan2(y1 - y0, x1 - x0)
    d.polygon(P([(x1 + math.cos(a) * 6, y1 + math.sin(a) * 6), (x1 - head * math.cos(a - 0.45), y1 - head * math.sin(a - 0.45)), (x1 - head * math.cos(a + 0.45), y1 - head * math.sin(a + 0.45))]), fill=col)
def rr(d, box, r, fill=None, outline=None, w=0): d.rounded_rectangle(P([box[:2], box[2:]]), r * S, fill=fill, outline=outline, width=w * S)
def ell(d, box, fill=None, outline=None, w=0): d.ellipse(P([box[:2], box[2:]]), fill=fill, outline=outline, width=w * S)
def pill(d, x, y, s, size=40, fill=YEL, col=NAVY):
    w = d.textlength(s, font=F(size * S)) / S + 70; rr(d, (x - w / 2, y - size * 0.9, x + w / 2, y + size * 0.9), size * 0.9, fill=fill); T(d, x, y, s, size, col)
def badge(d, x, y, s, size=38, fill=RED): pill(d, x, y, s, size, fill, WHITE)

# ---------- 動物（模式的なイラスト） ----------
def human(d, cx, base, h=420, col=(150, 170, 210)):
    k = h / 420; hd = 48 * k
    ell(d, (cx - hd, base - h, cx + hd, base - h + 2 * hd), fill=col)
    rr(d, (cx - 70 * k, base - h + 110 * k, cx + 70 * k, base - 170 * k), 40 * k, fill=col)
    for sx in (-1, 1):
        rr(d, (cx + sx * 70 * k - (24 * k if sx > 0 else 0) + (0 if sx > 0 else -0), base - h + 120 * k, cx + sx * 70 * k + (24 * k if sx > 0 else 0) + (0 if sx > 0 else 0), base - 220 * k), 14 * k, fill=col) if False else None
        x0 = cx + sx * 78 * k; rr(d, (min(x0, x0 + sx * 34 * k), base - h + 118 * k, max(x0, x0 + sx * 34 * k), base - 200 * k), 16 * k, fill=col)
        rr(d, (cx + sx * 8 * k - (52 * k if sx < 0 else 0), base - 190 * k, cx + sx * 8 * k + (52 * k if sx > 0 else 0), base), 20 * k, fill=col)
    return (cx - 14 * k, base - h + 175 * k)  # 心臓の位置（胸のやや左）

def octopus(d, cx, cy, s=1.0, ph=0.0, body=(222, 104, 120), dark=(170, 70, 92)):
    for i in range(8):
        a0 = math.pi * (0.15 + 0.7 * i / 7); pts = []
        for j in range(26):
            u = j / 25; ang = a0 + 0.55 * math.sin(ph + i * 0.9 + u * 3.2) * u
            r = (120 + 300 * u) * s; pts.append((cx + math.cos(ang) * r * (1.0 if i % 2 else 0.95), cy + 60 * s + math.sin(ang) * r * 0.62 + u * 60 * s))
        for j in range(len(pts) - 1):
            wdt = (40 - 32 * j / 25) * s; d.line(P([pts[j], pts[j + 1]]), fill=body, width=max(2, int(wdt * S)))
            d.ellipse(P([(pts[j][0] - wdt / 2, pts[j][1] - wdt / 2), (pts[j][0] + wdt / 2, pts[j][1] + wdt / 2)]), fill=body)
        for j in range(4, 24, 4): x, y = pts[j]; r = (9 - j * 0.25) * s; ell(d, (x - r, y - r + 6 * s, x + r, y + r + 6 * s), fill=(250, 190, 200))
    ell(d, (cx - 175 * s, cy - 260 * s, cx + 175 * s, cy + 110 * s), fill=body)
    ell(d, (cx - 120 * s, cy - 220 * s, cx - 40 * s, cy - 150 * s), fill=(240, 150, 165))
    for sx in (-1, 1):
        ell(d, (cx + sx * 70 * s - 38 * s, cy - 10 * s, cx + sx * 70 * s + 38 * s, cy + 66 * s), fill=WHITE)
        ell(d, (cx + sx * 70 * s - 16 * s, cy + 12 * s, cx + sx * 70 * s + 16 * s, cy + 50 * s), fill=(30, 20, 30))

def giraffe(d, x, base, s=1.0, neck_down=False):
    Y = (240, 196, 100); Sp = (176, 112, 50); k = s
    bx, by = x, base - 330 * k  # 胴の中心
    for lx in (-120, -70, 90, 140):
        rr(d, (bx + lx * k - 16 * k, by + 40 * k, bx + lx * k + 16 * k, base), 10 * k, fill=Y); rr(d, (bx + lx * k - 18 * k, base - 24 * k, bx + lx * k + 18 * k, base), 6 * k, fill=(90, 60, 40))
    ell(d, (bx - 190 * k, by - 90 * k, bx + 200 * k, by + 90 * k), fill=Y)
    d.line(P([(bx - 185 * k, by - 20 * k), (bx - 260 * k, by + 90 * k)]), fill=Y, width=int(12 * k * S))
    if not neck_down:
        nk = [(bx + 110 * k, by - 60 * k), (bx + 180 * k, by - 40 * k), (bx + 330 * k, by - 520 * k), (bx + 270 * k, by - 540 * k)]
        hx, hy = bx + 330 * k, by - 560 * k; ang = -0.2
    else:
        nk = [(bx + 120 * k, by - 70 * k), (bx + 190 * k, by - 30 * k), (bx + 470 * k, by + 230 * k), (bx + 420 * k, by + 270 * k)]
        hx, hy = bx + 470 * k, by + 290 * k; ang = 1.2
    d.polygon(P(nk), fill=Y)
    rng = np.random.default_rng(3)
    for _ in range(14):
        u, v = rng.random(), rng.random(); px = bx - 150 * k + u * 310 * k; py = by - 60 * k + v * 110 * k; r = 22 * k
        d.polygon(P([(px - r, py), (px - r * 0.3, py - r * 0.9), (px + r * 0.8, py - r * 0.5), (px + r, py + r * 0.4), (px + 0.1 * r, py + r * 0.9)]), fill=Sp)
    for u in (0.15, 0.35, 0.55, 0.75):
        px = nk[0][0] + (nk[3][0] - nk[0][0]) * u + 30 * k; py = nk[0][1] + (nk[3][1] - nk[0][1]) * u
        ell(d, (px - 16 * k, py - 14 * k, px + 16 * k, py + 14 * k), fill=Sp)
    ca, sa = math.cos(ang), math.sin(ang)
    def rot(px, py): return (hx + px * ca - py * sa, hy + px * sa + py * ca)
    d.polygon(P([rot(-40, -40), rot(60, -30), rot(110, 10), rot(100, 40), rot(-30, 40)]), fill=Y)
    for ox in (-20, 10): a, b = rot(ox, -40), rot(ox - 4, -80); d.line(P([a, b]), fill=Sp, width=int(10 * k * S)); ell(d, (b[0] - 10 * k, b[1] - 10 * k, b[0] + 10 * k, b[1] + 10 * k), fill=Sp)
    e = rot(20, -8); ell(d, (e[0] - 9 * k, e[1] - 9 * k, e[0] + 9 * k, e[1] + 9 * k), fill=(40, 30, 20))
    return (bx + 140 * k, by - 40 * k), (hx, hy)  # 心臓・頭

def whale(d, cx, cy, s=1.0, ph=0.0):
    k = s; c = (80, 120, 170); belly = (150, 185, 215)
    def prof(u): return min(1, (u / 0.55) ** 0.7) * (1 if u < 0.88 else math.sqrt(max(0.0, 1 - ((u - 0.88) / 0.12) ** 2)) * 0.9 + 0.1)
    pts, low = [], []
    for i in range(61):
        u = i / 60; x = cx - 520 * k + u * 1000 * k; wob = 10 * k * math.sin(ph + u * 3)
        pts.append((x, cy - (95 * prof(u) + 8) * k + wob)); low.append((x, cy + (80 * prof(u) + 8) * k + wob))
    d.polygon(P(pts + low[::-1]), fill=c)
    d.polygon(P([(x, y - 4 * k) for x, y in low[12:56]] + [(low[55][0], low[55][1] - 45 * k), (low[12][0], low[12][1] - 25 * k)]), fill=belly)
    tx, ty = pts[0][0], (pts[0][1] + low[0][1]) / 2; f = 10 * k * math.sin(ph * 1.0)
    d.polygon(P([(tx + 20 * k, ty), (tx - 120 * k, ty - 90 * k + f), (tx - 70 * k, ty + f), (tx - 120 * k, ty + 90 * k + f)]), fill=c)
    d.polygon(P([(cx - 160 * k, pts[22][1] + 6), (cx - 210 * k, pts[22][1] - 36 * k), (cx - 110 * k, pts[25][1] + 6)]), fill=c)
    ell(d, (cx + 380 * k, cy - 6 * k, cx + 398 * k, cy + 12 * k), fill=(20, 30, 40))
    d.line(P([(cx + 300 * k, cy + 40 * k), (cx + 478 * k, cy + 20 * k)]), fill=(50, 80, 120), width=int(5 * k * S))
    return (cx + 200 * k, cy + 30 * k)

def hummingbird(d, cx, cy, s=1.0, ph=0.0):
    k = s; G = (60, 170, 120); Gd = (40, 120, 90)
    sp = 0.5 + 0.5 * math.sin(ph)
    d.polygon(P([(cx - 20 * k, cy - 20 * k), (cx - 170 * k, cy - 170 * k - 50 * k * sp), (cx - 60 * k, cy - 230 * k - 30 * k * sp), (cx + 50 * k, cy - 60 * k)]), fill=(170, 225, 205))
    d.polygon(P([(cx - 130 * k, cy + 40 * k), (cx - 230 * k, cy + 120 * k), (cx - 200 * k, cy + 40 * k), (cx - 240 * k, cy + 20 * k)]), fill=Gd)
    ell(d, (cx - 150 * k, cy - 40 * k, cx + 90 * k, cy + 70 * k), fill=G)
    ell(d, (cx + 40 * k, cy - 80 * k, cx + 150 * k, cy + 20 * k), fill=G)
    d.polygon(P([(cx + 60 * k, cy - 10 * k), (cx + 130 * k, cy - 10 * k), (cx + 120 * k, cy + 40 * k), (cx + 50 * k, cy + 40 * k)]), fill=(220, 50, 70))
    d.line(P([(cx + 145 * k, cy - 34 * k), (cx + 300 * k, cy - 20 * k)]), fill=(40, 40, 40), width=int(8 * k * S))
    ell(d, (cx + 100 * k, cy - 54 * k, cx + 118 * k, cy - 36 * k), fill=(20, 20, 20))
    return (cx + 30 * k, cy + 10 * k)

def fish(d, cx, cy, s=1.0, ph=0.0, col=(245, 150, 70)):
    k = s; f = 18 * k * math.sin(ph)
    d.polygon(P([(cx - 220 * k, cy), (cx - 340 * k, cy - 110 * k + f), (cx - 320 * k, cy + f), (cx - 340 * k, cy + 110 * k + f)]), fill=col)
    ell(d, (cx - 260 * k, cy - 120 * k, cx + 260 * k, cy + 120 * k), fill=col)
    d.polygon(P([(cx - 60 * k, cy - 110 * k), (cx + 40 * k, cy - 190 * k), (cx + 90 * k, cy - 100 * k)]), fill=col)
    d.arc(P([(cx + 40 * k, cy - 80 * k), (cx + 160 * k, cy + 80 * k)]), 110, 250, fill=(200, 100, 50), width=int(8 * k * S))
    ell(d, (cx + 150 * k, cy - 50 * k, cx + 200 * k, cy), fill=WHITE); ell(d, (cx + 165 * k, cy - 38 * k, cx + 190 * k, cy - 12 * k), fill=(20, 20, 30))
    return (cx + 60 * k, cy + 60 * k), (cx + 100 * k, cy)  # 心臓・エラ

def frog(d, cx, base, s=1.0, col=(110, 190, 90), dark=(70, 140, 60), throat=0.0, frozen=False):
    k = s
    if frozen: col = tuple(int(c * 0.5 + i * 0.5) for c, i in zip(col, ICE)); dark = tuple(int(c * 0.5 + i * 0.5) for c, i in zip(dark, ICE))
    ell(d, (cx - 280 * k, base - 120 * k, cx - 60 * k, base), fill=dark); ell(d, (cx + 60 * k, base - 120 * k, cx + 280 * k, base), fill=dark)
    ell(d, (cx - 220 * k, base - 330 * k, cx + 220 * k, base - 40 * k), fill=col)
    ell(d, (cx - 120 * k, base - 180 * k - throat * 10 * k, cx + 120 * k, base - 50 * k + throat * 10 * k), fill=tuple(min(255, c + 70) for c in col))
    for sx in (-1, 1):
        ell(d, (cx + sx * 120 * k - 60 * k, base - 400 * k, cx + sx * 120 * k + 60 * k, base - 280 * k), fill=col)
        ell(d, (cx + sx * 120 * k - 34 * k, base - 374 * k, cx + sx * 120 * k + 34 * k, base - 306 * k), fill=WHITE)
        ell(d, (cx + sx * 120 * k - 16 * k, base - 356 * k, cx + sx * 120 * k + 16 * k, base - 322 * k), fill=(20, 20, 20) if not frozen else (90, 110, 130))
        rr(d, (cx + sx * 150 * k - 30 * k, base - 120 * k, cx + sx * 150 * k + 30 * k, base), 14 * k, fill=dark)
    d.arc(P([(cx - 90 * k, base - 290 * k), (cx + 90 * k, base - 210 * k)]), 20, 160, fill=(40, 70, 40), width=int(6 * k * S))
    return (cx, base - 150 * k)

def wood_frog(d, cx, base, s=1.0, frozen=False, throat=0.0):
    c = frog(d, cx, base, s, col=(186, 140, 96), dark=(140, 100, 66), frozen=frozen, throat=throat)
    for sx in (-1, 1):  # 目のまわりの黒いマスク模様
        d.polygon(P([(cx + sx * 80 * s, base - 330 * s), (cx + sx * 220 * s, base - 300 * s), (cx + sx * 200 * s, base - 260 * s), (cx + sx * 90 * s, base - 290 * s)]), fill=(70, 50, 40) if not frozen else (110, 130, 150))
    return c

def ice_crystals(d, rng, n, area, col=ICE, size=(10, 28)):
    x0, y0, x1, y1 = area
    for _ in range(n):
        x, y = rng.uniform(x0, x1), rng.uniform(y0, y1); r = rng.uniform(*size)
        for a in range(3):
            ang = a * math.pi / 3; d.line(P([(x - math.cos(ang) * r, y - math.sin(ang) * r), (x + math.cos(ang) * r, y + math.sin(ang) * r)]), fill=col, width=3 * S)

# ---------- 心臓の部屋の模式図 ----------
def chambers(d, cx, cy, n, s=1.0, labels=True):
    """n=2: 心房1・心室1（魚） n=3: 心房2・心室1（カエル） n=4: 心房2・心室2（鳥・哺乳類）"""
    k = s; Ra = (225, 80, 90); Bl = (80, 120, 230); Mx = (160, 100, 180)
    def room(box, col, lab):
        rr(d, box, 30 * k, fill=col, outline=WHITE, w=4)
        if labels: T(d, (box[0] + box[2]) / 2, (box[1] + box[3]) / 2, lab, int(34 * k), WHITE)
    if n == 2:
        room((cx - 120 * k, cy - 170 * k, cx + 120 * k, cy - 20 * k), Bl, "心房"); room((cx - 140 * k, cy, cx + 140 * k, cy + 190 * k), Bl, "心室")
    elif n == 3:
        room((cx - 200 * k, cy - 170 * k, cx - 10 * k, cy - 20 * k), Bl, "心房"); room((cx + 10 * k, cy - 170 * k, cx + 200 * k, cy - 20 * k), Ra, "心房")
        room((cx - 180 * k, cy, cx + 180 * k, cy + 190 * k), Mx, "心室")
    else:
        room((cx - 200 * k, cy - 170 * k, cx - 10 * k, cy - 20 * k), Bl, "心房"); room((cx + 10 * k, cy - 170 * k, cx + 200 * k, cy - 20 * k), Ra, "心房")
        room((cx - 200 * k, cy, cx - 10 * k, cy + 190 * k), Bl, "心室"); room((cx + 10 * k, cy, cx + 200 * k, cy + 190 * k), Ra, "心室")
    if labels: T(d, cx, cy + 250 * k, f"{n}部屋", int(54 * k), YEL)

# ---------- 図解 ----------
def diagrams():
    os.makedirs(f"{WORK}/diag", exist_ok=True); out = {}
    # タイトル（右側はマスコット用に空ける）
    im, d = canvas("red")
    pill(d, 520, 190, SERIES, 40)
    T(d, 520, 330, "動物の心臓", 120, WHITE, sw=8); T(d, 520, 480, "おかしすぎる", 120, YEL, sw=8); T(d, 520, 630, "7つの秘密", 120, WHITE, sw=8)
    heart(d, 1130, 420, 150, RED, outline=WHITE, w=6); T(d, 1130, 430, "×3？", 70, WHITE, sw=4)
    octopus(d, 170, 900, 0.3); giraffe(d, 420, 1040, 0.26); whale(d, 760, 930, 0.2); hummingbird(d, 1010, 920, 0.42); fish(d, 1220, 930, 0.28)
    out["T"] = down(im)
    # 人間の心臓は1つ
    im, d = canvas("base"); title(d, "人間の心臓は1つ"); hx, hy = human(d, 420, 930, 600)
    heart(d, hx + 20, hy + 10, 50, RED, outline=WHITE, w=3)
    for i, (q, col) in enumerate([("心臓が3つ？", PURPLE), ("血圧が2倍超？", ORANGE), ("凍って止まる？", CYAN)]):
        y = 380 + i * 190; rr(d, (800, y - 70, 1560, y + 70), 30, fill=(30, 36, 70), outline=col, w=5); T(d, 1180, y, q, 64, col)
    out["human"] = down(im)
    # タコの心臓3つ
    im, d = canvas("sea"); title(d, "タコの心臓は3つ")
    octopus(d, 700, 520, 1.05)
    for (x, y, lab, col) in [(570, 400, "エラ用", BLUE), (830, 400, "エラ用", BLUE), (700, 300, "全身用", RED)]:
        heart(d, x, y, 46, col, outline=WHITE, w=3)
    rr(d, (1180, 330, 1640, 470), 26, fill=(20, 50, 100), outline=BLUE, w=4); T(d, 1410, 375, "エラへ送る", 44, WHITE); T(d, 1410, 430, "2つ", 50, CYAN)
    rr(d, (1180, 520, 1640, 660), 26, fill=(80, 24, 40), outline=RED, w=4); T(d, 1410, 565, "全身へ送る", 44, WHITE); T(d, 1410, 620, "1つ", 50, (255, 140, 150))
    note(d, "※イラストは模式図　出典：Horniman Museum／Smithsonian"); out["octo3"] = down(im)
    # 泳ぐと全身用が止まる
    im, d = canvas("sea"); title(d, "泳ぐと全身用の心臓が止まる", "ジェット推進で泳ぐとき")
    sm = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0)); ds = ImageDraw.Draw(sm); octopus(ds, 480, 560, 0.7)
    im.paste(sm.rotate(35, center=(480 * S, 560 * S), resample=Image.BICUBIC), (0, 0), sm.rotate(35, center=(480 * S, 560 * S), resample=Image.BICUBIC)); d = ImageDraw.Draw(im)
    for i in range(5): ell(d, (200 - i * 40 + i * 5, 800 + i * 30, 230 - i * 40 + i * 9, 830 + i * 34), outline=CYAN, w=3)
    hx0, hy0 = 820, 520; rr(d, (hx0 - 130, hy0 - 110, hx0 + 130, hy0 + 130), 30, fill=(40, 30, 50), outline=RED, w=4)
    heart(d, hx0, hy0 - 20, 50, (120, 120, 130), outline=WHITE, w=3); d.line(P([(hx0 - 40, hy0 - 60), (hx0 + 40, hy0 + 20)]), fill=RED, width=10 * S); d.line(P([(hx0 + 40, hy0 - 60), (hx0 - 40, hy0 + 20)]), fill=RED, width=10 * S)
    T(d, hx0, hy0 + 85, "全身用 停止", 36, (255, 150, 150))
    sm = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0)); ds = ImageDraw.Draw(sm); octopus(ds, 1300, 640, 0.55)
    im.paste(sm, (0, 0), sm); d = ImageDraw.Draw(im)
    rr(d, (1000, 860, 1600, 900), 10, fill=(70, 60, 50)); T(d, 1300, 370, "這う方が得意", 60, YEL)
    note(d, "※イラストは模式図　出典：Horniman Museum"); out["octoswim"] = down(im)
    # 青い血
    im, d = canvas("sea"); title(d, "タコの血は青い")
    for i, (lab, col, sub) in enumerate([("タコ", (60, 110, 230), "銅をふくむ ヘモシアニン"), ("人間", (210, 40, 50), "")]):
        x = 560 + i * 760
        d.polygon(P([(x, 300), (x - 120, 520), (x - 140, 600)] + [(x + 140 * math.cos(a), 600 + 140 * math.sin(a)) for a in np.linspace(math.pi, 0, 30)][::-1][::-1] + [(x + 140, 600), (x + 120, 520)]), fill=col)
        ell(d, (x - 140, 460, x + 140, 740), fill=col); ell(d, (x - 80, 520, x - 30, 600), fill=tuple(min(255, c + 80) for c in col))
        T(d, x, 820, lab, 60, WHITE)
        if sub: T(d, x, 900, sub, 40, CYAN)
    note(d, "※イメージ図　出典：Smithsonian Magazine"); out["blueblood"] = down(im)
    # キリン：頭は心臓より2m以上上
    im, d = canvas("savanna"); title(d, "頭は心臓より2m以上も上")
    hc, hh = giraffe(d, 560, 1010, 0.8)
    heart(d, hc[0], hc[1], 40, RED, outline=WHITE, w=3)
    d.line(P([(hc[0] + 300, hh[1]), (hc[0] + 300, hc[1])]), fill=YEL, width=6 * S)
    for yy in (hh[1], hc[1]): d.line(P([(hc[0] + 270, yy), (hc[0] + 330, yy)]), fill=YEL, width=6 * S)
    T(d, hc[0] + 330, (hh[1] + hc[1]) / 2, "2m以上", 70, YEL, anchor="lm", sw=4)
    hx2, hy2 = human(d, 1500, 1000, 330); heart(d, hx2 + 8, hy2 + 6, 24, RED, outline=WHITE, w=2); T(d, 1500, 620, "人間", 44, WHITE)
    note(d, "※イラストは模式図　出典：FAO AGRIS（キリンの血圧の論文）"); out["gheight"] = down(im)
    # キリン：血圧
    im, d = canvas("savanna"); title(d, "キリンの血圧", "心臓の高さで測った平均血圧")
    T(d, 960, 420, "200〜250", 190, YEL, sw=8); T(d, 1390, 470, "mmHg", 60, WHITE, anchor="lm")
    rr(d, (360, 640, 1560, 760), 40, fill=(80, 30, 30), outline=ORANGE, w=5); T(d, 960, 700, "多くの哺乳類の 2倍超", 66, WHITE)
    note(d, "出典：FAO AGRIS（キリンの血圧の論文）"); out["gpress"] = down(im)
    # キリン：水を飲む
    im, d = canvas("savanna"); title(d, "頭を下げて水を飲むと？")
    hc, hh = giraffe(d, 520, 1000, 0.9, neck_down=True)
    ell(d, (hh[0] - 160, 960, hh[0] + 160, 1010), fill=(70, 130, 200))
    heart(d, hc[0], hc[1], 36, RED, outline=WHITE, w=3)
    arrow(d, 1260, 300, 1260, 520, YEL, 10, 40); T(d, 1300, 410, "頭の位置が", 50, WHITE, anchor="lm"); T(d, 1300, 470, "一気に下へ", 50, WHITE, anchor="lm")
    rr(d, (1160, 600, 1640, 720), 30, fill=(60, 40, 30), outline=YEL, w=4); T(d, 1400, 660, "圧力が大きく変わる", 42, YEL)
    note(d, "※イラストは模式図"); out["gdrink"] = down(im)
    # クジラの心臓 約180kg
    im, d = canvas("sea"); title(d, "シロナガスクジラの心臓")
    whale(d, 960, 420, 0.9); heart(d, 1185, 450, 60, RED, outline=WHITE, w=4)
    T(d, 760, 760, "約180kg", 170, YEL, sw=8); T(d, 1300, 790, "地球最大級", 70, WHITE, anchor="lm")
    note(d, "※イラストは模式図　出典：ScienceAlert（保存標本の報道）"); out["wheart"] = down(im)
    # クジラの心拍
    im, d = canvas("sea"); title(d, "1分間の心拍数", "2019年に記録された1頭のデータ")
    rows = [("潜水中", 8, "4〜8回（最低2回）", CYAN, 4), ("水面", 37, "25〜37回", YEL, 25)]
    for i, (lab, v, txt, col, lo) in enumerate(rows):
        y = 390 + i * 210; T(d, 430, y + 45, lab, 54, WHITE, anchor="rm")
        x0 = 480; sc = 24; rr(d, (x0, y, x0 + v * sc, y + 90), 16, fill=col)
        if lo: rr(d, (x0, y, x0 + lo * sc, y + 90), 16, fill=tuple(int(c * 0.6) for c in col))
        T(d, x0 + v * sc + 30, y + 45, txt, 52, col, anchor="lm")
    rr(d, (480, 790, 1440, 860), 20, fill=(20, 40, 70)); T(d, 960, 825, "※1頭の記録。すべてのクジラが同じとは限らない", 34, GREY)
    note(d, "出典：Stanford大学（2019年 PNAS論文の発表）"); out["wrate"] = down(im)
    # ハチドリ心拍
    im, d = canvas("sky"); title(d, "アカノドハチドリの心拍", "1分間あたり")
    hummingbird(d, 400, 560, 1.0)
    for i, (lab, v, txt, col) in enumerate([("休んでいるとき", 225, "225回", CYAN), ("飛んでいるとき", 1200, "1200回超", YEL)]):
        y = 380 + i * 220; T(d, 830, y - 10, lab, 44, WHITE, anchor="lm"); rr(d, (830, y + 30, 830 + v * 0.62, y + 120), 16, fill=col); T(d, 830 + v * 0.62 - 20 if v > 600 else 830 + v * 0.62 + 24, y + 75, txt, 56, NAVY if v > 600 else col, anchor="rm" if v > 600 else "lm")
    note(d, "※イラストは模式図　出典：Smithsonian's National Zoo"); out["hrate"] = down(im)
    # トルポー
    im, d = canvas("night"); title(d, "夜は「トルポー」", "深い休眠状態")
    ell(d, (1380, 260, 1540, 420), fill=(250, 240, 200)); ell(d, (1340, 240, 1490, 390), fill=(10, 12, 34))
    rng = np.random.default_rng(4)
    for _ in range(60): x, y = rng.uniform(100, 1800), rng.uniform(260, 700); ell(d, (x, y, x + 4, y + 4), fill=(220, 220, 255))
    d.line(P([(200, 720), (900, 720)]), fill=(110, 80, 60), width=14 * S); hummingbird(d, 560, 640, 0.8)
    rr(d, (1000, 560, 1600, 760), 30, fill=(30, 30, 70), outline=CYAN, w=4); T(d, 1300, 625, "代謝を", 52, WHITE); T(d, 1300, 700, "最小限まで落とす", 52, CYAN)
    note(d, "※イラストは模式図　出典：Smithsonian's National Zoo"); out["torpor"] = down(im)
    # 人間：4部屋
    im, d = canvas("base"); title(d, "人間（哺乳類）の心臓は4部屋")
    human(d, 420, 900, 540); chambers(d, 1100, 450, 4, 1.15)
    T(d, 1100, 845, "青：酸素の少ない血液　赤：酸素の多い血液", 32, GREY, bold=False)
    note(d, "※模式図　出典：OpenStax Biology 2e（解説ページ）ほか"); out["ch4human"] = down(im)
    # 魚：2部屋
    im, d = canvas("sea"); title(d, "魚の心臓は2部屋")
    fish(d, 520, 540, 1.0); chambers(d, 1250, 500, 2, 1.2)
    T(d, 1450, 360, "受け取る", 36, CYAN, anchor="lm"); T(d, 1450, 640, "送り出す", 36, CYAN, anchor="lm")
    note(d, "※模式図　出典：OpenStax Biology 2e（解説ページ）ほか"); out["ch2"] = down(im)
    # 魚の血の流れ
    im, d = canvas("sea"); title(d, "血液は一方向にぐるっと回る")
    nodes = [(560, 640, "心臓", RED), (960, 330, "エラ", CYAN), (1360, 640, "全身", ORANGE)]
    for x, y, lab, col in nodes: ell(d, (x - 120, y - 120, x + 120, y + 120), fill=(20, 40, 80), outline=col, w=6); T(d, x, y, lab, 58, col)
    arrow(d, 650, 540, 840, 400, YEL, 10, 36); arrow(d, 1080, 400, 1270, 540, YEL, 10, 36); arrow(d, 1240, 700, 680, 700, YEL, 10, 36)
    T(d, 960, 800, "酸素を受け取った血液が、そのまま全身へ", 40, WHITE)
    note(d, "※模式図　出典：OpenStax Biology 2e（解説ページ）ほか"); out["fishflow"] = down(im)
    # 2部屋 vs 4部屋
    im, d = canvas("base"); title(d, "部屋の数がこんなに違う")
    chambers(d, 560, 480, 2, 1.0); T(d, 560, 820, "魚", 52, WHITE)
    chambers(d, 1300, 480, 4, 1.0); T(d, 1300, 820, "哺乳類・鳥類", 52, WHITE)
    note(d, "※模式図　出典：OpenStax Biology 2e（解説ページ）ほか"); out["ch24"] = down(im)
    # カエル：3部屋
    im, d = canvas("base"); title(d, "カエルの心臓は3部屋", "心房2つ＋心室1つ")
    frog(d, 480, 900, 1.0); chambers(d, 1220, 500, 3, 1.15)
    note(d, "※模式図　出典：OpenStax Biology 2e（解説ページ）ほか"); out["ch3"] = down(im)
    # 進化の流れ
    im, d = canvas("base"); title(d, "2部屋 → 3部屋 → 4部屋")
    for i, (n, lab) in enumerate([(2, "魚"), (3, "カエル"), (4, "鳥・哺乳類")]):
        x = 400 + i * 560; chambers(d, x, 420, n, 0.8); T(d, x, 710, lab, 50, WHITE)
        if i < 2: arrow(d, x + 210, 420, x + 340, 420, YEL, 10, 34)
    rr(d, (300, 770, 1620, 850), 24, fill=(30, 36, 70)); T(d, 960, 810, "酸素の多い血液と少ない血液を分ける方向へ", 40, YEL)
    note(d, "※模式図　出典：OpenStax Biology 2e（解説ページ）ほか"); out["evo"] = down(im)
    # ウッドフロッグ：凍る
    im, d = canvas("ice"); title(d, "凍って冬を越すカエル", "ウッドフロッグ")
    wood_frog(d, 620, 920, 1.05, frozen=True); ice_crystals(d, np.random.default_rng(1), 40, (240, 380, 1000, 900))
    for i, lab in enumerate(["呼吸 停止", "心拍 停止", "体の中に氷"]):
        y = 400 + i * 150; rr(d, (1150, y - 55, 1620, y + 55), 28, fill=(20, 40, 80), outline=ICE, w=4); T(d, 1385, y, lab, 54, ICE)
    note(d, "※イラストは模式図　出典：NPS／Smithsonian"); out["frozen"] = down(im)
    # 不凍液
    im, d = canvas("ice"); title(d, "細胞を守る「不凍液」")
    rr(d, (220, 360, 720, 560), 40, fill=(90, 50, 50), outline=WHITE, w=4); T(d, 470, 420, "肝臓が作る糖", 44, WHITE); T(d, 470, 500, "グルコース", 64, YEL)
    T(d, 860, 460, "＋", 110, WHITE)
    rr(d, (1000, 360, 1500, 560), 40, fill=(50, 70, 100), outline=WHITE, w=4); T(d, 1250, 460, "尿素", 72, CYAN)
    arrow(d, 860, 600, 860, 700, YEL, 10, 34)
    rr(d, (540, 730, 1180, 850), 40, fill=(20, 40, 80), outline=YEL, w=5); T(d, 860, 790, "細胞を守る", 62, YEL)
    note(d, "出典：NPS（Gates of the Arctic）／Smithsonian／Miami大学"); out["antifreeze"] = down(im)
    # マイナス16度
    im, d = canvas("ice"); title(d, "アラスカのウッドフロッグ")
    T(d, 960, 470, "マイナス16℃", 190, ICE, sw=8); T(d, 960, 660, "でも生き延びた", 72, WHITE)
    ice_crystals(d, np.random.default_rng(7), 14, (120, 280, 420, 900), size=(8, 20)); ice_crystals(d, np.random.default_rng(8), 14, (1500, 280, 1800, 760), size=(8, 20))
    note(d, "出典：Miami大学（Journal of Experimental Biology の研究）"); out["m16"] = down(im)
    # 春に解ける
    im, d = canvas("savanna"); title(d, "春に解けると、心臓が再び動き出す")
    wood_frog(d, 520, 920, 0.9, frozen=True); arrow(d, 860, 620, 1060, 620, YEL, 12, 40); wood_frog(d, 1380, 920, 0.9)
    heart(d, 1380, 740, 50, RED, outline=WHITE, w=3)
    for r in (80, 110): d.arc(P([(1380 - r, 730 - r), (1380 + r, 730 + r)]), -40, 40, fill=YEL, width=5 * S); d.arc(P([(1380 - r, 730 - r), (1380 + r, 730 + r)]), 140, 220, fill=YEL, width=5 * S)
    T(d, 520, 360, "冬", 70, ICE); T(d, 1380, 360, "春", 70, (255, 190, 200))
    note(d, "※イラストは模式図　出典：NPS（Gates of the Arctic）"); out["thaw"] = down(im)
    # まとめ（右側は大きいマスコット用に空ける）
    im, d = canvas("red"); title(d, "動物の心臓 7つの秘密")
    items = ["心臓が3つのタコ", "血圧がとても高いキリン", "約180kgの心臓のクジラ", "1分1200回超のハチドリ", "2部屋の魚", "3部屋のカエル", "凍って止まるカエル"]
    for i, s in enumerate(items):
        col, row = i % 2, i // 2; x = 120 + col * 640; y = 280 + row * 150
        rr(d, (x, y, x + 600, y + 115), 26, fill=(36, 20, 44), outline=YEL, w=3); T(d, x + 50, y + 58, str(i + 1), 54, YEL); T(d, x + 100, y + 58, s, 40, WHITE, anchor="lm")
    out["summary"] = down(im)
    # 次回予告
    im, d = canvas("night"); pill(d, 700, 230, "次回予告", 44)
    T(d, 700, 380, "もしもシリーズ", 64, GREY); T(d, 700, 520, "地球の自転が", 104, WHITE, sw=6); T(d, 700, 660, "止まったら？", 104, YEL, sw=6)
    rr(d, (330, 780, 1070, 880), 50, fill=RED); T(d, 700, 830, "チャンネル登録で続きを", 46, WHITE)
    out["next"] = down(im)
    for k, v in out.items(): v.save(f"{WORK}/diag/{k}.png")
    return list(out)

# ---------- 動くイラスト（20秒ループ） ----------
def render_loop(name, theme, draw, N=480):
    os.makedirs(f"{WORK}/loops", exist_ok=True); base = bg(theme)
    p = subprocess.Popen(f"ffmpeg -y -loglevel error -f rawvideo -pix_fmt rgb24 -s {W}x{H} -r 24 -i - -c:v libx264 -preset veryfast -crf 18 -pix_fmt yuv420p {WORK}/loops/{name}.mp4".split(), stdin=subprocess.PIPE)
    for f in range(N):
        t = f / 24; im = base.copy(); d = ImageDraw.Draw(im); draw(d, t, im); p.stdin.write(np.asarray(im.resize((W, H), Image.BILINEAR)).tobytes())
    p.stdin.close(); p.wait()

def pulse(t, bpm, sharp=6.0):
    ph = (t * bpm / 60) % 1; return math.exp(-sharp * ph) if ph < 0.5 else 0.0

def ecg(d, t, y, col=(255, 120, 130), speed=240, period=1.0):
    pts = []
    for x in range(0, W + 20, 12):
        u = ((x + t * speed) / speed / period) % 1; v = 0
        if 0.40 < u < 0.44: v = -60 * math.sin((u - 0.40) / 0.04 * math.pi)
        elif 0.44 < u < 0.47: v = 25
        pts.append((x, y + v))
    d.line(P(pts), fill=col, width=4 * S)

def loops():
    def heartbg(d, t, im):
        p = pulse(t, 60); heart(d, 760, 470, 260 * (1 + 0.08 * p), (110, 30, 50)); ecg(d, t, 930, (200, 70, 90))
    def octo(d, t, im):
        cy = 560 + 12 * math.sin(t * 0.8); octopus(d, 760, cy, 1.0, ph=t * 1.6)
        pg = pulse(t, 50); ps = pulse(t + 0.3, 50)
        for x, y, col, p in [(630, cy - 120, BLUE, pg), (890, cy - 120, BLUE, pg), (760, cy - 220, RED, ps)]: heart(d, x, y, 40 * (1 + 0.25 * p), col, outline=WHITE, w=3)
        for i in range(10):
            u = (t * 0.15 + i * 0.1) % 1; ell(d, (200 + 1500 * ((i * 0.37) % 1), 1080 - u * 1100, 214 + 1500 * ((i * 0.37) % 1), 1094 - u * 1100), outline=CYAN, w=2)
    def gira(d, t, im):
        hc, hh = giraffe(d, 760, 1010, 1.0); p = pulse(t, 60); heart(d, hc[0], hc[1], 40 * (1 + 0.3 * p), RED, outline=WHITE, w=3)
        for i in range(6):
            u = (t * 0.5 + i / 6) % 1; x = hc[0] + (hh[0] - hc[0]) * u; y = hc[1] + (hh[1] - hc[1]) * u; ell(d, (x - 12, y - 12, x + 12, y + 12), fill=(255, 90, 100))
    def wha(d, t, im):
        hc = whale(d, 900 + 40 * math.sin(t * 0.3), 520, 1.1, ph=t * 0.9); p = pulse(t, 6, 3); heart(d, hc[0], hc[1], 50 * (1 + 0.3 * p), RED, outline=WHITE, w=3)
        for i in range(12):
            u = (t * 0.08 + i / 12) % 1; x = 150 + (i * 173) % 1650; ell(d, (x, 1000 - u * 900, x + 10 + i % 3 * 4, 1010 + i % 3 * 4 - u * 900), outline=CYAN, w=2)
    def hum(d, t, im):
        cy = 520 + 10 * math.sin(t * 3); hc = hummingbird(d, 800, cy, 1.3, ph=t * 20)
        p = pulse(t, 240, 9); heart(d, hc[0], hc[1], 28 * (1 + 0.35 * p), RED, outline=WHITE, w=2)
        for i in range(5): x = 1350 + i * 70; ell(d, (x, 760 - 30 * (i % 2), x + 60, 820 - 30 * (i % 2)), fill=(230, 90, 160))
        d.line(P([(1380, 1080), (1420, 800)]), fill=(70, 140, 70), width=10 * S)
    def fis(d, t, im):
        cx = 820 + 30 * math.sin(t * 0.5); hc, gl = fish(d, cx, 560, 1.3, ph=t * 3)
        p = pulse(t, 40); heart(d, hc[0], hc[1], 32 * (1 + 0.3 * p), RED, outline=WHITE, w=2)
        for i in range(8):
            u = (t * 0.35 + i / 8) % 1; ang = u * 2 * math.pi; x = cx + 40 + 300 * math.cos(ang); y = 560 + 200 * math.sin(ang); ell(d, (x - 10, y - 10, x + 10, y + 10), fill=YEL)
    def fro(d, t, im):
        p = pulse(t, 45); hc = frog(d, 900, 930, 1.3, throat=math.sin(t * 2.4) * 0.5 + 0.5)
        heart(d, hc[0], hc[1] + 10, 36 * (1 + 0.3 * p), RED, outline=WHITE, w=3)
        for i in range(30): x = (i * 131) % 1900; y = 1000 + (i % 4) * 20; d.line(P([(x, 1080), (x + 10, y - 60)]), fill=(60, 130, 70), width=6 * S)
    def wfr(d, t, im):
        u = (t % 20) / 20; frozen = u < 0.55; hc = wood_frog(d, 900, 930, 1.25, frozen=frozen)
        rng = np.random.default_rng(int(t * 2) if frozen else 99)
        if frozen:
            ice_crystals(d, np.random.default_rng(3), 30, (500, 420, 1300, 930)); heart(d, hc[0], hc[1], 36, (140, 150, 170), outline=WHITE, w=3)
            for i in range(40): x = (i * 97 + t * 30) % 1920; y = (i * 53 + t * 80) % 1080; ell(d, (x, y, x + 6, y + 6), fill=WHITE)
        else:
            p = pulse(t, 40); heart(d, hc[0], hc[1], 36 * (1 + 0.3 * p), RED, outline=WHITE, w=3)
    jobs = dict(heartbg=("red", heartbg), octo=("sea", octo), giraffe=("savanna", gira), whale=("sea", wha), hum=("sky", hum), fish=("sea", fis), frog=("base", fro), woodfrog=("ice", wfr))
    sel = [a for a in sys.argv[2:]] or list(jobs)
    for k in sel: render_loop(k, *jobs[k])

def thumbnail():
    """1280x720。左に大きな文字、中央にタコ、右側になべちゃんこ（驚き）。"""
    s = 1280 / 1920; im, d = canvas("red")
    octopus(d, 1110, 620, 0.85)
    for x, y, col in [(995, 510, BLUE), (1225, 510, BLUE), (1110, 400, RED)]: heart(d, x, y, 66, col, outline=WHITE, w=5)
    T(d, 480, 360, "心臓が", 180, WHITE, sw=12); T(d, 480, 640, "3つ!?", 270, YEL, sw=16)
    im = im.resize((1280, 720), Image.LANCZOS)
    if mascot.available(): mascot.paste(im, "surprise", 620, right=0, bottom=720, trim=True)
    im.save(f"{WORK}/thumb.png"); return f"{WORK}/thumb.png"

if __name__ == "__main__":
    a = sys.argv[1] if len(sys.argv) > 1 else "diag"
    if a == "diag": print(diagrams())
    elif a == "loops": loops()
    elif a == "thumb": print(thumbnail())
