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
