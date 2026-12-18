/**
 * 3D場面の上に重ねる2Dの部品（3D強化版の共通）。どれも画面の「内容の帯」（LAYOUT.content: y 460〜1100）の中に収める。
 *  - BigLabel: メーター・グラフのラベル。大きな色つきの札＋大きな数字
 *  - Bubble2D: 吹き出し。白地に濃い文字（46px以上）、色の縁どり、しっぽ
 *  - SetDip: 場所が変わるところの短い白のディップ（キャラや小物が突然消える・跳ぶように見せない）
 * 3D の中に文字を描くと、色の仕上げ（トーンマッピング）で薄くなるので、読ませる文字はここで重ねる。
 */
import React from 'react';

const FONT = '"Noto Sans CJK JP", "Noto Sans JP", sans-serif';
export const CONTENT = {top: 460, bottom: 1100, left: 60, right: 1020};
export const inContent = (x: number, y: number, mx = 0, my = 0) => ({
  x: Math.min(CONTENT.right - mx, Math.max(CONTENT.left + mx, x)), y: Math.min(CONTENT.bottom - my, Math.max(CONTENT.top + my, y)),
});

/** ラベル：色の札（60px）＋数字（110px）。x,y は札の中心。読みやすさの基準（2026-12-19）：札の文字は60px以上 */
export const BigLabel: React.FC<{x: number; y: number; text: string; value?: string; color: string; a?: number; size?: number}> = ({x, y, text, value, color, a = 1, size = 60}) => {
  const fs = Math.min(size, Math.floor(880 / Math.max(1, [...text].length)));
  const p = inContent(x, y, Math.min(470, ([...text].length * fs) / 2 + 40), value ? 120 : 45);
  return (
    <div style={{position: 'absolute', left: p.x, top: p.y, transform: 'translate(-50%,-50%)', opacity: a, textAlign: 'center', fontFamily: FONT, fontWeight: 900}}>
      <div style={{background: color, color: '#fff', fontSize: fs, padding: '10px 32px', borderRadius: 60, border: '6px solid #fff', boxShadow: '0 8px 20px rgba(0,0,0,.35)', whiteSpace: 'nowrap'}}>{text}</div>
      {value ? <div style={{marginTop: 4, fontSize: 110, lineHeight: 1.05, color, WebkitTextStroke: '0px', textShadow: '0 0 0 #fff, -5px -5px 0 #fff, 5px -5px 0 #fff, -5px 5px 0 #fff, 5px 5px 0 #fff, 0 6px 14px rgba(0,0,0,.35)'}}>{value}</div> : null}
    </div>
  );
};

/** 吹き出し：x,y は吹き出しの中心。tail はしっぽの向き（'down' | 'left' | 'right'） */
export const Bubble2D: React.FC<{x: number; y: number; lines: string[]; k?: number; color?: string; size?: number; tail?: 'down' | 'left' | 'right' | 'none'; dark?: boolean}> = ({x, y, lines, k = 1, color = '#3a3f5a', size = 58, tail = 'down', dark = false}) => {
  if (k <= 0.01) return null;
  const longest = Math.max(...lines.map((l) => [...l].length));
  const fs = Math.min(size, Math.floor(880 / Math.max(1, longest)));
  const w = longest * fs + 60, h = lines.length * fs * 1.25 + 40;
  const p = inContent(x, y, w / 2, h / 2 + 20);
  const bg = dark ? '#2c3047' : '#ffffff', fg = dark ? '#ffffff' : '#141414';
  const tl: React.CSSProperties = tail === 'down' ? {left: '45%', bottom: -26, borderLeft: '18px solid transparent', borderRight: '18px solid transparent', borderTop: `28px solid ${color}`}
    : tail === 'left' ? {left: -26, top: '40%', borderTop: '16px solid transparent', borderBottom: '16px solid transparent', borderRight: `28px solid ${color}`}
    : tail === 'right' ? {right: -26, top: '40%', borderTop: '16px solid transparent', borderBottom: '16px solid transparent', borderLeft: `28px solid ${color}`} : {display: 'none'};
  return (
    <div style={{position: 'absolute', left: p.x, top: p.y, transform: `translate(-50%,-50%) scale(${0.6 + 0.4 * k})`, opacity: Math.min(1, k * 1.5)}}>
      <div style={{position: 'relative', background: bg, border: `6px solid ${color}`, borderRadius: 34, padding: '14px 26px', boxShadow: '0 10px 24px rgba(0,0,0,.3)', textAlign: 'center',
        fontFamily: FONT, fontWeight: 900, fontSize: fs, lineHeight: 1.22, color: fg, whiteSpace: 'nowrap'}}>
        {lines.map((l, i) => <div key={i}>{l}</div>)}
        <div style={{position: 'absolute', width: 0, height: 0, ...tl}} />
      </div>
    </div>
  );
};

/** 場所の切りかえ：変わる時刻 tc の前後 d 秒だけ、やわらかい白をかぶせる */
export const SetDip: React.FC<{t: number; changes: number[]; d?: number; color?: string}> = ({t, changes, d = 0.16, color = '#fff6ea'}) => {
  let a = 0; for (const tc of changes) a = Math.max(a, 1 - Math.abs(t - tc) / d);
  if (a <= 0) return null;
  return <div style={{position: 'absolute', inset: 0, background: color, opacity: Math.min(0.92, a * 1.1)}} />;
};
