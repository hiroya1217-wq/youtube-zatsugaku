/**
 * 3D場面Shortsのテンプレート（1080x1920, 30fps）。
 * 下：説明対象の3D場面（scenes/ に登録したもの）。上：2Dの重ね（シリーズ名・テロップ・字幕・なべちゃんこ・次回予告・クレジット）。
 * 音声は Python 側（production/lib/short3d.py）で合成し、書き出し後に重ねる。この中では鳴らさない。
 */
import React from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig, interpolate} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {SCENES, Cues} from './scenes';

export type Line = {vis: string; text: string; t0: number; t1: number; pages: {t0: number; t1: number; text: string}[]};
export type Span = {t0: number; t1: number; text?: string; expr?: string; y?: number; size?: number; color?: string};
export type Short3DProps = {
  scene: string; duration: number; series: string; credit: string;
  lines: Line[]; mascot: Span[]; telops: Span[]; notes: Span[]; next?: Span; amp?: number[]; debug?: Record<string, boolean>;
};

const FONT = '"Noto Sans CJK JP", "Noto Sans JP", sans-serif';
const YEL = '#FFD646';
const NAVY = '#0E1634';
// 文字のふち取り（headless の Chromium では -webkit-text-stroke が効かないことがあるため、影を16方向に重ねる）
export const outline = (w: number, c = '#000') => {
  const sh: string[] = [];
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; sh.push(`${(Math.cos(a) * w).toFixed(1)}px ${(Math.sin(a) * w).toFixed(1)}px 0 ${c}`); }
  sh.push(`0 ${Math.round(w * 0.6)}px ${Math.round(w)}px rgba(0,0,0,.6)`);
  return sh.join(',');
};
const stroke = (w: number, c = '#000'): React.CSSProperties => ({textShadow: outline(w * 0.6, c)});
const fade = (t: number, t0: number, t1: number, d = 0.2) => Math.max(0, Math.min(1, (t - t0) / d, (t1 - t) / d));

// 画面の安全域（Shortsの右側ボタン・下部の説明欄に隠れない位置）
export const LAYOUT = {
  seriesY: 150,           // シリーズ名の帯
  telopY: 340,            // 大きいテロップ（注記の下）
  subBottom: 1310,        // 字幕の下端
  mascot: {h: 300, right: 140, bottom: 1660, amp: 6, period: 2}, // なべちゃんこ（右下、上下に揺れる）
  nextY: 985,             // 次回予告の帯（2段目は長尺誘導。字幕の帯より上）
  creditY: 1328,          // 出典・音声クレジット（字幕の帯のすぐ下。Shortsの下部の表示に隠れない高さ）
  // 2D の重ね（ラベル・吹き出し）を置いてよい範囲。シリーズ名・テロップ・字幕・クレジットと重ならない
  content: {top: 460, bottom: 1100, left: 60, right: 1020},
};
// 画面の帯の割りふり（上から）：シリーズ名 104〜196 ／ 注記 208〜245 ／ テロップ 265〜420 ／ 内容 460〜1100 ／ 次回予告 975〜1135 ／ 字幕 1140〜1310 ／ クレジット 1328〜1362

const SeriesBand: React.FC<{text: string}> = ({text}) => (
  <div style={{position: 'absolute', top: LAYOUT.seriesY - 46, width: '100%', display: 'flex', justifyContent: 'center'}}>
    <div style={{background: YEL, color: NAVY, fontFamily: FONT, fontWeight: 900, fontSize: 46, padding: '14px 44px', borderRadius: 60, boxShadow: '0 6px 18px rgba(0,0,0,.35)'}}>{text}</div>
  </div>
);

const Telop: React.FC<{s: Span; t: number}> = ({s, t}) => {
  const a = fade(t, s.t0, s.t1, 0.15);
  const k = interpolate(t - s.t0, [0, 0.18, 0.3], [0.6, 1.12, 1], {extrapolateRight: 'clamp'});
  // 1行に収まらないときは小さくする（テロップは折り返さない）
  const wide = [...(s.text ?? '')].reduce((w, c) => w + (c.charCodeAt(0) < 256 ? 0.56 : 1), 0);
  const size = Math.min(s.size ?? 108, Math.floor(940 / Math.max(1, wide)));
  return (
    <div style={{position: 'absolute', top: (s.y ?? LAYOUT.telopY) - size * 0.7, width: '100%', textAlign: 'center', opacity: a, transform: `scale(${k})`, whiteSpace: 'nowrap'}}>
      <span style={{fontFamily: FONT, fontWeight: 900, fontSize: size, color: s.color ?? YEL, ...stroke(14)}}>{s.text}</span>
    </div>
  );
};

const Subtitle: React.FC<{lines: Line[]; t: number}> = ({lines, t}) => {
  const pg = lines.flatMap((l) => l.pages).find((p) => p.t0 <= t && t < p.t1);
  if (!pg) return null;
  // 1行が長すぎるときは折り返さずに文字を小さくする（3行にしない）
  const rows = pg.text.split('\\N');
  const wide = Math.max(...rows.map((x) => [...x].reduce((a, c) => a + (c.charCodeAt(0) < 256 ? 0.56 : 1), 0)));
  const size = Math.min(64, Math.floor(950 / Math.max(1, wide)));
  return (
    <div style={{position: 'absolute', bottom: 1920 - LAYOUT.subBottom, left: 40, right: 40, textAlign: 'center', fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: 1.32, color: '#fff', whiteSpace: 'nowrap', ...stroke(12)}}>
      {rows.map((x, i) => <div key={i}>{x}</div>)}
    </div>
  );
};

const Mascot: React.FC<{spans: Span[]; t: number}> = ({spans, t}) => {
  const s = spans.find((x) => x.t0 <= t && t < x.t1) ?? spans[spans.length - 1];
  if (!s) return null;
  const M = LAYOUT.mascot; const w = Math.round((535 * M.h) / 800);
  const y = M.amp * Math.sin((2 * Math.PI * t) / M.period);
  const pop = interpolate(t - s.t0, [0, 0.12, 0.24], [1, 1.08, 1], {extrapolateRight: 'clamp'});
  return <Img src={staticFile(`mascot/mascot_${s.expr}.png`)} style={{position: 'absolute', width: w, height: M.h, right: M.right, top: M.bottom - M.h + y, transform: `scale(${pop})`, transformOrigin: '50% 100%'}} />;
};

const NextBand: React.FC<{s: Span; t: number}> = ({s, t}) => {
  if (t < s.t0) return null;
  const [main, sub] = (s.text ?? '').split('\n');
  const x = interpolate(t - s.t0, [0, 0.35], [1080, 0], {extrapolateRight: 'clamp'});
  const x2 = interpolate(t - s.t0, [0.5, 0.85], [1080, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (<>
    <div style={{position: 'absolute', top: LAYOUT.nextY - 45, width: '100%', display: 'flex', justifyContent: 'center', transform: `translateX(${x}px)`}}>
      <div style={{background: '#E8424F', color: '#fff', fontFamily: FONT, fontWeight: 900, fontSize: 50, padding: '14px 44px', borderRadius: 70, boxShadow: '0 6px 18px rgba(0,0,0,.4)'}}>{main}</div>
    </div>
    {sub ? <div style={{position: 'absolute', top: LAYOUT.nextY + 58, width: '100%', display: 'flex', justifyContent: 'center', transform: `translateX(${x2}px)`}}>
      <div style={{background: '#14213D', color: '#FFD646', fontFamily: FONT, fontWeight: 900, fontSize: 40, padding: '8px 34px', borderRadius: 50, boxShadow: '0 6px 18px rgba(0,0,0,.4)'}}>{sub}</div>
    </div> : null}
  </>);
};

export const Short3D: React.FC<Short3DProps> = (p) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;
  const cues: Cues = {};
  for (const l of p.lines) if (!cues[l.vis]) cues[l.vis] = {t0: l.t0, t1: l.t1};
  const S = SCENES[p.scene];
  return (
    <AbsoluteFill style={{background: '#02030a'}}>
      <ThreeCanvas width={width} height={height} linear={false} shadows gl={{antialias: true, preserveDrawingBuffer: true}} dpr={1}>
        <S.Scene t={t} cues={cues} amp={p.amp} debug={p.debug} />
      </ThreeCanvas>
      {S.Overlay ? <S.Overlay t={t} cues={cues} amp={p.amp} /> : null}
      <SeriesBand text={p.series} />
      {p.telops.filter((s) => s.t0 <= t && t < s.t1).map((s, i) => <Telop key={i} s={s} t={t} />)}
      {p.notes.filter((s) => s.t0 <= t && t < s.t1).map((s, i) => (
        <div key={i} style={{position: 'absolute', top: 210, right: 40, fontFamily: FONT, fontWeight: 700, fontSize: 30, color: '#e6e6e6', ...stroke(5)}}>{s.text}</div>
      ))}
      <Subtitle lines={p.lines} t={t} />
      {p.next ? <NextBand s={p.next} t={t} /> : null}
      <Mascot spans={p.mascot} t={t} />
      {/* 出典・音声クレジット：常に表示。字幕の帯の下に、うすい黒の帯で（2Dのなべちゃんこがいるときは左に寄せる） */}
      <div style={{position: 'absolute', top: LAYOUT.creditY, left: 0, right: p.mascot.length ? 360 : 0, display: 'flex', justifyContent: p.mascot.length ? 'flex-start' : 'center', paddingLeft: p.mascot.length ? 40 : 0}}>
        <div style={{background: 'rgba(0,0,0,.45)', color: '#f2f2f2', fontFamily: FONT, fontWeight: 700, fontSize: 24, padding: '5px 16px', borderRadius: 10, maxWidth: p.mascot.length ? 660 : 1000, lineHeight: 1.3}}>{p.credit}</div>
      </div>
    </AbsoluteFill>
  );
};
