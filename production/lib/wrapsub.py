from PIL import ImageFont
_FONTS = {}
MAXW = 1480
SIZE = 58
def configure(maxw, size):
    global MAXW, SIZE; MAXW, SIZE = maxw, size
PUNCT = "、。？！」"
def w(s):
    f = _FONTS.get(SIZE) or _FONTS.setdefault(SIZE, ImageFont.truetype("/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc", SIZE, index=0))
    return f.getlength(s)
def _kind(c):
    if c.isdigit() or c in ".,%": return "d"
    if "゠" <= c <= "ヿ": return "k"
    if c.isascii() and c.isalpha(): return "a"
    return "o"
def _breaks(s):
    """candidate split points with a penalty (lower is better)"""
    out = []
    for i in range(3, len(s) - 2):
        p = 0 if s[i - 1] in PUNCT else (3 if _kind(s[i - 1]) == "o" and _kind(s[i]) != _kind(s[i - 1]) else 8)
        if _kind(s[i - 1]) == _kind(s[i]) and _kind(s[i]) in "dka": p = 50
        if s[i] in PUNCT: p = 50
        out.append((p, i))
    return out
def two_lines(s):
    if w(s) <= MAXW: return s
    best = None
    for p, i in _breaks(s):
        a, b = s[:i], s[i:]
        if w(a) <= MAXW and w(b) <= MAXW:
            sc = p * 200 + abs(w(a) - w(b))
            if best is None or sc < best[0]: best = (sc, a, b)
    return None if best is None else best[1] + "\\N" + best[2]
def pages(s):
    """split narration text into 1-2 line subtitle pages"""
    t = two_lines(s)
    if t is not None: return [t]
    # split into two pages at the sentence/clause break nearest the middle
    best = None
    for p, i in _breaks(s):
        if p > 0: continue
        sc = abs(w(s[:i]) - w(s[i:]))
        if best is None or sc < best[0]: best = (sc, i)
    i = best[1] if best else len(s) // 2
    return pages(s[:i]) + pages(s[i:])
