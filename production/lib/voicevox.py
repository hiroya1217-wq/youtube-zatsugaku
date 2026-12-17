"""VOICEVOX（青山龍星, style id 13）でナレーションを合成し、タイムラインを書き出す。
各行は (vis, 字幕テキスト) または (vis, 字幕テキスト, 読み上げ用テキスト[, 行のあとの追加の間（秒）])。
環境変数 VOICEVOX_DIR に、voicevox_onnxruntime-linux-x64-1.17.3/、open_jtalk_dic_utf_8-1.11/、15.vvm を置いたフォルダを指定する。"""
import io, os, wave, json, numpy as np
SR = 24000
def synth(segs, outdir, card=2.6, gap=0.25, seggap=0.6, speed=1.0, cards=True, skip_card=("intro", "outro")):
    from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
    B = os.environ.get("VOICEVOX_DIR", "/home/claude") + "/"
    ort = Onnxruntime.load_once(filename=B + "voicevox_onnxruntime-linux-x64-1.17.3/lib/libvoicevox_onnxruntime.so.1.17.3")
    syn = Synthesizer(ort, OpenJtalk(B + "open_jtalk_dic_utf_8-1.11"))
    with VoiceModelFile.open(B + "15.vvm") as m: syn.load_voice_model(m)
    out, tl, t = [], [], 0.0
    for key, title, lines in segs:
        if cards and key not in skip_card:
            out.append(np.zeros(int(SR * card), np.float32)); tl.append(dict(kind="card", seg=key, title=title, t0=t, t1=t + card)); t += card
        for li, item in enumerate(lines):
            vis, say = item[0], item[1]; yomi = (item[2] if len(item) > 2 else None) or say
            q = syn.create_audio_query(yomi, 13); q.speed_scale = speed; q.pre_phoneme_length = 0.05; q.post_phoneme_length = 0.05
            w = wave.open(io.BytesIO(syn.synthesis(q, 13)))
            v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
            pad = gap + (seggap if li == len(lines) - 1 else 0) + (item[3] if len(item) > 3 else 0)
            v = np.concatenate([v, np.zeros(int(SR * pad), np.float32)]); d = len(v) / SR
            tl.append(dict(kind="line", seg=key, title=title, vis=vis, text=say, t0=t, t1=t + d)); out.append(v); t += d
    voice = np.concatenate(out); voice = voice / np.abs(voice).max() * 0.9
    os.makedirs(outdir, exist_ok=True)
    with wave.open(os.path.join(outdir, "voice.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((voice * 32767).astype(np.int16).tobytes())
    json.dump(tl, open(os.path.join(outdir, "timeline.json"), "w"), ensure_ascii=False, indent=0)
    return tl
