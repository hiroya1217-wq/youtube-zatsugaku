# 動画生成パイプライン

台本（`scripts/`）の内容を、ナレーション付きの動画に書き出すコードです。出力先は `production/output/`（`.gitignore` 対象）。

## 必要なもの

- Python 3.10以上、`numpy`、`Pillow`、`ffmpeg`（libass付き）、Noto Sans CJK フォント
- VOICEVOX CORE 0.16（Python版 `voicevox_core`）と、次の3つを置いたフォルダ。場所は環境変数 `VOICEVOX_DIR` で指定する
  - `voicevox_onnxruntime-linux-x64-1.17.3/`
  - `open_jtalk_dic_utf_8-1.11/`
  - `15.vvm`（青山龍星、style id 13）
- NASA 3D Resources のテクスチャ（パブリックドメイン）と Natural Earth の地図データ（パブリックドメイン）：`production/fetch_assets.sh` で `assets/nasa/`・`assets/naturalearth/` に取得する（コミットしない）
- マスコット立ち絵：`assets/mascot/mascot_*.png`（なべちゃんこ6表情・透過PNG、リポジトリに同梱）。再生成せず、そのまま使い回す

## 構成

| パス | 役割 |
|---|---|
| `lib/voicevox.py` | 台本のセリフを VOICEVOX:青山龍星 で合成し、`voice.wav` と `timeline.json` を作る |
| `lib/longform.py` | 長尺（1920×1080）の組み立て。自転ループ・図解のショット連結、字幕（ASS）、BGM、最終書き出し |
| `lib/shortform.py` | Shorts（1080×1920）の組み立て。場面ごとの描画関数からフレームを作り、字幕とBGMを付ける |
| `lib/brand.py` | Shortsの統一テンプレート（上部のシリーズ名の帯、冒頭テロップ、次回予告の帯） |
| `lib/wrapsub.py` | 日本語字幕の改行（最大2行。長い文は時間で2枚に分ける） |
| `lib/common.py` | 星空、球体（惑星）の描画、フォントなどの共通部品 |
| `lib/mascot.py` | なべちゃんこの配置。動画は右下に小さく常駐（上下にゆっくり揺れる、周期2秒）、導入・章カード・まとめは大きく。サムネは `paste()` で右側に置く |
| `YYYY-MM-DD_<名前>/` | 動画ごとのセリフ割り（台本から転記）・図解・生成スクリプト |

## 実行例

```bash
./production/fetch_assets.sh
export VOICEVOX_DIR=/path/to/voicevox
python3 production/2026-12-16_illusion_short/make.py
python3 production/2026-12-17_influenza_short/make.py
python3 production/2026-12-17_mercury_short/make.py
python3 production/2026-12-18_bering_short/make.py
python3 production/2026-12-18_venus/make.py
python3 production/2026-12-19_burp_short/make.py
python3 production/2026-12-22_animal_hearts/make.py   # 長尺。output/2026-12-22_animal_hearts/thumb.png にサムネも書き出す
```

## 生成のルール（CLAUDE.md より）

- ステータスが `ready` の台本だけ生成する
- 台本の出典に書かれていない主張は動画に入れない。外した文は台本の「確認事項」と「生成記録」に残し、台本の本文は勝手に直さない
- 画面と概要欄に「VOICEVOX:青山龍星」のクレジットを入れる。NASA画像を使ったら「画像：NASA」も入れる
- 自作のイメージ図には、画面に「※イメージ図」と表示する
- 2026-12-22 生成分から、なべちゃんこを入れる（右下常駐＋上下の揺れ、サムネは右側）。長尺は `longform.build(..., mascot_plan=..., card_pos=...)`、右下（1920×1080で x>1680, y>780）は図解に何も置かない
- 投稿は自動で行わない

## 量産型に見せないためのルール

[`ORIGINALITY.md`](ORIGINALITY.md)：固定するのはシリーズの約束まで。各回の問い・3Dの見せ場・出典・前回と変えた点を台本に残す。

## 3D場面Shorts（Remotion＋Three.js）

作り方・型・画面の安全域は [`3D_SHORTS.md`](3D_SHORTS.md) にまとめた。

説明対象だけを3Dで動かし、なべちゃんこ・字幕・シリーズ名は2Dで重ねるShortsのテンプレート（2026-12-17〜）。

| 場所 | 中身 |
|---|---|
| `remotion/src/Short3D.tsx` | 1080×1920・30fps の枠。3D場面の上に、シリーズ名の帯（上部に常時）、テロップ、字幕、なべちゃんこ（右下・上下に揺れる）、次回予告の帯、クレジットを重ねる。画面の安全域は `LAYOUT` で一括管理 |
| `remotion/src/scenes/` | 3D場面。1本ごとに `<名前>.tsx` を作り、`scenes/index.ts` に登録する。`Scene`（3D）と `Overlay`（3D座標に合わせた2Dラベル）を書く。カメラは時間の関数にして、3Dとラベルで同じものを使う（`common.tsx` の `project()`） |
| `remotion/render.mjs` | 書き出し。`node render.mjs props.json out.mp4`（無音の動画）／`--stills 1.0,5.5`（指定秒の静止画だけ） |
| `lib/short3d.py` | Python 側：VOICEVOX → BGM・効果音（`shortform.make_mix`）→ 字幕のページ分け → `props.json` → Remotion → 音声を重ねて -14 LUFS にそろえる |
| `lib/textures.py` | 球に巻く地図（正距円筒）を自作。地球＝陸地の形は Natural Earth、月＝乱数で描いたイメージ図 |

準備（初回だけ）：

```bash
cd production/remotion && npm install     # remotion 4 / @remotion/three / three / @react-three/fiber 8 / react 18
```

実行例：

```bash
python3 production/2026-12-23_moon30_3d/make.py --stills 0.5,6.5,22   # 静止画で確認（数十秒）
python3 production/2026-12-23_moon30_3d/make.py                       # 本番の書き出し
```

- ブラウザはサンドボックスに入っている Playwright の headless shell を使い、WebGL はソフトウェア描画（`gl: swangle`）。別の環境では `REMOTION_CHROME` で場所を指定する
- 台本の行の `vis`（hook / count …）が、3D場面側の時間の目印になる。行のあとに間を入れたいときは `(vis, 字幕, 読み上げ, 間の秒)`
- NASA 3D Resources の `Earth (B)` と `Moon` は写真（正方形）で球に巻けないので、3Dでは `lib/textures.py` の自作地図を使う（画面に「※イメージ図」を出す）
- Remotion のライセンス：個人・社員3人以下の会社は無料。チャンネルが法人化・増員するときは https://www.remotion.dev/license を確認する

## 長尺 v2（3D＋解説ボード、横 1920×1080）
「体のウソ常識9選」v2 で作った長尺の作り方。台本の各章を「主張 → 本当だと思う？（予想の間）→ 答え合わせ（スタンプ＋3D）→ なぜ信じた → 出典・数字 → 信じてた数 → 次の章の予告」の順に並べる。
```
cd production/2026-12-19_body_myths_long
python3 voice_v2.py 1.06            # ナレーション（青山龍星、350〜380字/分）。timeline.json に演出（fx）も入る
python3 make_v2.py --proto 0-45     # 冒頭 0〜45 秒だけの試作（その範囲の 3D カットだけ書き出す）
python3 make_v2.py                  # 全編
python3 thumbs_v2.py <背景フォルダ> <出力フォルダ>   # サムネ 3 案
```
- 台本：`script_data_v2.py`（(映像, 字幕, 読み, 間, 演出)）。演出 = stamp（答え合わせのスタンプ）/ ask（予想の間）/ score / teaser / note
- 3D カット：`remotion/src/scenes/bodymyth3d.tsx` の kind（hook / promise / teaser / brainq / brainin / brainall / dropans …）。`make_v2.py` の `CLIP3D` で、台本の映像名（と何回目か）→ kind を決める
- 解説ボード：`remotion/src/LongV2.tsx` の BoardView。中身は `make_v2.py` の `BOARDS`（台本の文の要約だけ。数字は台本にあるものだけ）
- 上に重ねるもの（字幕・章カード1秒未満・スタンプ・予想の間・進行 n/9・信じてた数の表・予告・免責の表示）は LongV2.tsx
- 冒頭は `tighten()` で最初の行の間を詰め、「全部ウソ！？」のスタンプを声に合わせる（0〜3 秒）
- 3D カットは書き出すたびに黒フレーム（急に暗いフレーム／黒い区間）を数える
- 確認用の静止画：`node remotion/stills_multi.mjs <出力> kind:秒数:時刻,時刻 …`
