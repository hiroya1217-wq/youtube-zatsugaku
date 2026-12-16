import math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W, H = 1920, 1080
import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
T = os.environ.get("NASA_TEXTURES", os.path.join(ROOT, "assets", "nasa", "Images and Textures")) + "/"
def tex(p): return np.asarray(Image.open(T + p).convert("RGB"), np.float32)
FB = "/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc"
FM = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
def F(s, b=True): return ImageFont.truetype(FB if b else FM, s, index=0)

def starfield(seed=5):
    rng = np.random.default_rng(seed)
    st = Image.open(T + "Hipparcos Star Map/Hipparcos Star Map.jpg").convert("RGB").crop((300, 280, 2460, 1495)).resize((W, H))
    bg = np.clip(np.asarray(st, np.float32) * 1.8 + np.array([3, 5, 14], np.float32), 0, 255)
    for _ in range(1400):
        x, y = rng.integers(0, W - 2), rng.integers(0, H - 2); s = rng.integers(1, 3); bg[y:y + s, x:x + s] = rng.integers(70, 240)
    # vignette
    yy, xx = np.mgrid[0:H, 0:W]; r = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
    return bg * np.clip(1.15 - 0.45 * r, 0.4, 1)[..., None]

def sphere(fr, t, cx, cy, R, lon0, lat0=0.0, roll=0.0, boost=1.1, light=(-0.5, 0.3, 0.81)):
    h_, w_ = fr.shape[:2]
    x0, x1 = max(0, int(cx - R)), min(w_, int(cx + R) + 1); y0, y1 = max(0, int(cy - R)), min(h_, int(cy + R) + 1)
    X, Y = np.meshgrid((np.arange(x0, x1, dtype=np.float32) - cx) / R, (cy - np.arange(y0, y1, dtype=np.float32)) / R)
    r2 = X * X + Y * Y; Z = np.sqrt(np.clip(1 - r2, 0, 1))
    Xr = X * math.cos(roll) - Y * math.sin(roll); Yr = X * math.sin(roll) + Y * math.cos(roll)
    Y2 = Yr * math.cos(lat0) + Z * math.sin(lat0); Z2 = Z * math.cos(lat0) - Yr * math.sin(lat0)
    h, w = t.shape[:2]
    u = ((np.arctan2(Xr, Z2) / (2 * math.pi) + lon0) % 1) * w; v = np.clip((0.5 - np.arcsin(np.clip(Y2, -1, 1)) / math.pi) * h, 0, h - 1.001)
    ui = u.astype(np.int32) % w; vi = v.astype(np.int32); fu = (u % 1)[..., None]; fv = (v % 1)[..., None]; u2 = (ui + 1) % w; v2 = np.minimum(vi + 1, h - 1)
    c = (t[vi, ui] * (1 - fu) + t[vi, u2] * fu) * (1 - fv) + (t[v2, ui] * (1 - fu) + t[v2, u2] * fu) * fv
    L = np.clip(light[0] * X + light[1] * Y + light[2] * Z, 0, 1)
    c = c * (0.08 + 0.97 * L ** 0.8)[..., None] * boost
    a = np.clip((1 - np.sqrt(r2)) * R, 0, 1)[..., None]
    sub = fr[y0:y1, x0:x1]; fr[y0:y1, x0:x1] = sub * (1 - a) + np.clip(c, 0, 255) * a

def proc_tex(kind, seed=1):
    rng = np.random.default_rng(seed); h, w = 360, 720
    if kind == "mercury":
        base = np.full((h, w), 150, np.float32)
        n = sum(np.asarray(Image.fromarray((rng.random((h // s, w // s)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255 * (40 / s ** 0.3) for s in (2, 6, 18, 45))
        base += n - n.mean()
        yy, xx = np.mgrid[0:h, 0:w]
        for _ in range(260):
            cx, cy, r = rng.integers(0, w), rng.integers(20, h - 20), rng.integers(2, 22)
            d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / r
            base -= 35 * np.exp(-d ** 4) ; base += 22 * np.exp(-((d - 1.05) / 0.12) ** 2)
        g = np.clip(base, 40, 230); return np.stack([g * 1.02, g * 0.98, g * 0.94], -1)
    if kind == "uranus":
        yy = np.linspace(-1, 1, h)[:, None] * np.ones((1, w))
        band = 1 + 0.025 * np.sin(yy * 9) + 0.01 * rng.standard_normal((h, w)).astype(np.float32)
        col = np.array([168, 222, 228], np.float32)
        return np.clip(col * band[..., None], 0, 255)

def text_c(d, x, y, s, size, fill=(255, 255, 255), sw=0, sf=(0, 0, 0), anchor="mm", bold=True):
    d.text((x, y), s, font=F(size, bold), fill=fill, anchor=anchor, stroke_width=sw, stroke_fill=sf)
