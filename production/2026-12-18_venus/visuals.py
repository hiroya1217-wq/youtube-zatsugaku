"""金星の長尺用：自転ループ（loops/venus.mp4）と図解（diag/*.png）を作る。素材はNASA 3D Resources（パブリックドメイン）。"""
import sys, os, math, subprocess, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from lib.common import *
WORK = os.path.join(os.path.dirname(__file__), "..", "output", "2026-12-18_venus")
WHITE = (245, 245, 245); GREY = (170, 175, 190); YEL = (255, 214, 70); RED = (240, 90, 70); BLUE = (90, 170, 255); CYAN = (120, 220, 230); ORANGE = (240, 150, 60)

def venus_loop():
    os.makedirs(f"{WORK}/loops", exist_ok=True)
    bg = starfield(); tv = tex("Venus/Venus.jpg"); N = 480
    p = subprocess.Popen(f"ffmpeg -y -loglevel error -f rawvideo -pix_fmt rgb24 -s {W}x{H} -r 24 -i - -c:v libx264 -preset veryfast -crf 18 -pix_fmt yuv420p {WORK}/loops/venus.mp4".split(), stdin=subprocess.PIPE)
    for k in range(N):
        fr = bg.copy(); sphere(fr, tv, 960, 455, 320, -k / N); p.stdin.write(np.clip(fr, 0, 255).astype(np.uint8).tobytes())
    p.stdin.close(); p.wait()

def diagrams():
    os.makedirs(f"{WORK}/diag", exist_ok=True)
    BG = (starfield(9) * 0.55).astype(np.uint8); TV = tex("Venus/Venus.jpg")
    earth_img = Image.open(T + "Earth (B)/Earth (B).jpg").convert("RGB")
    def new(): im = Image.fromarray(BG.copy()); return im, ImageDraw.Draw(im)
    def title(d, s, sub=None):
        text_c(d, 960, 95, s, 64, YEL)
        if sub: text_c(d, 960, 165, sub, 34, GREY, bold=False)
    def note(d, s): text_c(d, 1880, 845, s, 26, GREY, anchor="rm", bold=False)
    def sph(im, t, cx, cy, R, **kw):
        a = np.asarray(im, np.float32).copy(); sphere(a, t, cx, cy, R, 0.1, **kw); return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    def earth(im, cx, cy, d):
        e = earth_img.crop(earth_img.point(lambda v: 255 if v > 30 else 0).getbbox()).resize((d, d), Image.LANCZOS)
        m = Image.new("L", (d, d), 0); ImageDraw.Draw(m).ellipse((1, 1, d - 2, d - 2), fill=255); im.paste(e, (int(cx - d / 2), int(cy - d / 2)), m)
    def big(d, x, y, s, size, col): text_c(d, x, y, s, size, col)
    def bars(d, rows, y0, maxv, unit_w=1000, x0=560):
        for i, (lab, val, txt, col) in enumerate(rows):
            y = y0 + i * 150; text_c(d, x0 - 30, y + 40, lab, 46, WHITE, anchor="rm")
            w = int(unit_w * val / maxv); d.rounded_rectangle((x0, y, x0 + w, y + 80), 14, fill=col); text_c(d, x0 + w + 24, y + 40, txt, 50, col, anchor="lm")
    out = {}
    im, d = new(); title(d, "地球の双子？")
    im = sph(im, TV, 640, 480, 230); earth(im, 1280, 480, 470); d = ImageDraw.Draw(im)
    big(d, 640, 780, "金星", 56, ORANGE); big(d, 1280, 780, "地球", 56, BLUE)
    note(d, "画像：NASA　出典：NASA Science「Venus: Facts」"); out["twin"] = im
    im, d = new(); im = sph(im, TV, 1400, 520, 300); d = ImageDraw.Draw(im)
    text_c(d, 160, 360, "地球の双子なのに", 80, WHITE, anchor="lm", sw=6); text_c(d, 160, 500, "地獄の星", 150, ORANGE, anchor="lm", sw=8)
    text_c(d, 170, 650, "金星がおかしすぎる理由 7選", 54, YEL, anchor="lm"); note(d, "画像：NASA"); out["T"] = im
    im, d = new(); title(d, "金星の「1日」と「1年」", "1日＝1回自転する時間")
    bars(d, [("1回自転", 243, "243日", YEL), ("1年", 225, "225日", CYAN)], 330, 243); big(d, 960, 720, "1日 ＞ 1年", 90, WHITE)
    note(d, "出典：NASA Science「Venus: Facts」"); out["day"] = im
    im, d = new(); title(d, "太陽は西から昇る", "自転の向きが地球と逆")
    d.line((300, 640, 1620, 640), fill=GREY, width=4); text_c(d, 330, 690, "西", 50, WHITE); text_c(d, 1590, 690, "東", 50, WHITE)
    d.arc((380, 300, 1540, 980), 200, 340, fill=ORANGE, width=6)
    d.ellipse((400, 560, 480, 640), fill=(255, 210, 90)); text_c(d, 960, 300, "日の出から日没まで 117日", 56, YEL)
    text_c(d, 960, 780, "地球の4か月近く", 46, WHITE); note(d, "※イメージ図　出典：NASA Science「Venus: Facts」"); out["sunwest"] = im
    im, d = new(); title(d, "太陽系で一番熱い惑星"); im = sph(im, TV, 520, 480, 250); d = ImageDraw.Draw(im)
    big(d, 1300, 400, "約467℃", 170, RED); big(d, 1300, 560, "鉛が溶ける熱さ", 56, WHITE); big(d, 1300, 650, "太陽に一番近い水星よりも熱い", 44, YEL)
    note(d, "画像：NASA　出典：NASA Science「Venus: Facts」"); out["temp"] = im
    im, d = new(); title(d, "暴走温室効果", "二酸化炭素が主成分の厚い大気が熱を閉じ込める")
    im = sph(im, TV, 960, 900, 520); d = ImageDraw.Draw(im)
    for x in (560, 960, 1360):
        d.line((x - 120, 240, x, 520), fill=(255, 220, 120), width=8); d.polygon([(x, 540), (x - 18, 505), (x + 18, 505)], fill=(255, 220, 120))
        d.line((x + 20, 520, x + 90, 420, x + 40, 360), fill=RED, width=8)
    text_c(d, 1700, 330, "熱が逃げない", 44, RED); note(d, "※イメージ図　画像：NASA　出典：NASA Science「Venus: Facts」"); out["greenhouse"] = im
    im, d = new(); title(d, "気圧は地球の約93倍")
    d.rectangle((300, 260, 560, 820), fill=(20, 60, 120)); d.rectangle((300, 260, 560, 300), fill=(120, 190, 255))
    for m in (0, 300, 600, 900): y = 300 + m * 500 / 930; d.line((560, y, 600, y), fill=WHITE, width=3); text_c(d, 615, y, f"{m}m", 28, GREY, anchor="lm")
    d.ellipse((410, 780, 450, 820), fill=YEL); text_c(d, 470, 760, "約930m", 36, YEL, anchor="lm")
    big(d, 1300, 420, "約93倍", 170, YEL); big(d, 1300, 580, "水深およそ930mの圧力に相当", 48, WHITE)
    note(d, "※イメージ図　出典：NASA Science「Venus: Facts」"); out["pressure"] = im
    im, d = new(); title(d, "硫酸の雲と猛烈な風")
    im = sph(im, TV, 520, 480, 250); d = ImageDraw.Draw(im)
    for k in range(4): y = 330 + k * 70; d.arc((250, y - 200, 790, y + 200), 200, 340, fill=(240, 230, 180), width=4)
    big(d, 1300, 380, "雲の正体：硫酸", 64, WHITE); big(d, 1300, 540, "最大 時速360km", 110, YEL); big(d, 1300, 650, "雲の上部の風", 40, GREY)
    note(d, "※雲と風はイメージ　画像：NASA　出典：NASA Science「Venus: Facts」"); out["clouds"] = im
    im, d = new(); title(d, "昔の金星には海があった？", "NASAの気候モデル研究（仮説）")
    oc = TV.copy(); g = oc.mean(-1) < np.percentile(oc.mean(-1), 55); oc[g] = np.array([40, 110, 190]); oc[~g] = oc[~g] * 0.7 + np.array([30, 60, 20])
    im = sph(im, oc, 620, 500, 260); d = ImageDraw.Draw(im)
    big(d, 1350, 400, "浅い海", 90, CYAN); big(d, 1350, 520, "住めるような気温が", 50, WHITE); big(d, 1350, 600, "最大20億年？", 90, YEL)
    big(d, 1350, 720, "※確定した事実ではなく計算結果", 36, GREY)
    note(d, "※海の金星はイメージ図　出典：NASA Science（気候モデル研究）"); out["ocean"] = im
    im, d = new(); title(d, "ソ連のベネラ探査機", "1961年〜1984年")
    cx, cy = 480, 500
    d.ellipse((cx - 120, cy - 160, cx + 120, cy + 80), outline=WHITE, width=6); d.rectangle((cx - 170, cy + 80, cx + 170, cy + 120), outline=WHITE, width=6)
    for sx in (-1, 1): d.line((cx + sx * 150, cy + 120, cx + sx * 200, cy + 220), fill=WHITE, width=6)
    text_c(d, cx, cy + 290, "探査機（イメージ）", 34, GREY)
    big(d, 1250, 330, "表面に到達：10機", 64, WHITE)
    bars(d, [("最長", 120, "2時間", YEL), ("最短", 23, "23分", RED)], 460, 120, unit_w=600, x0=1000)
    note(d, "※探査機はイメージ図　出典：NASA Science「Venus: Facts」"); out["venera"] = im
    im, d = new(); title(d, "季節がほぼない", "自転軸の傾き")
    im = sph(im, TV, 960, 540, 230); d = ImageDraw.Draw(im)
    a = math.radians(3); d.line((960 - math.sin(a) * 300, 540 + math.cos(a) * 300, 960 + math.sin(a) * 300, 540 - math.cos(a) * 300), fill=YEL, width=7)
    d.line((960, 230, 960, 850), fill=GREY, width=2); text_c(d, 1240, 540, "約3度", 90, YEL, anchor="lm")
    note(d, "画像：NASA　出典：NASA Science「Venus: Facts」"); out["tilt"] = im
    for k, v in out.items(): v.save(f"{WORK}/diag/{k}.png")
    return list(out)

if __name__ == "__main__":
    if "loop" in sys.argv: venus_loop()
    else: print(diagrams())
