"""地図Shorts（scripts/2026-12-18_アメリカとロシアは3.8km.md）を生成する。
地図データ: Natural Earth（パブリックドメイン）の ne_110m_land（世界）と ne_10m_land（ベーリング海峡・ダイオミード諸島）。
世界地図 → ベーリング海峡 → 2つの島へ、カメラを連続ズームする。島の位置・形はNatural Earthのデータどおり（簡略化された形）。
出典ページ（NASA Earth Observatory）に記載のない「時刻差 約21時間」は動画に入れていない（台本の確認事項を参照）。
マスコット（なべちゃんこ）は assets/mascot/mascot_quiz.png があれば右下に合成する。"""
import sys, os, json, math
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, "..", "..")); sys.path.insert(0, os.path.join(HERE, ".."))
from lib.common import F
from lib import shortform, brand
from PIL import Image, ImageDraw
W, H = 1080, 1920
YEL = (255, 214, 70); WHITE = (250, 250, 250); CYAN = (90, 220, 235); RED = (240, 90, 80); SEA = (24, 58, 102); LAND = (196, 178, 132); COAST = (120, 100, 70); NAVY = (14, 22, 52)
NE = os.path.join(ROOT, "assets", "naturalearth")
LINES = [
 ("hook", "アメリカとロシア、実はすぐ隣です。"),
 ("strait", "場所は、ベーリング海峡。"),
 ("islands", "海峡の真ん中に、2つの島が並んでいます。ロシアのビッグ・ダイオミード島と、アメリカのリトル・ダイオミード島です。"),
 ("dist", "この2つの島の間は、約3.8キロしか離れていません。"),
 ("line", "そして2つの島の間には、国境と日付変更線が通っています。"),
 ("names", "だからこの2つの島は、『昨日島』と『明日島』と呼ばれているんです。"),
 ("small", "地図で見ると、世界は思ったより狭いですね。"),
 ("end", "次回も、地図の『なぜ？』をお届けします。登録して待っててね。"),
]
def load(name, bbox=None):
    g = json.load(open(os.path.join(NE, name + ".geojson"))); out = []
    for ft in g["features"]:
        geo = ft["geometry"]; polys = geo["coordinates"] if geo["type"] == "MultiPolygon" else [geo["coordinates"]]
        for p in polys:
            ring = p[0]; xs = [c[0] for c in ring]
            sh = 360 if max(xs) < -25 else 0          # 太平洋中心にするため西半球を+360度
            r = [(c[0] + sh, c[1]) for c in ring]
            if bbox:
                x0, x1, y0, y1 = bbox; rx = [c[0] for c in r]; ry = [c[1] for c in r]
                if max(rx) < x0 or min(rx) > x1 or max(ry) < y0 or min(ry) > y1: continue
            out.append(r)
    return out
WORLD = load("ne_110m_land"); BERING = load("ne_10m_land", (140, 240, 45, 80))
IDL_LON = 360 - 168.97          # 2島の間（描画位置の目安。数値は画面に出さない）
BIG = (360 - 169.047, 65.79); LITTLE = (360 - 168.926, 65.755)
# camera keyframes: (time fraction anchor key, center lon, center lat, px per degree)
CAM = {"world": (180.0, 20.0, 3.0), "strait": (191.0, 65.8, 140.0), "islands": (191.03, 65.78, 5200.0)}
def cam_at(t, tl):
    k = {e["vis"]: e for e in tl}
    a0, a1 = k["strait"]["t0"] - 0.6, k["strait"]["t0"] + 1.6
    b0, b1 = k["islands"]["t0"] - 0.2, k["islands"]["t0"] + 2.2
    c0, c1 = k["small"]["t0"], k["small"]["t0"] + 2.5
    def lerp(p, q, u):
        u = max(0, min(1, u)); u = u * u * (3 - 2 * u)
        return (p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, math.exp(math.log(p[2]) + (math.log(q[2]) - math.log(p[2])) * u))
    if t < a1: return lerp(CAM["world"], CAM["strait"], (t - a0) / (a1 - a0))
    if t < b1: return lerp(CAM["strait"], CAM["islands"], (t - b0) / (b1 - b0))
    if t < c0: return CAM["islands"]
    return lerp(CAM["islands"], CAM["world"], (t - c0) / (c1 - c0))
MAPC = (540, 900)
def proj(lon, lat, cam):
    clon, clat, s = cam; f = 1.0 + (math.cos(math.radians(65.8)) - 1.0) * min(1, max(0, (math.log(s) - math.log(3)) / (math.log(140) - math.log(3))))
    return (MAPC[0] + (lon - clon) * s * f, MAPC[1] - (lat - clat) * s)
def draw_map(d, cam):
    d.rectangle((0, 0, W, H), fill=SEA)
    polys = WORLD if cam[2] < 25 else BERING
    for r in polys:
        pts = [proj(x, y, cam) for x, y in r]
        xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
        if max(xs) < -50 or min(xs) > W + 50 or max(ys) < -50 or min(ys) > H + 50: continue
        if len(pts) > 2: d.polygon(pts, fill=LAND, outline=COAST)
def lab(d, x, y, s, size=56, fill=WHITE): d.text((x, y), s, font=F(size), fill=fill, anchor="mm", stroke_width=7, stroke_fill=(0, 0, 0))
def dashed(d, p0, p1, col, w=6, dash=22, gap=14):
    (x0, y0), (x1, y1) = p0, p1; L = math.hypot(x1 - x0, y1 - y0)
    if L < 2: return
    for k in range(int(L // (dash + gap)) + 1):
        a = k * (dash + gap) / L; b = min(1, (k * (dash + gap) + dash) / L)
        d.line((x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b), fill=col, width=w)
MASCOT = os.path.join(ROOT, "assets", "mascot", "mascot_quiz.png")
MIMG = Image.open(MASCOT).convert("RGBA") if os.path.exists(MASCOT) else None
TL = None
def scene(key, tl_, dur, t):
    cam = cam_at(t, TL); im = Image.new("RGB", (W, H)); d = ImageDraw.Draw(im); draw_map(d, cam)
    brand.series_band(d, "地図のなぜ？")
    if key == "hook":
        lab(d, *proj(110, 62, cam), "ロシア", 60); lab(d, *proj(258, 42, cam), "アメリカ", 60)
        r = 70 + 10 * math.sin(t * 6); cx, cy = proj(191, 65.8, cam); d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=YEL, width=8)
        brand.telop(d, 540, 340, "実はすぐ隣", 120, YEL)
    elif key == "strait":
        if cam[2] > 60: lab(d, *proj(176, 67.5, cam), "ロシア", 60); lab(d, *proj(205, 66.2, cam), "アメリカ", 60)
        brand.telop(d, 540, 340, "ベーリング海峡", 104, YEL)
    if key in ("islands", "dist", "line", "names") and cam[2] > 2000:
        bx, by = proj(*BIG, cam); lx, ly = proj(*LITTLE, cam)
        lab(d, bx, by - 230, "ビッグ・ダイオミード島", 46); lab(d, bx, by - 175, "（ロシア）", 42, (255, 190, 190))
        lab(d, lx + 110, ly + 190, "リトル・ダイオミード島", 46); lab(d, lx + 110, ly + 245, "（アメリカ）", 42, (190, 215, 255))
        if key in ("dist", "line", "names"):
            y = (by + ly) / 2 + 10; xa, xb = proj(360 - 168.995, 65.77, cam)[0], proj(360 - 168.952, 65.77, cam)[0]
            d.line((xa, y, xb, y), fill=YEL, width=8)
            for x, s in ((xa, 1), (xb, -1)): d.polygon([(x, y), (x + s * 26, y - 16), (x + s * 26, y + 16)], fill=YEL)
            if key != "names": brand.telop(d, 540, 340, "約3.8km", 140, YEL)
        if key in ("line", "names"):
            x = proj(IDL_LON, 65.78, cam)[0]; dashed(d, (x, 520), (x, 1320), RED)
            lab(d, x, 475, "国境・日付変更線", 48, (255, 170, 160))
        if key == "names":
            brand.telop(d, 540, 340, "昨日島と明日島", 110, YEL)
    if key == "small": brand.telop(d, 540, 340, "世界は意外と狭い", 100, YEL)
    if key == "end":
        brand.telop(d, 540, 340, "世界は意外と狭い", 100, YEL); brand.next_band(d, "次回も地図の「なぜ？」", y=1200)
    d.text((W / 2, 1640), "地図：Natural Earth　※島の形は簡略化　出典：NASA Earth Observatory", font=F(26, False), fill=(220, 225, 235), anchor="mm")
    if MIMG is not None:
        m = MIMG.copy(); m.thumbnail((300, 300)); im.paste(m, (W - m.width - 30, 1180 - m.height // 2), m)
    return im
OUT = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-18_アメリカとロシアは3.8km.mp4"))
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-18_bering_short"))
# 先にタイムラインを作ってカメラの時刻を決める
from lib.voicevox import synth
TL = synth([("main", "", LINES)], WORK, cards=False, gap=0.18, seggap=0.6, speed=1.1)
import lib.shortform as sf
_orig = sf.synth; sf.synth = lambda *a, **k: TL
tl = shortform.build(WORK, LINES, scene, "音声：VOICEVOX:青山龍星", OUT, speed=1.1)
sf.synth = _orig
print("duration", round(tl[-1]["t1"], 1))
