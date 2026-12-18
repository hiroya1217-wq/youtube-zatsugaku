"""3D場面Shorts（Remotion＋Three.js）の組み立て。1080x1920, 30fps。
流れ: VOICEVOX でナレーション → BGM・効果音を足す（shortform.make_mix）→ 字幕のページ分け（wrapsub）
     → props.json を書いて Remotion で無音の動画を書き出す（production/remotion/render.mjs）→ 音声を重ねて音量をそろえる。
3D場面そのものは production/remotion/src/scenes/ に書き、scenes/index.ts に登録する。
なべちゃんこは assets/mascot/ の2D PNGをそのまま重ねる（右下に常駐、上下に揺れる）。

lines: [(vis, 字幕[, 読み上げ[, 行のあとの間（秒）]])]。vis は3D場面側で時間の目印（cue）として使う。
mascot: 行 → 表情（normal/surprise/think/quiz/joy/trouble）を返す関数
telops: [(vis, 文字, 行の開始からのずれ秒, 表示秒[, 文字の大きさ[, y[, 色]]])]　字幕の「|」は改行位置の指定　next_text: 最後の行で出す次回予告の帯
"""
import os, json, shutil, subprocess
from PIL import Image
from . import wrapsub
from .voicevox import synth
from .shortform import make_mix
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
REMOTION = os.path.join(ROOT, "production", "remotion")
NASA = os.environ.get("NASA_TEXTURES", os.path.join(ROOT, "assets", "nasa", "Images and Textures"))
TEXTURES = {"venus": "Venus/Venus.jpg", "mars": "Mars/Mars.jpg",
            "jupiter": "Jupiter/Jupiter.jpg", "neptune": "Neptune/Neptune.jpg", "saturn": "Saturn/Saturn.jpg"}

def prepare_public(textures=()):
    """Remotion の public/ にマスコットと必要なテクスチャ（2048px に縮小）を置く。どちらもリポジトリにはコミットしない。"""
    pub = os.path.join(REMOTION, "public"); os.makedirs(f"{pub}/mascot", exist_ok=True); os.makedirs(f"{pub}/textures", exist_ok=True)
    for f in os.listdir(os.path.join(ROOT, "assets", "mascot")):
        if f.endswith(".png"): shutil.copy(os.path.join(ROOT, "assets", "mascot", f), f"{pub}/mascot/{f}")
    from . import textures as tx
    for k in textures:
        dst = f"{pub}/textures/{k}.jpg"
        if k in ("earth", "moon", "sun"):  # 球に巻く地図は自作（NASA の Earth (B)／Moon は写真で地図ではない）
            getattr(tx, k)(dst); continue
        if not os.path.exists(dst):
            im = Image.open(os.path.join(NASA, TEXTURES[k])).convert("RGB"); im.thumbnail((2048, 1024), Image.LANCZOS); im.save(dst, quality=90)

def timeline(work, lines, speed=1.0, gap=0.3, tail=0.9):
    # 字幕の「|」は改行の指定。読み上げからは外す
    lines = [(l[0], l[1], (l[2] if len(l) > 2 and l[2] else l[1]).replace("|", ""), *(l[3:] if len(l) > 3 else ())) for l in lines]
    tl = synth([("main", "", lines)], work, cards=False, gap=gap, seggap=tail, speed=speed)
    make_mix(work, tl); return tl

def props(work, tl, scene, series, credit, mascot=None, telops=(), next_text=None, notes=()):
    wrapsub.configure(940, 64)
    L = []
    for e in tl:
        if "|" in e["text"]:  # 改行を手で指定した行：2行ずつ1ページ
            parts = e["text"].split("|"); pg = ["\\N".join(parts[i:i + 2]) for i in range(0, len(parts), 2)]
        else: pg = wrapsub.pages(e["text"])
        tot = sum(len(x) for x in pg); t0 = e["t0"]; span = e["t1"] - 0.05 - e["t0"]; pages = []
        for x in pg: t1 = t0 + span * len(x) / tot; pages.append(dict(t0=t0, t1=t1, text=x)); t0 = t1
        for x in pg:  # 字幕1行が長すぎると文字が小さくなる。15字（全角）を超えたら知らせる
            for row in x.split("\\N"):
                wd = sum(0.56 if ord(ch) < 256 else 1 for ch in row)
                if wd > 15.2: print(f"[字幕] 1行が長い（{wd:.1f}字）: {row}")
        L.append(dict(vis=e["vis"], text=e["text"].replace("|", ""), t0=e["t0"], t1=e["t1"], pages=pages))
    first = {e["vis"]: e for e in reversed(tl)}
    # mascot=False：2Dのなべちゃんこを出さない（3Dのなべちゃんこが場面の中にいるとき）
    M = [] if mascot is False else [dict(t0=e["t0"], t1=e["t1"], expr=(mascot(e) if mascot else "normal")) for e in tl]
    def tel(x):  # (vis, 文字, ずれ秒, 表示秒[, 大きさ[, y[, 色]]])。表示秒に None で、その行の終わりまで
        t0 = first[x[0]]["t0"] + x[2]; t1 = t0 + x[3] if x[3] is not None else first[x[0]]["t1"]
        d = dict(t0=t0, t1=t1, text=x[1])
        for k, i in (("size", 4), ("y", 5), ("color", 6)):
            if len(x) > i and x[i] is not None: d[k] = x[i]
        return d
    T = [tel(x) for x in telops]
    N = [dict(t0=first[v]["t0"], t1=first[v]["t1"], text=s) for v, s in notes]
    p = dict(scene=scene, duration=tl[-1]["t1"], series=series, credit=credit, lines=L, mascot=M, telops=T, notes=N)
    if next_text: p["next"] = dict(t0=tl[-1]["t0"], t1=tl[-1]["t1"], text=next_text)
    json.dump(p, open(f"{work}/props.json", "w"), ensure_ascii=False, indent=1)
    return f"{work}/props.json"

def node(*args):
    subprocess.run(["node", os.path.join(REMOTION, "render.mjs"), *args], check=True, cwd=REMOTION)

def stills(work, times):
    """確認用：指定秒の静止画を work/stills/ に書き出す（動画全体は書き出さない）"""
    node(f"{work}/props.json", f"{work}/stills", "--stills", ",".join(str(t) for t in times))

def loudnorm_filter(wav, I=-14.0, TP=-1.5, LRA=11.0):
    """2パスの loudnorm。1回目で測って、2回目に測定値を渡す（短い動画でも -14 LUFS に近づく）"""
    pre = "acompressor=threshold=-20dB:ratio=3:attack=5:release=120:makeup=2,alimiter=limit=0.7:level=false"  # ピークを抑えてから上げる
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", wav, "-af", f"{pre},loudnorm=I={I}:TP={TP}:LRA={LRA}:print_format=json", "-f", "null", "-"], capture_output=True, text=True)
    m = json.loads(r.stderr[r.stderr.rindex("{"):r.stderr.rindex("}") + 1])
    return (f"{pre},loudnorm=I={I}:TP={TP}:LRA={LRA}:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
            f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")

def mux(work, out_mp4):
    af = loudnorm_filter(f"{work}/mix.wav")
    subprocess.run(f'ffmpeg -y -loglevel error -i "{work}/video_noaudio.mp4" -i "{work}/mix.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 160k -ar 48000 -af "{af}" -shortest -movflags +faststart "{out_mp4}"', shell=True, check=True)
    return out_mp4

def render(work, out_mp4):
    node(f"{work}/props.json", f"{work}/video_noaudio.mp4")
    return mux(work, out_mp4)


def dark_frames(video, ratio=0.5):
    """書き出した動画から、前後より急に暗いフレーム（描きかけ・黒画面）を探す。番号のリストを返す"""
    r = subprocess.run(["ffmpeg", "-nostats", "-i", video, "-vf", "signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-", "-an", "-f", "null", "-"],
                       capture_output=True, text=True)
    y = [float(l.split("=")[1]) for l in r.stdout.splitlines() if "YAVG=" in l]
    bad = []
    for i, v in enumerate(y):
        nb = [y[j] for j in range(max(0, i - 3), min(len(y), i + 4)) if j != i]
        if nb and v < ratio * sorted(nb)[len(nb) // 2]: bad.append(i)
    return bad

def black_segments(video, y0=460, y1=1100):
    """3D場面の帯（y0〜y1）だけを切り出して、ffmpeg の blackdetect で黒い区間を数える（字幕やシリーズ名が残っていても見つける）"""
    r = subprocess.run(["ffmpeg", "-nostats", "-i", video, "-vf", f"crop=1080:{y1 - y0}:0:{y0},blackdetect=d=0:pic_th=0.90:pix_th=0.10", "-an", "-f", "null", "-"],
                       capture_output=True, text=True)
    segs = []
    for l in r.stderr.splitlines():
        if "black_start:" in l:
            d = dict(x.split(":") for x in l.split("] ")[-1].split() if ":" in x)
            segs.append((float(d["black_start"]), float(d["black_end"])))
    return segs

def _overlay_frames(src, frames, images, out):
    inputs = sum([["-i", p] for p in images], [])
    chain = []; last = "0:v"
    for k, n in enumerate(frames):
        o = f"v{k}"; chain.append(f"[{last}][{k + 1}:v]overlay=0:0:enable='eq(n\\,{n})'[{o}]"); last = o
    fl = out + ".filter.txt"
    with open(fl, "w") as f: f.write(";".join(chain))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, *inputs, "-filter_complex_script", fl, "-map", f"[{last}]",
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", out], check=True)

def repair_dark(work, fps=30):
    """黒画面・描きかけのフレームを直す（video_noaudio.mp4 を上書き）。
    1) 前後より急に暗いフレームを、静止画で描き直して差しかえる  2) それでも残ったら、前のフレームをそのまま保持する
    最後に blackdetect（3D場面の帯）で黒い区間が0か所かを確かめ、結果を返す"""
    src = f"{work}/video_noaudio.mp4"; bad = dark_frames(src); rep = f"{work}/repair"; os.makedirs(rep, exist_ok=True)
    print(f"[黒画面チェック] 見つかったフレーム: {len(bad)}")
    if bad:
        times = [f"{n / fps:.6f}" for n in bad]
        node(f"{work}/props.json", rep, "--stills", ",".join(times))
        _overlay_frames(src, bad, [f"{rep}/still_{x}.jpg" for x in times], f"{work}/video_fixed.mp4"); os.replace(f"{work}/video_fixed.mp4", src)
    left = dark_frames(src)
    for _ in range(3):
        if not left: break
        print(f"[黒画面チェック] 描き直しても残ったフレーム {left} → 前のフレームを保持")
        imgs = []
        for n in left:
            pth = f"{rep}/hold_{n}.png"
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-vf", f"select=eq(n\\,{max(0, n - 1)})", "-frames:v", "1", pth], check=True); imgs.append(pth)
        _overlay_frames(src, left, imgs, f"{work}/video_fixed.mp4"); os.replace(f"{work}/video_fixed.mp4", src)
        left = dark_frames(src)
    segs = black_segments(src)
    res = dict(found=len(bad), left_relative=len(left), black_segments=len(segs), segments=segs[:10])
    json.dump(res, open(f"{work}/blackcheck.json", "w"), ensure_ascii=False)
    print(f"[黒画面チェック] 直したあと：急に暗いフレーム {len(left)}、黒い区間（blackdetect）{len(segs)} か所")
    return res
