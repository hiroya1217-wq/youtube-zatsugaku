"""インフルShorts（scripts/2026-12-17_インフルかもと思ったら.md）を生成する。
ナレーションは厚生労働省のページ（インフルエンザ総合ページ／令和8年度ARI総合対策Q&A）で確認できた内容だけで構成。
薬の名前は出さず、薬を勧める表現・診断の断定はしない。イラストはすべて自作。"""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
from lib.common import F
from lib import shortform, brand
from PIL import Image, ImageDraw
W, H = 1080, 1920
YEL = (255, 214, 70); WHITE = (250, 250, 250); CYAN = (90, 210, 230); RED = (235, 80, 80); GREY = (160, 170, 190); NAVY = (14, 22, 52); SOFT = (40, 52, 86)
SERIES = "インフルかも？と思ったら"
LINES = [
 ("hook", "インフルかも、と思ったら。最初にやることを3つ紹介します。"),
 ("sym", "インフルエンザは、38度以上の発熱、頭痛、関節痛や筋肉痛、全身のだるさなどが、比較的急に出るのが特徴です。"),
 ("r1h", "1つ目。無理をせず、休むこと。"),
 ("r1", "厚生労働省は、安静にして休養をとり、睡眠と水分を十分にとるよう呼びかけています。"),
 ("r2h", "2つ目。受診のタイミングを知っておくこと。"),
 ("r2a", "抗インフルエンザ薬を使うかは医師が判断しますが、発症から48時間以内に使い始めると、熱の期間が通常1日から2日短くなるとされています。"),
 ("r2b", "48時間を過ぎてからでは、十分な効果は期待できないとされています。"),
 ("r3h", "3つ目。危険なサインを見逃さないこと。"),
 ("r3", "高熱が続く、呼吸が苦しい、意識の状態がおかしいなど、具合が悪いときは、早めに医療機関を受診しましょう。"),
 ("diag", "なお、インフルエンザかどうかは、医師が診察や検査の結果などから判断します。"),
 ("end", "無理せず、ゆっくり休んでくださいね。"),
]
BG = Image.new("RGB", (W, H), (22, 30, 54))
def t(d, x, y, s, size, fill=WHITE, sw=8): d.text((x, y), s, font=F(size), fill=fill, anchor="mm", stroke_width=sw, stroke_fill=(0, 0, 0))
def ease(x): x = max(0, min(1, x)); return x * x * (3 - 2 * x)
def thermo(d, cx, cy, s):
    d.rounded_rectangle((cx - 0.18 * s, cy - s, cx + 0.18 * s, cy + 0.55 * s), int(0.18 * s), fill=WHITE)
    d.ellipse((cx - 0.38 * s, cy + 0.35 * s, cx + 0.38 * s, cy + 1.1 * s), fill=WHITE)
    d.rounded_rectangle((cx - 0.08 * s, cy - 0.6 * s, cx + 0.08 * s, cy + 0.6 * s), 8, fill=RED); d.ellipse((cx - 0.28 * s, cy + 0.45 * s, cx + 0.28 * s, cy + 1.0 * s), fill=RED)
def bed(d, cx, cy):
    d.rounded_rectangle((cx - 300, cy, cx + 300, cy + 90), 20, fill=(120, 150, 200)); d.rectangle((cx - 310, cy - 120, cx - 270, cy + 160), fill=(160, 120, 90)); d.rectangle((cx + 270, cy - 40, cx + 310, cy + 160), fill=(160, 120, 90))
    d.ellipse((cx - 250, cy - 90, cx - 130, cy + 20), fill=(250, 220, 190)); d.rounded_rectangle((cx - 140, cy - 50, cx + 260, cy + 30), 30, fill=(240, 240, 250))
    for k in range(3): t(d, cx - 120 + k * 60, cy - 160 - k * 50, "z", 50 + k * 14, CYAN, 4)
def glass(d, cx, cy):
    d.polygon([(cx - 70, cy - 110), (cx + 70, cy - 110), (cx + 55, cy + 110), (cx - 55, cy + 110)], outline=WHITE, width=6)
    d.polygon([(cx - 62, cy - 40), (cx + 62, cy - 40), (cx + 55, cy + 104), (cx - 55, cy + 104)], fill=(110, 190, 240))
def card(d, y, s, col=RED):
    d.rounded_rectangle((140, y - 60, 940, y + 60), 26, fill=SOFT, outline=col, width=5); d.text((210, y), "!", font=F(64), fill=col, anchor="mm"); d.text((270, y), s, font=F(58), fill=WHITE, anchor="lm")
def scene(key, tl, dur, tg):
    im = BG.copy(); d = ImageDraw.Draw(im); brand.series_band(d, SERIES)
    if key == "hook":
        thermo(d, 540, 900, 260); brand.telop(d, 540, 400, "インフルかも？", 120, YEL); t(d, 540, 560, "最初にやる3つのこと", 76, WHITE)
    elif key == "sym":
        t(d, 540, 330, "よくある症状", 80, YEL)
        for i, s in enumerate(["38℃以上の発熱", "頭痛", "関節痛・筋肉痛", "全身のだるさ"]):
            if tl > i * 0.9:
                d.rounded_rectangle((180, 470 + i * 170, 900, 590 + i * 170), 30, fill=SOFT); t(d, 540, 530 + i * 170, s, 60, WHITE, 4)
        t(d, 540, 1200, "比較的急に出るのが特徴", 54, CYAN, 5)
    elif key in ("r1h", "r1"):
        brand.telop(d, 540, 340, "① 無理せず休む", 100, YEL); bed(d, 420, 820); glass(d, 860, 820)
        if key == "r1": t(d, 420, 1060, "睡眠を十分に", 56, WHITE, 5); t(d, 860, 1060, "水分補給", 56, WHITE, 5)
    elif key in ("r2h", "r2a", "r2b"):
        brand.telop(d, 540, 340, "② 受診のタイミング", 92, YEL)
        x0, x1, y = 150, 930, 800; xm = x0 + (x1 - x0) * 0.6
        d.rounded_rectangle((x0, y - 40, xm, y + 40), 20, fill=(70, 170, 120)); d.rounded_rectangle((xm, y - 40, x1, y + 40), 20, fill=(90, 95, 110))
        t(d, x0, y + 100, "発症", 46, WHITE, 4); t(d, xm, y + 100, "48時間", 52, YEL, 5); d.line((xm, y - 70, xm, y + 60), fill=YEL, width=6)
        if key in ("r2a", "r2b"): t(d, 540, y - 110, "48時間以内なら 熱の期間が通常1〜2日短く", 44, (120, 230, 170), 5)
        if key == "r2b": t(d, (xm + x1) / 2 + 20, y + 190, "十分な効果は", 44, GREY, 4); t(d, (xm + x1) / 2 + 20, y + 250, "期待できない", 44, GREY, 4)
        t(d, 540, 1180, "抗インフルエンザ薬を使うかは 医師が判断", 42, CYAN, 4)
    elif key in ("r3h", "r3"):
        brand.telop(d, 540, 340, "③ 危険なサイン", 100, RED)
        for i, s in enumerate(["高熱が続く", "呼吸が苦しい", "意識の状態がおかしい"]):
            if key == "r3h" or tl > i * 0.8: card(d, 560 + i * 170, s)
        if key == "r3": t(d, 540, 1120, "→ 早めに医療機関へ", 64, YEL, 6)
    elif key == "diag":
        t(d, 540, 520, "インフルエンザかどうかは", 64, WHITE, 6); brand.telop(d, 540, 680, "医師が判断", 120, YEL); t(d, 540, 850, "診察や検査の結果などから", 54, CYAN, 5)
    elif key == "end":
        bed(d, 540, 760); brand.telop(d, 540, 420, "無理せず休んでね", 100, YEL)
    d.text((W / 2, 1640), "※一般的な情報です　出典：厚生労働省", font=F(32, False), fill=(215, 220, 230), anchor="mm")
    return im
OUT = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-17_インフルかもと思ったら.mp4"))
WORK = os.path.abspath(os.path.join(HERE, "..", "output", "2026-12-17_influenza_short"))
tl = shortform.build(WORK, LINES, scene, "音声：VOICEVOX:青山龍星", OUT, speed=1.25)
print("duration", round(tl[-1]["t1"], 1))
