"""長尺 v2 のサムネイル 3 案（1280×720）。背景＝3D の場面（Clip3D の thumbA/B/C）、なべちゃんこ＝3D の驚き顔の切り抜き。
文字は大きく短く（タイトルとは別の言葉）。脳・舌・食べ物のうち 2 つまで。
  python3 thumbs_v2.py <背景の静止画フォルダ> <出力フォルダ>"""
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
BG, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
FONT = "/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc"
NABE = os.path.join(os.path.dirname(__file__), "..", "remotion", "public", "nabe3d_surprise.png")
def font(sz): return ImageFont.truetype(FONT, sz, index=0)  # index 0 = JP
def text_block(im, lines, x, y, fill, stroke="#ffffff", shadow="#1a1a1a", maxw=640):
    d = ImageDraw.Draw(im)
    for ln, sz, col in lines:
        f = font(sz)
        while d.textlength(ln, font=f) > maxw and sz > 60: sz -= 6; f = font(sz)
        w = d.textlength(ln, font=f); xx = x + (maxw - w) / 2
        sh = Image.new("RGBA", im.size, (0, 0, 0, 0)); ds = ImageDraw.Draw(sh)
        ds.text((xx + 10, y + 12), ln, font=f, fill=shadow, stroke_width=26, stroke_fill=shadow); sh = sh.filter(ImageFilter.GaussianBlur(4)); im.alpha_composite(sh)
        d = ImageDraw.Draw(im); d.text((xx, y), ln, font=f, fill=col or fill, stroke_width=22, stroke_fill=stroke)
        d.text((xx, y), ln, font=f, fill=col or fill, stroke_width=0)
        y += int(sz * 1.08)
    return y
SPEC = {
 "A": ("thumbA_1.0.jpg", [("全部ウソ！？", 196, "#D3263A")]),
 "B": ("thumbB_1.0.jpg", [("信じてた？", 200, "#E36414")]),
 "C": ("thumbC_1.0.jpg", [("9個中いくつ？", 180, "#5E3FC8")]),
}
nabe = Image.open(NABE).convert("RGBA")
for key, (bgf, lines) in SPEC.items():
    bg = Image.open(os.path.join(BG, bgf)).convert("RGB").resize((1280, 720), Image.LANCZOS)
    # 背景を左へ寄せる（物を左半分に）
    canvas = Image.new("RGBA", (1280, 720)); canvas.paste(bg.crop((0, 0, 1280, 8)).resize((1280, 90)), (0, 0)); canvas.paste(bg.crop((40, 0, 1280, 640)), (0, 80))
    canvas.paste(bg.crop((1240, 0, 1280, 640)), (1240, 80))
    # なべちゃんこ（白いふちどり＋影）
    h = 500; n = nabe.resize((int(nabe.width * h / nabe.height), h), Image.LANCZOS)
    a = n.getchannel("A"); rim = a.filter(ImageFilter.MaxFilter(15)); white = Image.new("RGBA", n.size, (255, 255, 255, 255)); white.putalpha(rim)
    shadow = Image.new("RGBA", n.size, (0, 0, 0, 0)); shadow.putalpha(rim.point(lambda v: v * 0.45)); shadow = shadow.filter(ImageFilter.GaussianBlur(10))
    nx, ny = 1280 - n.width + 20, 720 - h + 40
    canvas.alpha_composite(shadow, (nx + 12, ny + 14)); canvas.alpha_composite(white, (nx, ny)); canvas.alpha_composite(n, (nx, ny))
    total = sum(int(sz * 1.08) for _, sz, _ in lines)
    text_block(canvas, lines, 30, 8, "#D3263A", maxw=1220)
    canvas.convert("RGB").save(os.path.join(OUT, f"thumb_{key}.png"))
    canvas.convert("RGB").resize((320, 180), Image.LANCZOS).save(os.path.join(OUT, f"thumb_{key}_small.png"))
print("ok")
