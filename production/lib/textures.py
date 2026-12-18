"""3D用の球面テクスチャ（正距円筒図法、2048x1024）を自作する。
- earth: 陸地の形は Natural Earth（パブリックドメイン）の ne_110m_land／ne_10m_land。色・雲は自作（イメージ図）
- moon: 灰色の地面・海・クレーターを乱数で描いたイメージ図
NASA 3D Resources の Earth (B)／Moon は写真（正方形）で、球に巻く地図ではないため 3D では使わない。"""
import os, json, numpy as np
from PIL import Image, ImageDraw, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
NE = os.environ.get("NATURAL_EARTH", os.path.join(ROOT, "assets", "naturalearth"))
W, H = 2048, 1024

def noise(seed, octaves=6, base=4):
    rng = np.random.default_rng(seed); out = np.zeros((H, W), np.float32); amp = 1.0; tot = 0
    for o in range(octaves):
        n = base * 2 ** o; g = rng.random((n // 2 + 1, n + 1)).astype(np.float32)
        g[:, -1] = g[:, 0]  # 経度方向につなげる
        im = Image.fromarray((g * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
        out += np.asarray(im, np.float32) / 255 * amp; tot += amp; amp *= 0.5
    return out / tot

def land_mask(res="110m"):
    m = Image.new("L", (W, H), 0); d = ImageDraw.Draw(m)
    gj = json.load(open(os.path.join(NE, f"ne_{res}_land.geojson")))
    for f in gj["features"]:
        g = f["geometry"]; polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
        for poly in polys:
            ring = poly[0]
            d.polygon([((lon + 180) / 360 * W, (90 - lat) / 180 * H) for lon, lat in ring], fill=255)
    return np.asarray(m, np.float32) / 255

def earth(out):
    land = land_mask("10m" if os.path.exists(os.path.join(NE, "ne_10m_land.geojson")) else "110m")
    lat = np.linspace(90, -90, H)[:, None] * np.ones((1, W)); lon = np.linspace(-180, 180, W)[None, :] * np.ones((H, 1))
    n1, n2, n3 = noise(1), noise(2, base=8), noise(3, octaves=7, base=6)
    coast = np.asarray(Image.fromarray((land * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(10)), np.float32) / 255
    ocean = np.stack([14 + 10 * n1, 44 + 24 * n1, 100 + 40 * n1], -1) + coast[..., None] * np.array([10, 40, 40])
    a = np.abs(lat)
    green = np.array([58, 104, 48]); dry = np.array([176, 152, 104]); boreal = np.array([52, 86, 52]); tundra = np.array([136, 132, 112]); ice = np.array([236, 240, 246])
    desert = np.clip(1 - np.abs(a - 24 + 8 * (n1 - 0.5)) / 13, 0, 1) * np.clip(n2 * 2.4 - 0.8, 0, 1)
    col = green * (1 - desert[..., None]) + dry * desert[..., None]
    col = col * (1 - np.clip((a - 45) / 12, 0, 1)[..., None]) + boreal * np.clip((a - 45) / 12, 0, 1)[..., None]
    col = col * (1 - np.clip((a - 62) / 8, 0, 1)[..., None]) + tundra * np.clip((a - 62) / 8, 0, 1)[..., None]
    glacier = ((lat < -60) | ((lat > 60) & (lon > -75) & (lon < -10)) | (a > 78)).astype(np.float32)
    col = col * (1 - glacier[..., None]) + ice * glacier[..., None]
    col = col * (0.85 + 0.3 * n3[..., None])
    img = ocean * (1 - land[..., None]) + col * land[..., None]
    sea_ice = np.clip((a - 80) / 6, 0, 1)[..., None]; img = img * (1 - sea_ice) + ice * sea_ice
    cloud = np.clip((noise(9, octaves=7, base=12) - 0.56) * 3.0, 0, 1) * 0.5
    img = img * (1 - cloud[..., None]) + 245 * cloud[..., None]
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(out, quality=92)

def moon(out):
    rng = np.random.default_rng(5); n = noise(11, octaves=7, base=6)
    g = 120 + 70 * (n - 0.5)
    maria = np.clip((noise(12, octaves=4, base=3) - 0.55) * 4, 0, 1); g = g * (1 - 0.35 * maria)
    img = Image.fromarray(np.clip(g, 0, 255).astype(np.uint8)).convert("RGB"); d = ImageDraw.Draw(img)
    for _ in range(300):
        x, y = rng.uniform(0, W), rng.uniform(H * 0.08, H * 0.92); r = rng.pareto(2.2) * 6 + 3
        if r > 60: r = 60
        k = 1 / max(0.25, np.cos(np.radians(90 - y / H * 180)))  # 高緯度ほど横に伸ばす
        box = [x - r * k, y - r, x + r * k, y + r]
        d.ellipse(box, fill=tuple([int(g[int(y), int(x) % W] * 0.9)] * 3))
        d.arc(box, 200, 380, fill=(165, 165, 165), width=max(1, int(r / 8)))
    img.filter(ImageFilter.GaussianBlur(0.8)).save(out, quality=92)

def sun(out):
    """太陽の表面のイメージ図（粒状の模様と明るさのむら）"""
    n1, n2 = noise(21, octaves=7, base=16), noise(22, octaves=4, base=4)
    v = 0.55 * n1 + 0.45 * n2
    r = 255 * np.ones_like(v); g = 105 + 95 * v; b = 15 + 45 * v ** 2
    spots = np.clip((noise(23, octaves=3, base=6) - 0.78) * 6, 0, 1)   # 黒点っぽいむら
    img = np.stack([r, g, b], -1) * (1 - 0.6 * spots[..., None])
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(out, quality=92)

if __name__ == "__main__":
    import sys
    earth(sys.argv[1] if len(sys.argv) > 1 else "earth.jpg"); moon(sys.argv[2] if len(sys.argv) > 2 else "moon.jpg")
