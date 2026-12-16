"""水星Shorts（scripts/2026-12-17_水星の1日は176日.md）を生成する。
水星はNASA 3D Resourcesにテクスチャがないため自作のイメージ図（画面に表記）。木星はNASAのテクスチャ。"""
import sys, os, math, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
from lib.common import sphere, proc_tex, tex, T, F
from lib import shortform
from PIL import Image, ImageDraw
W, H = 1080, 1920
YEL = (255, 214, 70); WHITE = (250, 250, 250); CYAN = (120, 220, 230); ORANGE = (255, 170, 80)
LINES = [
 ("hook", "水星では、1日が終わる前に2年過ぎてしまいます"),
 ("year", "水星の1年は、地球の88日。太陽のまわりを一番速く回る星です。"),
 ("spin", "ところが自転はゆっくりで、1回転に59日もかかります。"),
 ("day", "この組み合わせのせいで、日の出から次の日の出までは、なんと176日。"),
 ("two", "つまり水星では、朝が来るまでに、2回も年を越してしまうんです"),
 ("next", "太陽系のおかしな星、次回は木星の止まらない大嵐。続きが気になったら、登録して待っててね"),
]
MER = proc_tex("mercury"); JUP = tex("Jupiter/Jupiter.jpg")
rng = np.random.default_rng(3)
BG = np.zeros((H, W, 3), np.float32); BG[:] = (6, 8, 22)
for _ in range(1600):
    x, y = rng.integers(0, W - 2), rng.integers(0, H - 2); BG[y:y + rng.integers(1, 3), x:x + rng.integers(1, 3)] = rng.integers(70, 230)
def txt(d, x, y, s, size, fill=WHITE, sw=10):
    d.text((x, y), s, font=F(size), fill=fill, anchor="mm", stroke_width=sw, stroke_fill=(0, 0, 0))
def pop(tl): return min(1, 0.4 + tl * 3)
def scene(key, tl, dur, tg):
    a = BG.copy()
    if key in ("hook", "spin", "two"):
        sphere(a, MER, 540, 860, 330 if key != "two" else 250, tg * (0.01 if key == "spin" else 0.03))
    if key == "next":
        sphere(a, JUP, 540, 860, 340, tg * 0.05)
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    if key == "hook":
        txt(d, 540, 330, "1日で", 120, WHITE); txt(d, 540, 480, "2年過ぎる！？", int(120 * pop(tl)), YEL)
    elif key == "year":
        cx, cy, r = 540, 860, 300
        d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=(110, 120, 150), width=4)
        d.ellipse((cx - 70, cy - 70, cx + 70, cy + 70), fill=(255, 200, 80))
        ang = tg * 2 * math.pi / 2.5; mx, my = cx + r * math.cos(ang), cy + r * math.sin(ang)
        d.ellipse((mx - 30, my - 30, mx + 30, my + 30), fill=(170, 165, 160))
        txt(d, 540, 400, "1年＝88日", int(130 * pop(tl)), CYAN); txt(d, 540, 1230, "一番速く太陽を回る", 60, WHITE, 6)
    elif key == "spin":
        txt(d, 540, 400, "自転＝59日", int(130 * pop(tl)), ORANGE); txt(d, 540, 1260, "1回転がとてもゆっくり", 60, WHITE, 6)
    elif key == "day":
        txt(d, 540, 560, "日の出から", 80, WHITE); txt(d, 540, 700, "次の日の出まで", 80, WHITE)
        txt(d, 540, 950, "176日", int(230 * pop(tl)), YEL, 14)
    elif key == "two":
        txt(d, 540, 380, "朝が来るまでに", 84, WHITE); txt(d, 540, 520, "2回年越し！", int(130 * pop(tl)), YEL)
        x0 = 140
        for i, (lab, v, col) in enumerate([("1日", 176, YEL), ("1年", 88, CYAN)]):
            y = 1180 + i * 120; d.rounded_rectangle((x0 + 120, y, x0 + 120 + int(640 * v / 176), y + 80), 16, fill=col)
            txt(d, x0 + 50, y + 40, lab, 52, WHITE, 6); txt(d, x0 + 160 + int(640 * v / 176) + 60, y + 40, f"{v}日", 48, col, 6)
    elif key == "next":
        txt(d, 540, 330, "次回", 80, WHITE); txt(d, 540, 470, "木星の止まらない大嵐", int(84 * pop(tl)), ORANGE)
    return im
OUT = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-17_水星の1日は176日.mp4"))
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-17_mercury_short"))
tl = shortform.build(WORK, LINES, scene, "音声：VOICEVOX:青山龍星　木星画像：NASA", OUT,
                     notes={"hook": "※水星はイメージ図", "spin": "※水星はイメージ図", "two": "※水星はイメージ図"})
print("duration", round(tl[-1]["t1"], 1))
