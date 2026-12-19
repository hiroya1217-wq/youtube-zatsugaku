/**
 * 長尺 v2（横 1920×1080）。下地＝3D カットの動画 or 解説ボード、その上に字幕・章カード・答え合わせのスタンプ・予想の間・進行と点数の表示。
 * 中身（時刻・文言）はすべて Python 側（production/2026-12-19_body_myths_long/make_v2.py）が台本と音声のタイムラインから作る plan に入っている。
 */
import React from 'react';
import {AbsoluteFill, OffthreadVideo, Img, Sequence, staticFile, useCurrentFrame, useVideoConfig, interpolate, Easing} from 'remotion';

const FONT = '"Noto Sans CJK JP", "Noto Sans JP", sans-serif';
type Base = {t0: number; t1: number; type: 'clip' | 'board'; src?: string; from?: number; board?: Board};
type Item = {at: number; text: string; sub?: string; color?: string; big?: boolean; count?: number};
type Board = {style: string; pal: [string, string]; head?: string; items: Item[]; nabe?: [number, string][]; nabeSide?: 'L' | 'R'; score?: {at: number; text: string}; src?: string};
type StampT = {t0: number; text: string; color: string; y?: number};
type Plan = {
  total: number; start?: number;
  bases: Base[]; subs: {t0: number; t1: number; text: string}[]; cards: {t0: number; n: number; title: string}[];
  chapters: {t0: number; t1: number; n: number; short: string}[]; stamps: {t0: number; text: string; color: string}[];
  asks: {t0: number; t1: number}[]; marks: {t0: number; n: number; kind: string}[]; notes: {t0: number; t1: number; text: string}[];
  teasers: {t0: number; t1: number; items: string[]}[]; promise?: {t0: number; t1: number};
};
export type LongV2Props = {composition?: string; plan: Plan; duration: number};

const ez = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
const pop = (t: number, a: number, d = 0.25) => interpolate(t, [a, a + d * 0.6, a + d], [0, 1.12, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
const outline = (w: number, c = '#000') => { const s: string[] = []; for (let a = 0; a < 16; a++) s.push(`${(Math.cos(a / 8 * Math.PI) * w).toFixed(1)}px ${(Math.sin(a / 8 * Math.PI) * w).toFixed(1)}px 0 ${c}`); return s.join(','); };

/* ---------- 解説ボード（3D の場面のあいだ。数字・出典・理由を大きく） ---------- */
const BoardView: React.FC<{b: Board; t: number; dur: number}> = ({b, t, dur}) => {
  const [bg, ac] = b.pal; const L = b.nabeSide === 'L';
  const drift = interpolate(t, [0, dur], [1.0, 1.04]);
  const cur = b.nabe ? [...b.nabe].reverse().find(([a]) => t >= a) ?? b.nabe[0] : null; const nAt = cur ? cur[0] : 0;
  const nb = cur ? <Img key={cur[1]} src={staticFile(`nabe3d_${cur[1]}.png`)} style={{position: 'absolute', height: 560, bottom: 150 + Math.sin(t * 2.2) * 6, [L ? 'left' : 'right']: 70, transform: `rotate(${Math.sin(t * 1.7) * 1.5}deg) scale(${pop(t, nAt + 0.05, 0.3)})`, transformOrigin: '50% 100%', filter: 'drop-shadow(0 18px 18px rgba(0,0,0,.22))'}} /> : null;
  const W = 1180, X0 = L ? 600 : 140;
  return (
    <AbsoluteFill style={{background: `radial-gradient(circle at ${L ? 70 : 30}% 30%, #ffffff 0%, ${bg} 62%)`, fontFamily: FONT}}>
      <AbsoluteFill style={{transform: `scale(${drift})`}}>
        {/* 背景の大きな模様（ゆっくり回る） */}
        <div style={{position: 'absolute', left: L ? 1250 : -180, top: -220, width: 900, height: 900, borderRadius: '50%', border: `60px solid ${ac}22`, transform: `rotate(${t * 12}deg)`}} />
        {b.head ? <div style={{position: 'absolute', left: X0, top: 165, width: W - (L ? 0 : 0) - 40, fontSize: 76, fontWeight: 900, color: '#222', opacity: ez(t, 0, 0.25), transform: `translateY(${(1 - ez(t, 0, 0.3)) * 30}px)`}}>
          <span style={{background: `linear-gradient(transparent 62%, ${ac}55 62%)`}}>{b.head}</span></div> : null}
        <div style={{position: 'absolute', left: X0, top: b.head ? 300 : 190, width: W, display: 'flex', flexDirection: b.style === 'row' ? 'row' : 'column', gap: 30, flexWrap: 'wrap'}}>
          {b.items.map((it, i) => { const a = pop(t, it.at, 0.3); if (a <= 0) return null; const c = it.color || ac;
            return <div key={i} style={{transform: `scale(${a})`, transformOrigin: 'left center', background: '#fff', borderRadius: 34, border: `8px solid ${c}`, padding: it.big ? '26px 44px' : '20px 38px', boxShadow: '0 10px 0 rgba(0,0,0,.10)', flex: b.style === 'row' ? (it.big ? '1 1 100%' : '1 1 0') : undefined, minWidth: b.style === 'row' ? 300 : undefined, textAlign: b.style === 'row' ? 'center' : undefined}}>
              {it.sub ? <div style={{fontSize: 40, fontWeight: 800, color: c, marginBottom: 6}}>{it.sub}</div> : null}
              <div style={{fontSize: it.big ? Math.min(104, Math.floor((W - 120) / Math.max(1, [...it.text.replace('{n}', '0000')].length))) : Math.min(58, Math.floor((W - 110) / Math.max(1, [...it.text].length))), fontWeight: 900, color: '#1d1d1f', lineHeight: 1.25, whiteSpace: 'nowrap'}}>{it.count ? it.text.replace('{n}', Math.round(it.count * ez(t, it.at, it.at + 0.9)).toLocaleString('en-US')) : it.text}</div></div>; })}
        </div>
        {b.src ? <div style={{position: 'absolute', left: X0, bottom: 200, width: W, fontSize: 34, color: '#555', fontWeight: 700, opacity: ez(t, 0.1, 0.4)}}>出典：{b.src}</div> : null}
        {b.score && t >= b.score.at ? <div style={{position: 'absolute', left: X0 + W - 520, top: 640, width: 520, textAlign: 'center', fontSize: 64, fontWeight: 900, color: '#fff', background: '#E36414', borderRadius: 60, padding: '16px 0', border: '8px solid #fff', boxShadow: '0 10px 24px rgba(0,0,0,.25)', transform: `scale(${pop(t, b.score.at, 0.3)}) rotate(-3deg)`}}>{b.score.text}</div> : null}
      </AbsoluteFill>
      {nb}
    </AbsoluteFill>
  );
};

/* ---------- 上に重ねるもの ---------- */
const Subs: React.FC<{p: Plan; t: number}> = ({p, t}) => {
  const s = p.subs.find((x) => t >= x.t0 && t < x.t1); if (!s) return null;
  const n = [...s.text].length; const fs = n > 26 ? 56 : 62;
  return <div style={{position: 'absolute', left: 120, right: 120, bottom: 38, textAlign: 'center', fontFamily: FONT, fontWeight: 900, fontSize: fs, color: '#fff', lineHeight: 1.3, textShadow: outline(5, '#1a1a1a')}}>{s.text}</div>;
};
const MARK: Record<string, [string, string]> = {uso: ['ウソ', '#D3263A'], half: ['半分', '#E0A100'], none: ['根拠×', '#E36414']};
const TopBar: React.FC<{p: Plan; t: number}> = ({p, t}) => {
  const ch = p.chapters.find((c) => t >= c.t0 && t < c.t1);
  const marks = p.marks.filter((m) => t >= m.t0);
  const showScore = t >= (p.promise?.t0 ?? 0);
  return <>
    {ch ? <div style={{position: 'absolute', left: 36, top: 30, display: 'flex', alignItems: 'center', gap: 14, fontFamily: FONT, fontWeight: 900, opacity: ez(t, ch.t0 + 0.6, ch.t0 + 0.9)}}>
      <div style={{background: '#1d1d1f', color: '#fff', fontSize: 46, borderRadius: 18, padding: '6px 22px'}}>{ch.n}/9</div>
      <div style={{background: 'rgba(255,255,255,.92)', color: '#1d1d1f', fontSize: 40, borderRadius: 18, padding: '8px 22px', boxShadow: '0 4px 12px rgba(0,0,0,.15)'}}>{ch.short}</div></div> : null}
    {showScore ? <div style={{position: 'absolute', right: 30, top: 28, fontFamily: FONT, background: 'rgba(255,255,255,.93)', borderRadius: 22, padding: '10px 16px 12px', boxShadow: '0 4px 14px rgba(0,0,0,.18)', transform: `scale(${pop(t, p.promise?.t0 ?? 0, 0.35)})`, transformOrigin: 'right top'}}>
      <div style={{fontSize: 34, fontWeight: 900, color: '#333', textAlign: 'center', marginBottom: 6}}>信じてた数を数えてね</div>
      <div style={{display: 'flex', gap: 6}}>{Array.from({length: 9}, (_, i) => { const m = marks.find((x) => x.n === i + 1); const [lab, col] = m ? MARK[m.kind] : ['', '#ddd']; const a = m ? pop(t, m.t0, 0.3) : 1;
        return <div key={i} style={{width: 58, height: 58, borderRadius: 14, background: m ? col : '#eee', color: m ? '#fff' : '#999', fontSize: m ? (lab.length > 2 ? 19 : 22) : 28, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${a})`}}>{m ? lab : i + 1}</div>; })}</div></div> : null}
  </>;
};
const Card: React.FC<{p: Plan; t: number}> = ({p, t}) => {
  const c = p.cards.find((x) => t >= x.t0 - 0.05 && t < x.t0 + 0.85); if (!c) return null;
  const u = t - c.t0; const inn = ez(u, 0, 0.18), out = ez(u, 0.62, 0.82);
  return <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', fontFamily: FONT}}>
    <div style={{position: 'absolute', left: 0, right: 0, top: 380, height: 300, background: '#1d1d1f', transform: `translateX(${(1 - inn) * -100 + out * 100}%)`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 40}}>
      <div style={{fontSize: 150, fontWeight: 900, color: '#FFD23F'}}>{c.n}<span style={{fontSize: 80, color: '#fff'}}>/9</span></div>
      <div style={{fontSize: 92, fontWeight: 900, color: '#fff'}}>{c.title}</div></div></AbsoluteFill>;
};
const Stamp: React.FC<{p: Plan; t: number}> = ({p, t}) => {
  const s = p.stamps.find((x) => t >= x.t0 && t < x.t0 + 1.5); if (!s) return null;
  const u = t - s.t0; const sc = interpolate(u, [0, 0.12, 0.2], [2.4, 0.92, 1], {extrapolateRight: 'clamp'}); const fade = 1 - ez(u, 1.2, 1.5);
  const shake = u < 0.35 ? Math.sin(u * 90) * (0.35 - u) * 30 : 0; const n = [...s.text].length; const fs = n <= 3 ? 230 : n <= 5 ? 170 : 130;
  return <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', pointerEvents: 'none'}}>
    <div style={{transform: `translate(${shake}px, ${(s as StampT).y ?? -40}px) rotate(-8deg) scale(${sc})`, opacity: fade, fontFamily: FONT, fontWeight: 900, fontSize: fs, color: s.color, border: `16px solid ${s.color}`, borderRadius: 40, padding: '0 50px', background: 'rgba(255,255,255,.88)', boxShadow: '0 16px 40px rgba(0,0,0,.35)', whiteSpace: 'nowrap'}}>{s.text}</div></AbsoluteFill>;
};
const Ask: React.FC<{p: Plan; t: number}> = ({p, t}) => {
  const a = p.asks.find((x) => t >= x.t0 && t < x.t1); if (!a) return null;
  const u = t - a.t0, d = a.t1 - a.t0; const left = Math.max(1, Math.ceil((d - u) / d * 3));
  return <AbsoluteFill style={{fontFamily: FONT}}>
    <AbsoluteFill style={{background: `rgba(20,16,40,${0.35 * ez(u, 0, 0.2)})`}} />
    <div style={{position: 'absolute', top: 210, left: 0, right: 0, textAlign: 'center', fontSize: 120, fontWeight: 900, color: '#fff', textShadow: outline(7, '#5E3FC8'), transform: `scale(${pop(u, 0, 0.25)})`}}>本当だと思う？</div>
    <div style={{position: 'absolute', top: 430, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 90}}>
      {[['ホント', '#1F6FEB'], ['ウソ', '#D3263A']].map(([l, c], i) => <div key={l} style={{width: 380, textAlign: 'center', fontSize: 92, fontWeight: 900, color: '#fff', background: c, borderRadius: 40, padding: '18px 0', border: '10px solid #fff', transform: `scale(${pop(u, 0.1 + i * 0.08, 0.25) * (1 + 0.04 * Math.sin(u * 12 + i * 3))})`}}>{l}</div>)}</div>
    <div style={{position: 'absolute', top: 640, left: 0, right: 0, textAlign: 'center'}}><span style={{display: 'inline-block', width: 150, height: 150, lineHeight: '150px', borderRadius: '50%', background: '#FFD23F', fontSize: 100, fontWeight: 900, color: '#1d1d1f', border: '10px solid #fff', transform: `scale(${1 + 0.15 * (1 - ((u * 3 / d) % 1))})`}}>{left}</span></div>
  </AbsoluteFill>;
};
const Notes: React.FC<{p: Plan; t: number}> = ({p, t}) => <>{p.notes.filter((n) => t >= n.t0 && t < n.t1).map((n, i) =>
  <div key={i} style={{position: 'absolute', left: 0, right: 0, bottom: 150, textAlign: 'center', fontFamily: FONT, opacity: ez(t, n.t0, n.t0 + 0.2)}}><span style={{background: 'rgba(30,30,30,.82)', color: '#fff', fontSize: 40, fontWeight: 800, borderRadius: 14, padding: '8px 26px'}}>{n.text}</span></div>)}</>;
const Teasers: React.FC<{p: Plan; t: number}> = ({p, t}) => <>{p.teasers.filter((n) => t >= n.t0 && t < n.t1).map((n, i) =>
  <div key={i} style={{position: 'absolute', left: 40, top: 150, display: 'flex', flexDirection: 'column', gap: 14, fontFamily: FONT}}>
    <div style={{fontSize: 40, fontWeight: 900, color: '#fff', background: '#E36414', borderRadius: 14, padding: '4px 20px', alignSelf: 'flex-start', transform: `scale(${pop(t, n.t0, 0.3)})`, transformOrigin: 'left'}}>後半で検証</div>
    {n.items.map((s, j) => <div key={j} style={{fontSize: 52, fontWeight: 900, color: '#1d1d1f', background: '#fff', border: '6px solid #E36414', borderRadius: 20, padding: '6px 24px', alignSelf: 'flex-start', transform: `scale(${pop(t, n.t0 + 0.25 + j * 0.3, 0.3)})`, transformOrigin: 'left'}}>{s}</div>)}</div>)}</>;
const Promise9: React.FC<{p: Plan; t: number}> = ({p, t}) => { const q = p.promise; if (!q || t < q.t0 || t >= q.t1) return null;
  return <div style={{position: 'absolute', left: 0, right: 0, top: 150, textAlign: 'center', fontFamily: FONT, fontSize: 96, fontWeight: 900, color: '#fff', textShadow: outline(7, '#1d1d1f'), transform: `scale(${pop(t, q.t0 + 0.2, 0.3)})`}}>9個中、いくつ信じてる？</div>; };

export const LongV2: React.FC<LongV2Props> = ({plan}) => {
  const frame = useCurrentFrame(); const {fps} = useVideoConfig(); const t = frame / fps + (plan.start ?? 0);
  const start = plan.start ?? 0;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      {plan.bases.map((b, i) => { if (b.t1 <= start) return null; const from = Math.max(0, Math.round((b.t0 - start) * fps)); const dur = Math.max(1, Math.round((b.t1 - Math.max(b.t0, start)) * fps));
        const skip = Math.max(0, start - b.t0);
        return <Sequence key={i} from={from} durationInFrames={dur} layout="none">
          {b.type === 'clip' ? <AbsoluteFill><OffthreadVideo src={staticFile(b.src!)} startFrom={Math.round(((b.from ?? 0) + skip) * fps)} muted /></AbsoluteFill>
            : <BoardView b={b.board!} t={t - b.t0} dur={b.t1 - b.t0} />}
        </Sequence>; })}
      <Teasers p={plan} t={t} />
      <TopBar p={plan} t={t} />
      <Ask p={plan} t={t} />
      <Notes p={plan} t={t} />
      <Subs p={plan} t={t} />
      <Stamp p={plan} t={t} />
      <Card p={plan} t={t} />
    </AbsoluteFill>
  );
};
