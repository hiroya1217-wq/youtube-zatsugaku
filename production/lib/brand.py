"""縦型Shortsの統一テンプレート（channel/immediate-changes.md P0-2/P0-3）。
- 上部にシリーズ名の帯（全Shorts共通の位置・色）
- 冒頭テロップは黄色の極太文字・黒フチ（10字前後）
- 最後に次回予告の帯"""
from PIL import ImageDraw
from .common import F
YEL = (255, 214, 70); NAVY = (14, 22, 52); WHITE = (250, 250, 250)
def series_band(d, series, W=1080, y=150):
    f = F(40); w = d.textlength(series, font=f) + 70
    d.rounded_rectangle(((W - w) / 2, y - 36, (W + w) / 2, y + 36), 36, fill=YEL)
    d.text((W / 2, y), series, font=f, fill=NAVY, anchor="mm")
def telop(d, x, y, s, size=110, fill=YEL, sw=12):
    d.text((x, y), s, font=F(size), fill=fill, anchor="mm", stroke_width=sw, stroke_fill=(0, 0, 0))
def next_band(d, text, W=1080, y=1330):
    d.rounded_rectangle((90, y - 50, W - 90, y + 50), 24, fill=NAVY, outline=YEL, width=4)
    d.text((W / 2, y), text, font=F(46), fill=WHITE, anchor="mm")
