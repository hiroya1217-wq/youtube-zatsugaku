"""体のウソ常識9選（長尺）の図解。すべて自作描画（イラストは模式図）。章ごとに「ウソ常識 → 実際」を対比する。
出力: output/2026-12-19_body_myths_long/diag/*.png、loops/bg.mp4（章カード用の背景）、thumb.png"""
import sys, os, math, subprocess, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from PIL import Image, ImageDraw
from lib.diagkit import *
from lib import mascot
WORK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "output", "2026-12-19_body_myths_long")
OUT = {}
def save(k, im): OUT[k] = down(im)

# ---------- イラスト ----------
def brain(d, cx, cy, r, col=(240, 150, 170), lit=None, split=False):
    """脳（横から見た模式図）。lit=0〜1 で左から光らせる割合、split で左右を色分け"""
    for i, (dx, dy, rr_) in enumerate([(-0.45, -0.15, 0.6), (0.1, -0.35, 0.62), (0.5, 0.0, 0.55), (-0.1, 0.2, 0.6), (0.35, 0.3, 0.45)]):
        ell(d, (cx + (dx - rr_) * r, cy + (dy - rr_ * 0.8) * r, cx + (dx + rr_) * r, cy + (dy + rr_ * 0.8) * r), fill=col)
    rng = np.random.default_rng(2)
    for _ in range(14):
        x = cx + rng.uniform(-0.9, 0.9) * r; y = cy + rng.uniform(-0.75, 0.6) * r; a = rng.uniform(0, 3.14)
        d.arc(P([(x - 0.25 * r, y - 0.15 * r), (x + 0.25 * r, y + 0.15 * r)]), math.degrees(a), math.degrees(a) + 160, fill=tuple(int(c * 0.78) for c in col), width=int(5 * S))
    ell(d, (cx + 0.2 * r, cy + 0.55 * r, cx + 0.45 * r, cy + 1.05 * r), fill=tuple(int(c * 0.85) for c in col))

def tongue(d, cx, cy, s=1.0, zones=False, dots=False):
    d.polygon(P([(cx - 200 * s, cy - 230 * s), (cx + 200 * s, cy - 230 * s), (cx + 230 * s, cy + 40 * s)] + [(cx + 230 * s * math.cos(a), cy + 40 * s + 260 * s * math.sin(a)) for a in np.linspace(0, math.pi, 30)] + [(cx - 230 * s, cy + 40 * s)]), fill=(240, 120, 130))
    line(d, [(cx, cy - 200 * s), (cx, cy + 200 * s)], (210, 90, 100), 6)
    if zones:  # 学校で習った「味の地図」（誤り）
        for (x0, y0, x1, y1, col, lab) in [(-120, 160, 120, 300, (255, 230, 120), "甘"), (-230, 0, -110, 160, (150, 230, 140), "塩"), (110, 0, 230, 160, (150, 230, 140), "塩"),
                                           (-230, -150, -110, 0, (170, 210, 255), "酸"), (110, -150, 230, 0, (170, 210, 255), "酸"), (-160, -230, 160, -130, (200, 160, 255), "苦")]:
            rr(d, (cx + x0 * s, cy + y0 * s, cx + x1 * s, cy + y1 * s), 30 * s, fill=col); T(d, cx + (x0 + x1) / 2 * s, cy + (y0 + y1) / 2 * s, lab, int(48 * s), (40, 30, 40))
    if dots:   # 受容体は舌全体に（4色の点が全体にまざる）
        rng = np.random.default_rng(5); cols = [(255, 230, 120), (150, 230, 140), (170, 210, 255), (200, 160, 255)]
        for i in range(120):
            x = rng.uniform(-200, 200); y = rng.uniform(-210, 270)
            if y > 40 and (x / 220) ** 2 + ((y - 40) / 250) ** 2 > 1: continue
            r = 10 * s; ell(d, (cx + x * s - r, cy + y * s - r, cx + x * s + r, cy + y * s + r), fill=cols[i % 4])

def hair(d, x, y0, y1, blunt, col=(50, 40, 40), w=26):
    """1本の毛。blunt=True で先が平ら（剃った後）、False で先が細い"""
    if blunt: rr(d, (x - w / 2, y0, x + w / 2, y1), 4, fill=col)
    else: d.polygon(P([(x - w / 2, y1), (x + w / 2, y1), (x + w * 0.1, y0 + 40), (x, y0)]), fill=col)

def watermelon(d, cx, cy, s=1.0):
    d.pieslice(P([(cx - 120 * s, cy - 120 * s), (cx + 120 * s, cy + 120 * s)]), 0, 180, fill=(70, 160, 70))
    d.pieslice(P([(cx - 105 * s, cy - 105 * s), (cx + 105 * s, cy + 105 * s)]), 0, 180, fill=(240, 80, 90))
    for k in range(-2, 3): ell(d, (cx + k * 35 * s - 6 * s, cy + 40 * s, cx + k * 35 * s + 6 * s, cy + 56 * s), fill=(30, 30, 30))
def gummy(d, cx, cy, s=1.0, col=(255, 170, 60)):
    ell(d, (cx - 50 * s, cy - 90 * s, cx + 50 * s, cy + 10 * s), fill=col); rr(d, (cx - 60 * s, cy - 10 * s, cx + 60 * s, cy + 110 * s), 40 * s, fill=col)
    for sx in (-1, 1): ell(d, (cx + sx * 40 * s - 22 * s, cy - 120 * s, cx + sx * 40 * s + 22 * s, cy - 76 * s), fill=col)
def carrot(d, cx, cy, s=1.0):
    d.polygon(P([(cx - 50 * s, cy - 150 * s), (cx + 50 * s, cy - 150 * s), (cx, cy + 160 * s)]), fill=(245, 140, 40))
    for k in (-1, 0, 1): d.polygon(P([(cx + k * 20 * s, cy - 150 * s), (cx + k * 50 * s - 15 * s, cy - 260 * s), (cx + k * 50 * s + 15 * s, cy - 255 * s)]), fill=(80, 170, 70))
    for y in (-90, -30, 30): line(d, [(cx - 30 * s + abs(y) * 0.1, cy + y * s), (cx - 5 * s, cy + y * s + 8 * s)], (200, 100, 30), 5)
def eye(d, cx, cy, s=1.0, dark=False):
    d.chord(P([(cx - 150 * s, cy - 90 * s), (cx + 150 * s, cy + 90 * s)]), 0, 360, fill=(240, 240, 240) if not dark else (120, 120, 140))
    ell(d, (cx - 55 * s, cy - 55 * s, cx + 55 * s, cy + 55 * s), fill=(90, 140, 200)); ell(d, (cx - 25 * s, cy - 25 * s, cx + 25 * s, cy + 25 * s), fill=(20, 20, 30))
def virus(d, cx, cy, r, col=(120, 220, 120)):
    for a in np.linspace(0, 2 * math.pi, 14, endpoint=False):
        line(d, [(cx + math.cos(a) * r, cy + math.sin(a) * r), (cx + math.cos(a) * r * 1.35, cy + math.sin(a) * r * 1.35)], col, 8)
        ell(d, (cx + math.cos(a) * r * 1.35 - 12, cy + math.sin(a) * r * 1.35 - 12, cx + math.cos(a) * r * 1.35 + 12, cy + math.sin(a) * r * 1.35 + 12), fill=col)
    ell(d, (cx - r, cy - r, cx + r, cy + r), fill=col); ell(d, (cx - r * 0.5, cy - r * 0.6, cx - r * 0.1, cy - r * 0.2), fill=tuple(min(255, c + 60) for c in col))
def snowflake(d, cx, cy, r, col=(200, 230, 255)):
    for a in range(6):
        t = a * math.pi / 3; line(d, [(cx, cy), (cx + math.cos(t) * r, cy + math.sin(t) * r)], col, 10)
        for k in (0.5, 0.75):
            bx, by = cx + math.cos(t) * r * k, cy + math.sin(t) * r * k
            for sgn in (-1, 1): line(d, [(bx, by), (bx + math.cos(t + sgn * 0.8) * r * 0.22, by + math.sin(t + sgn * 0.8) * r * 0.22)], col, 8)
def glass(d, cx, cy, s=1.0, fill=0.7, col=(120, 190, 255)):
    top, bot = cy - 80 * s, cy + 80 * s
    d.polygon(P([(cx - 50 * s, top), (cx + 50 * s, top), (cx + 38 * s, bot), (cx - 38 * s, bot)]), fill=(230, 240, 250), outline=(180, 200, 220))
    ft = bot - (bot - top) * fill; k = (ft - top) / (bot - top)
    d.polygon(P([(cx - 50 * s + 12 * s * k, ft), (cx + 50 * s - 12 * s * k, ft), (cx + 38 * s, bot - 4), (cx - 38 * s, bot - 4)]), fill=col)
def finger(d, cx, cy, s=1.0, retract=0.0):
    """指先と爪。retract で皮膚が引っ込む（爪が長く見える）"""
    skin = (240, 196, 170)
    rr(d, (cx - 80 * s, cy - 40 * s, cx + 80 * s, cy + 320 * s), 80 * s, fill=skin)
    nail_top = cy - 70 * s; base = cy + (80 + 0) * s
    rr(d, (cx - 58 * s, nail_top, cx + 58 * s, base), 40 * s, fill=(250, 225, 225), outline=(210, 160, 160), w=3)
    # 爪の根元を覆う皮膚（retract で後退する）
    edge = base - 40 * s + retract * 70 * s
    d.chord(P([(cx - 90 * s, edge), (cx + 90 * s, edge + 120 * s)]), 180, 360, fill=skin)
    rr(d, (cx - 90 * s, edge + 60 * s, cx + 90 * s, cy + 330 * s), 60 * s, fill=skin)

# ---------- 図解 ----------
def diagrams():
    os.makedirs(f"{WORK}/diag", exist_ok=True)
    # タイトル
    im, d = canvas("myth")
    T(d, 760, 330, HOOK, 110, WHITE, sw=8); T(d, 760, 500, "体のウソ常識", 150, YEL, sw=10); T(d, 760, 690, "9選", 170, WHITE, sw=10)
    brain(d, 1430, 360, 110); tongue(d, 1430, 730, 0.45, zones=True); xmark(d, 1430, 360, 90); xmark(d, 1430, 740, 90)
    save("T", im)
    im, d = canvas("myth"); title(d, "どちらもウソ常識")
    for i, (txt, f) in enumerate([("脳は10%しか\n使っていない", "brain"), ("舌には\n味の地図がある", "tongue")]):
        x = 560 + i * 800; rr(d, (x - 330, 330, x + 330, 860), 40, fill=(255, 246, 236))
        if f == "brain": brain(d, x, 520, 130)
        else: tongue(d, x, 520, 0.6, zones=True)
        for k, l in enumerate(txt.split("\n")): T(d, x, 740 + k * 60, l, 50, (60, 20, 30))
        xmark(d, x + 230, 400, 60)
    save("intro_x", im)
    im, d = canvas("base"); title(d, "体のウソ常識 9選", "出典つきで1つずつ検証")
    items = ["脳は10%しか使っていない", "舌には味の地図がある", "剃ると毛が濃くなる", "5秒ルール", "ニンジンで暗闇でも見える", "寒いと風邪をひく", "水は1日8杯", "死後も髪と爪が伸びる", "右脳タイプ・左脳タイプ"]
    for i, s in enumerate(items):
        c, r = i % 3, i // 3; x = 160 + c * 540; y = 380 + r * 160
        rr(d, (x, y, x + 500, y + 125), 26, fill=(36, 30, 60), outline=YEL, w=3); T(d, x + 52, y + 62, str(i + 1), 56, YEL); T(d, x + 100, y + 62, s, fit(d, s, 36, 380), WHITE, anchor="lm")
    save("intro_9", im)
    im, d = canvas("src"); title(d, "この動画について", col=WHITE)
    rr(d, (260, 330, 1660, 760), 40, fill=(30, 34, 54), outline=GREY, w=4)
    T(d, 960, 440, "一般的な情報提供が目的で、", 50); T(d, 960, 510, "医療上の助言ではありません。", 50)
    para(d, 960, 640, "体調に不安があるときは、医療機関に相談してください。", 50, 1260, YEL)
    save("disclaimer", im)

    # 第1章 脳10%
    im, d = canvas("myth"); title(d, "1つ目　脳は10%しか使っていない？")
    brain(d, 560, 520, 190)
    rr(d, (200, 760, 920, 830), 20, fill=(70, 70, 90)); rr(d, (200, 760, 272, 830), 20, fill=YEL)
    T(d, 236, 870, "10%", 40, YEL); T(d, 600, 795, "残り90%は眠っている？", 34, WHITE)
    myth_card(d, "脳は10%しか使っていない", x=1340, y=560, w=860, h=300)
    save("c1_myth", im)
    im, d = canvas("base"); title(d, "ニューロミス＝脳に関する誤解")
    brain(d, 480, 560, 200); T(d, 480, 830, "古典的なニューロミスの一つ", 40, YEL)
    rr(d, (900, 360, 1640, 760), 36, fill=(30, 34, 64), outline=CYAN, w=4)
    T(d, 1270, 430, "2017年の調査研究", 50, CYAN); para(d, 1270, 600, "一般の人でも信じている人が少なくない", 48, 640)
    note(d, "※イラストは模式図")
    save("c1_neuro", im)
    im, d = canvas("fact"); fact_card(d, "「眠っている90%」は支持されていない", "脳の10%しか使っていない、はニューロミスの代表例")
    save("c1_fact", im)
    im, d = canvas("src"); src_card(d, ["Macdonald, K. et al. (2017)", "Dispelling the Myth: Training in Education or Neuroscience Decreases", "but Does Not Eliminate Beliefs in Neuromyths. Frontiers in Psychology, 8:1314"])
    save("c1_src", im)

    # 第2章 舌の地図
    im, d = canvas("myth"); title(d, "2つ目　舌には味の地図がある？")
    tongue(d, 560, 560, 1.0, zones=True); myth_card(d, "舌の先は甘い、奥は苦い", x=1340, y=560, w=860, h=300)
    note(d, "※学校で習った「味の地図」（誤り）を描いたもの")
    save("c2_myth", im)
    im, d = canvas("base"); title(d, "地図ができるまで")
    for i, (yr, head, body, col) in enumerate([("1901年", "ドイツの研究", "場所ごとの感じやすさ（しきい値）に小さな差", CYAN), ("1940年代", "グラフの描き直し", "差が誇張され「専用の区域」の地図に", RED)]):
        x = 560 + i * 800; rr(d, (x - 340, 340, x + 340, 820), 36, fill=(30, 34, 64), outline=col, w=5)
        T(d, x, 410, yr, 64, col); T(d, x, 500, head, 48, WHITE); para(d, x, 660, body, 40, 600, GREY)
    arrow(d, 920, 580, 1040, 580, YEL, 12, 40)
    save("c2_hist", im)
    im, d = canvas("fact"); title(d, "受容体は舌全体にある", col=GREEN)
    tongue(d, 560, 560, 1.0, dots=True)
    rr(d, (960, 380, 1700, 780), 36, fill=(236, 252, 242), outline=GREEN, w=6)
    for i, (lab, col) in enumerate([("甘い", (255, 210, 90)), ("塩辛い", (110, 210, 110)), ("酸っぱい", (120, 180, 255)), ("苦い", (180, 130, 255))]):
        y = 450 + i * 80; ell(d, (1020, y - 22, 1064, y + 22), fill=col); T(d, 1090, y, lab, 44, (20, 60, 40), anchor="lm")
    T(d, 1330, 740, "専用の区域はない", 44, (16, 90, 50))
    note(d, "※イラストは模式図")
    save("c2_fact", im)
    im, d = canvas("src"); src_card(d, ["Munger, S. D. (2017). Smithsonian Magazine", "The Taste Map of the Tongue You Learned in School Is All Wrong", "（味覚研究者による解説）"])
    save("c2_src", im)

    # 第3章 剃ると濃くなる
    im, d = canvas("myth"); title(d, "3つ目　剃ると毛が濃くなる？")
    rr(d, (220, 340, 840, 820), 40, fill=(240, 200, 175))
    for i in range(7): hair(d, 300 + i * 80, 470 - (i % 3) * 30, 720, blunt=True)
    rr(d, (220, 720, 840, 820), 20, fill=(225, 180, 155)); myth_card(d, "剃ると次の毛が濃くなる", x=1340, y=580, w=860, h=300)
    save("c3_myth", im)
    im, d = canvas("fact"); fact_card(d, "太さ・色・生える速さは変わらない", "メイヨー・クリニックの回答", y=560)
    save("c3_fact", im)
    im, d = canvas("base"); title(d, "変わるのは「先の形」だけ")
    for i, (lab, blunt, col) in enumerate([("剃る前", False, CYAN), ("剃ったあと", True, YEL)]):
        x = 560 + i * 800; rr(d, (x - 300, 330, x + 300, 840), 36, fill=(240, 200, 175))
        hair(d, x, 400, 760, blunt=blunt, w=60); rr(d, (x - 300, 760, x + 300, 840), 20, fill=(225, 180, 155)); T(d, x, 880, lab, 46, col)
    arrow(d, 900, 580, 1020, 580, YEL, 12, 40); T(d, 1360, 440, "先が平ら", 46, (60, 30, 20))
    note(d, "※イラストは模式図")
    save("c3_tip", im)
    im, d = canvas("src"); src_card(d, ["Mayo Clinic Staff", "Shaving hair: Does shaved hair grow back thicker?", "（メイヨー・クリニック公式FAQ）"])
    save("c3_src", im)

    # 第4章 5秒ルール
    im, d = canvas("myth"); title(d, "4つ目　5秒以内なら安全？")
    rr(d, (160, 700, 900, 760), 10, fill=(150, 110, 80)); gummy(d, 420, 600, 0.9); watermelon(d, 680, 640, 0.8)
    T(d, 530, 400, "5", 200, YEL, sw=8); T(d, 660, 430, "秒", 80, YEL, sw=5)
    myth_card(d, "5秒以内に拾えば安全", x=1340, y=560, w=860, h=300)
    save("c4_myth", im)
    im, d = canvas("base"); title(d, "ラトガース大学の実験")
    for i, (big, lab, col) in enumerate([("4種類", "表面", CYAN), ("4種類", "食品", ORANGE), ("いろいろ", "接触時間", PINK)]):
        x = 380 + i * 520; rr(d, (x - 220, 360, x + 220, 640), 36, fill=(30, 34, 64), outline=col, w=5); T(d, x, 450, lab, 46, WHITE); T(d, x, 560, big, 70, col)
    T(d, 960, 760, "合計 2,560回の測定", 74, YEL, sw=4)
    save("c4_exp", im)
    im, d = canvas("base"); title(d, "1秒未満でも移ることがある")
    rr(d, (220, 360, 900, 820), 36, fill=(30, 34, 64), outline=RED, w=5); watermelon(d, 560, 560, 1.2); T(d, 560, 740, "スイカ：最も多い", 50, PINK)
    rr(d, (1020, 360, 1700, 820), 36, fill=(30, 34, 64), outline=GREEN, w=5); gummy(d, 1360, 560, 1.0); T(d, 1360, 740, "グミ：最も少ない", 50, GREEN)
    T(d, 960, 300, "水分の多い食品ほど移りやすい", 40, GREY)
    note(d, "※イラストは模式図")
    save("c4_res", im)
    im, d = canvas("fact"); fact_card(d, "「5秒なら安全」という境目はない", "長く置くほど移る量が増える傾向。研究者は「大幅な単純化」と表現")
    save("c4_fact", im)
    im, d = canvas("src"); src_card(d, ["Miranda, R. C. & Schaffner, D. W. (2016)", "Applied and Environmental Microbiology, 82(21), 6490-6496", "ラトガース大学の発表"])
    save("c4_src", im)

    # 第5章 ニンジン
    im, d = canvas("myth"); title(d, "5つ目　ニンジンで暗闇でも見える？")
    carrot(d, 420, 600, 1.0); eye(d, 720, 560, 0.8, dark=True)
    myth_card(d, "ニンジンで暗闇でもよく見える", x=1340, y=560, w=860, h=300, label="半分ウソ？")
    save("c5_myth", im)
    im, d = canvas("base"); title(d, "ニンジン → βカロテン → ビタミンA")
    carrot(d, 300, 600, 0.8)
    for i, (lab, col) in enumerate([("βカロテン", ORANGE), ("ビタミンA", YEL)]):
        x = 760 + i * 440; rr(d, (x - 180, 500, x + 180, 640), 36, fill=(40, 34, 60), outline=col, w=5); T(d, x, 570, lab, 48, col)
    arrow(d, 430, 570, 560, 570); arrow(d, 960, 570, 1060, 570); arrow(d, 1400, 570, 1500, 570)
    eye(d, 1680, 570, 0.6); T(d, 1680, 690, "暗い場所で", 34, WHITE); T(d, 1680, 735, "見る働きを支える", 34, WHITE)
    save("c5_chain", im)
    im, d = canvas("fact"); fact_card(d, "超人的な夜間視力にはならない", "十分な量を取ることが、目の健康を支える（不足を補う意味で大事）")
    save("c5_fact", im)
    im, d = canvas("src"); src_card(d, ["Harvard T.H. Chan School of Public Health", "Vitamin A - The Nutrition Source", "（ハーバード大学公衆衛生大学院）"])
    save("c5_src", im)

    # 第6章 寒いと風邪
    im, d = canvas("myth"); title(d, "6つ目　寒いと風邪をひく？")
    snowflake(d, 520, 580, 200); myth_card(d, "寒い場所にいたから風邪をひいた", x=1340, y=560, w=860, h=300)
    save("c6_myth", im)
    im, d = canvas("base"); title(d, "風邪はウイルスによる感染症")
    virus(d, 620, 580, 150); T(d, 620, 820, "ライノウイルス", 50, GREEN)
    rr(d, (1000, 430, 1660, 730), 36, fill=(30, 34, 64), outline=GREEN, w=5); para(d, 1330, 580, "風邪の原因で最も多いのはライノウイルス", 46, 580)
    note(d, "※イラストは模式図")
    save("c6_virus", im)
    im, d = canvas("base"); title(d, "温度で変わる「守る力」", "マウスの気道の細胞を使った実験")
    for i, (lab, vcol, shield, n, col) in enumerate([("鼻腔に近い温度", (120, 220, 120), 0.35, 5, CYAN), ("体温に近い温度", (120, 220, 120), 1.0, 1, ORANGE)]):
        x = 560 + i * 800; rr(d, (x - 330, 370, x + 330, 840), 36, fill=(30, 34, 64), outline=col, w=5); T(d, x, 430, lab, 46, col)
        for k in range(n): virus(d, x - 160 + (k % 3) * 160, 530 + (k // 3) * 110, 34)
        T(d, x, 720, "抗ウイルス防御", 34, WHITE); rr(d, (x - 260, 755, x - 260 + 520 * shield, 800), 20, fill=(90, 160, 255))
    T(d, 560, 640 + 160, "", 10)
    save("c6_temp", im)
    im, d = canvas("fact"); fact_card(d, "寒さは「きっかけや条件」", "風邪そのものの原因はウイルス")
    save("c6_fact", im)
    im, d = canvas("src"); src_card(d, ["Foxman, E. F. et al. (2015)", "Temperature-dependent innate defense against the common cold virus", "PNAS（イェール大学のチーム）"])
    save("c6_src", im)

    # 第7章 水8杯
    im, d = canvas("myth"); title(d, "7つ目　水は1日8杯飲まないといけない？")
    for i in range(8): glass(d, 200 + (i % 4) * 150, 470 + (i // 4) * 220, 0.9)
    myth_card(d, "水は1日グラス8杯", x=1340, y=560, w=860, h=300)
    save("c7_myth", im)
    im, d = canvas("base"); title(d, "2002年　ヴァルティンの調査")
    T(d, 560, 560, "8×8", 220, WHITE, sw=8); xmark(d, 560, 560, 150)
    rr(d, (1000, 400, 1680, 740), 36, fill=(30, 34, 64), outline=CYAN, w=5); para(d, 1340, 570, "健康な成人に必須とする科学的研究は見つからなかった", 46, 600)
    save("c7_valtin", im)
    im, d = canvas("base"); title(d, "1945年の栄養勧告の読み違い？", "そういう説がある")
    rr(d, (220, 380, 860, 800), 36, fill=(30, 34, 64), outline=GREEN, w=5); T(d, 540, 440, "勧告", 48, GREEN)
    glass(d, 430, 600, 1.0); T(d, 540, 600, "＋", 70, WHITE); rr(d, (590, 540, 760, 660), 30, fill=(240, 190, 120)); T(d, 675, 600, "食事", 40, NAVY)
    T(d, 540, 740, "食事の水分も含めた話", 38, WHITE)
    arrow(d, 900, 590, 1020, 590)
    rr(d, (1060, 380, 1700, 800), 36, fill=(30, 34, 64), outline=RED, w=5); T(d, 1380, 440, "広まった形", 48, RED)
    glass(d, 1380, 600, 1.0); T(d, 1380, 740, "飲み水だけの量に", 38, WHITE)
    save("c7_1945", im)
    im, d = canvas("fact"); fact_card(d, "「全員が毎日きっちり8杯」に強い根拠はない", "必要な水分は、運動や暑さ、体調によって変わる")
    save("c7_fact", im)
    im, d = canvas("src"); src_card(d, ["Valtin, H. (2002)", "\"Drink at least eight glasses of water a day.\" Really?", "American Journal of Physiology, 283(5), R993-R1004"])
    save("c7_src", im)

    # 第8章 死後の髪と爪
    im, d = canvas("myth"); title(d, "8つ目　死後も髪と爪は伸び続ける？")
    finger(d, 520, 480, 1.0); myth_card(d, "死んだあとも髪と爪は伸びる", x=1340, y=560, w=860, h=300)
    save("c8_myth", im)
    im, d = canvas("base"); title(d, "伸びるには「生きた体の働き」が必要")
    for i, (lab, col) in enumerate([("生きた細胞の働き", CYAN), ("ホルモンの複雑な調整", PINK)]):
        x = 560 + i * 800; rr(d, (x - 330, 400, x + 330, 640), 36, fill=(30, 34, 64), outline=col, w=5); T(d, x, 520, lab, 48, col)
    T(d, 960, 520, "＋", 80, WHITE); T(d, 960, 760, "死とともに止まる", 60, YEL, sw=3)
    save("c8_hormone", im)
    im, d = canvas("base"); title(d, "周りの皮膚が縮むと「伸びたように見える」")
    finger(d, 560, 420, 0.95, retract=0.0); T(d, 560, 860, "もとの状態", 44, CYAN)
    arrow(d, 860, 600, 1000, 600)
    finger(d, 1340, 420, 0.95, retract=1.0); T(d, 1340, 860, "皮膚が乾いて縮む", 44, YEL)
    note(d, "※イラストは模式図")
    save("c8_skin", im)
    im, d = canvas("fact"); fact_card(d, "伸びているのではなく、周りが縮んでいる", "いわば目の錯覚")
    save("c8_fact", im)
    im, d = canvas("src"); src_card(d, ["Vreeman, R. C. & Carroll, A. E. (2007)", "Medical myths", "BMJ, 335, 1288-1289"])
    save("c8_src", im)

    # 第9章 右脳・左脳
    im, d = canvas("myth"); title(d, "9つ目　右脳タイプ・左脳タイプ？")
    for i, (lab, col) in enumerate([("左脳タイプ", BLUE), ("右脳タイプ", PINK)]):
        x = 360 + i * 420; brain(d, x, 560, 150, col=col); T(d, x, 790, lab, 46, col)
    myth_card(d, "人は右脳型か左脳型に分かれる", x=1380, y=560, w=800, h=300)
    save("c9_myth", im)
    im, d = canvas("base"); title(d, "左右で得意な働きが違うのは事実")
    brain(d, 700, 560, 220, col=(200, 200, 230))
    T(d, 1280, 470, "たとえば言語は", 48, WHITE); T(d, 1280, 560, "多くの人で左半球に寄っている", 48, YEL)
    note(d, "※イラストは模式図")
    save("c9_lat", im)
    im, d = canvas("base"); title(d, "2013年　ユタ大学の研究", "1,011人の脳の安静時fMRIを解析")
    rr(d, (220, 380, 900, 800), 36, fill=(30, 34, 64), outline=GREEN, w=5); check(d, 560, 520, 60); para(d, 560, 690, "左右に寄ったネットワークの拠点は見つかった", 40, 600)
    rr(d, (1020, 380, 1700, 800), 36, fill=(30, 34, 64), outline=RED, w=5); xmark(d, 1360, 520, 55); para(d, 1360, 690, "脳全体で左寄り・右寄りの人のタイプは支持されず", 40, 600)
    save("c9_study", im)
    im, d = canvas("fact"); fact_card(d, "人を2タイプに分ける根拠はない", "部分ごとの分業はある（この研究の結論）")
    save("c9_fact", im)
    im, d = canvas("src"); src_card(d, ["Nielsen, J. A. et al. (2013)", "An Evaluation of the Left-Brain vs. Right-Brain Hypothesis", "with Resting State Functional Connectivity MRI. PLOS ONE, 8(8), e71275"])
    save("c9_src", im)

    # まとめ（右側は大きいマスコット用に空ける）
    im, d = canvas("myth"); T(d, 700, 215, "いくつ信じてた？", 64, YEL, sw=3)
    for i, s in enumerate(items):
        y = 300 + i * 66; rr(d, (180, y, 1240, y + 56), 20, fill=(40, 26, 50)); T(d, 222, y + 28, str(i + 1), 36, YEL); T(d, 262, y + 28, s, 34, WHITE, anchor="lm"); xmark(d, 1200, y + 28, 16, RED, 7)
    save("summary", im)
    im, d = canvas("base"); title(d, "大事なのは、出典を確認すること")
    rr(d, (360, 380, 1560, 760), 40, fill=(30, 34, 64), outline=YEL, w=5)
    T(d, 960, 470, "一番驚いた番号は？", 64, WHITE); T(d, 960, 600, "コメントで教えてください", 54, YEL)
    save("point", im)
    im, d = canvas("src"); pill(d, 700, 260, "次回予告", 44)
    T(d, 700, 400, "心理学のなぜ？", 104, YEL, sw=6); T(d, 700, 540, "長尺版", 80, WHITE, sw=5)
    T(d, 700, 660, "スポットライト効果・真実錯覚効果 など", 40, GREY)
    rr(d, (330, 750, 1070, 850), 50, fill=RED); T(d, 700, 800, "チャンネル登録で次回も", 46, WHITE)
    save("next", im)
    for k, v in OUT.items(): v.save(f"{WORK}/diag/{k}.png")
    return list(OUT)

def loop_bg(N=480):
    """章カード用：ゆっくり動く光の玉（20秒ループ）"""
    os.makedirs(f"{WORK}/loops", exist_ok=True); base = down(bg("myth"))
    p = subprocess.Popen(f"ffmpeg -y -loglevel error -f rawvideo -pix_fmt rgb24 -s {W}x{H} -r 24 -i - -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p {WORK}/loops/bg.mp4".split(), stdin=subprocess.PIPE)
    rng = np.random.default_rng(3); pts = rng.random((14, 4))
    for f in range(N):
        t = f / N; im = base.copy(); ov = Image.new("RGBA", (W, H), (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
        for x, y, r, ph in pts:
            cx = (x + 0.04 * math.sin(2 * math.pi * (t + ph))) * W; cy = (y + 0.05 * math.cos(2 * math.pi * (t + ph))) * H; R = 40 + 120 * r
            od.ellipse([cx - R, cy - R, cx + R, cy + R], fill=(255, 214, 70, 22))
        im.paste(ov, (0, 0), ov); p.stdin.write(np.asarray(im.convert("RGB")).tobytes())
    p.stdin.close(); p.wait()

# 冒頭カードとサムネの1行目。「9割」は出典に無い数字なので、--hook で差し替えられる（台本の確認事項 2026-12-18 20:50）
HOOK = os.environ.get("BODY_HOOK", "9割が信じてる")

def thumbnail():
    im, d = canvas("myth")
    T(d, 620, 260, HOOK, 130, WHITE, sw=10); T(d, 640, 520, "体のウソ", 250, YEL, sw=14)
    brain(d, 420, 830, 120); tongue(d, 820, 840, 0.42, zones=True); xmark(d, 420, 830, 100); xmark(d, 820, 840, 100)
    im = im.resize((1280, 720), Image.LANCZOS)
    if mascot.available(): mascot.paste(im, "surprise", 620, right=0, bottom=720, trim=True)
    im.save(f"{WORK}/thumb.png")

if __name__ == "__main__":
    a = sys.argv[1] if len(sys.argv) > 1 else "diag"
    if a == "diag": print(diagrams())
    elif a == "loops": loop_bg()
    elif a == "thumb": thumbnail()
