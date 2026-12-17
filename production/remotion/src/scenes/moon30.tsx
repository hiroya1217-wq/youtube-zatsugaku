/**
 * 「月まで、地球が30個入る」の3D場面。
 * 大きさと距離の比は実物どおり：地球の直径を1としたとき、月までの平均距離 384,400km ÷ 12,742km ≈ 30.17、
 * 月の半径 1,740km ÷ 12,742km（NASA Moon Facts の値）。画面に出す数字は台本にあるものだけ。
 * 台本の行（vis）: hook → count → diam → dist → pong → wide → next
 * pong では同じ比のまま机の上に置き換える（地球＝ピンポン玉なら、月は約1.2m先）。
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {staticFile} from 'remotion';
import {Cues} from './index';
import {CameraRig, Stars, Pose, mix, ease, easeIO, ramp, clamp01, lerp, project} from './common';
import {outline} from '../Short3D';

const MOON_Y = 384400 / 12742;   // 月までの平均距離（地球の直径=1）
const MOON_R = 1740 / 12742;     // 月の半径（同）
const N = 30;
const FONT = '"Noto Sans CJK JP", sans-serif';

const cueOr = (c: Cues, k: string, d: number) => c[k] ?? {t0: d, t1: d + 2};

/** 地球の柱を縦に収める追いかけカメラ。top = いちばん上の地球の番号（1〜30） */
const track = (top: number): Pose => {
  const d = (top + 1.5) / 0.177; const vis = 0.536 * d; const ty = (top - 1) / 2 - 0.135 * vis;
  return {pos: [0.23 * d, ty, d], target: [0, ty, 0], fov: 30};
};
const FULL = track(N);
// 地球のすぐ横から柱を見上げる：手前の地球は大きく、奥（月）に向かって小さくなる
const NEAR: Pose = {pos: [1.8, -3.25, 2.4], target: [0, 3, 0], fov: 58};
const DIAM: Pose = {pos: [1.3, -0.43, 6.4], target: [0, -0.43, 0], fov: 30};
// ピンポン玉（地球）のすぐ後ろ・低い位置から、机の上の月を見通す
const PONG: Pose = {pos: [0.3, 2.0, -5.5], target: [0, -0.4, 1.5], fov: 52};
// 締め：地球の柱を斜め下から見上げながら、ゆっくり回り込む
const orbit = (t: number): Pose => {
  const a = 0.75 + 0.12 * t, r = 15;
  return {pos: [r * Math.sin(a), -5, r * Math.cos(a)], target: [0, 11, 0], fov: 52};
};

export type State = {pose: Pose; top: number; col: (k: number) => number; r: number; table: number; tape: number; t: number};
export const state = (t: number, c: Cues): State => {
  const hook = cueOr(c, 'hook', 0), cnt = cueOr(c, 'count', 3), dm = cueOr(c, 'diam', 8), ds = cueOr(c, 'dist', 11);
  const pg = cueOr(c, 'pong', 14), wd = cueOr(c, 'wide', 20);
  const p = easeIO(ramp(t, cnt.t0 + 0.2, cnt.t1 - 0.9));
  const top = t < cnt.t0 ? N : 1 + (N - 1) * p;
  const r = easeIO(ramp(t, pg.t0 - 0.1, pg.t0 + 1.3)) * (1 - easeIO(ramp(t, wd.t0 - 0.1, wd.t0 + 1.2)));
  const col = (k: number) => {
    if (k === 1) return 1;
    if (t < cnt.t0) return 1 - ease(ramp(t, 1.8, 2.4));                       // 冒頭：完成形を見せてから消す
    let s = ease(top - (k - 1));                                               // 1個ずつ積み上がる
    s *= 1 - ease(ramp(t, pg.t0 - 0.1, pg.t0 + 0.6));                          // ピンポン玉の場面では消す
    if (t >= wd.t0 - 0.1) s = ease(ramp(t, wd.t0 + 0.3 + k * 0.03, wd.t0 + 0.6 + k * 0.03)); // 戻ってくる
    return clamp01(s);
  };
  let pose: Pose;
  const drift = (k: number): Pose => ({...NEAR, pos: [NEAR.pos[0] * (1 + 0.012 * k), NEAR.pos[1] * (1 + 0.012 * k), NEAR.pos[2] * (1 + 0.012 * k)]});
  if (t < dm.t0 - 0.2) pose = drift(t);
  else if (t < ds.t0 - 0.2) pose = mix(drift(dm.t0 - 0.2), DIAM, easeIO(ramp(t, dm.t0 - 0.2, dm.t0 + 0.9)));
  else if (t < pg.t0 - 0.1) pose = mix(DIAM, FULL, easeIO(ramp(t, ds.t0 - 0.2, ds.t0 + 0.9)));
  else if (t < wd.t0 - 0.1) pose = mix(FULL, PONG, easeIO(ramp(t, pg.t0 - 0.1, pg.t0 + 1.4)));
  else pose = mix(PONG, orbit(t - wd.t0), easeIO(ramp(t, wd.t0 - 0.1, wd.t0 + 1.4)));
  const tape = ramp(t, pg.t0 + 1.0, pg.t0 + 1.6) * (1 - r < 0.02 ? 1 : r);
  return {pose, top, col, r, table: r, tape: tape * (r > 0.5 ? 1 : 0), t};
};

/** 柱の中の k 番目（1始まり）の地球の位置。r=1 で机の上に横倒しになる */
const posOf = (y: number, r: number, drop = 0): [number, number, number] => {
  const th = r * Math.PI / 2; return [0, y * Math.cos(th) - drop * r, y * Math.sin(th)];
};

const glowTex = (() => {
  let tex: THREE.Texture | null = null;
  return () => {
    if (tex) return tex;
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d')!;
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.25, 'rgba(200,220,255,0.35)'); gr.addColorStop(1, 'rgba(200,220,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); tex = new THREE.CanvasTexture(cv); return tex;
  };
})();
const woodTex = (() => {
  let tex: THREE.Texture | null = null;
  return () => {
    if (tex) return tex;
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 2048; const g = cv.getContext('2d')!;
    g.fillStyle = '#8a5a34'; g.fillRect(0, 0, 512, 2048);
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 140; i++) { const x = rnd() * 512; g.strokeStyle = `rgba(${60 + rnd() * 40},${35 + rnd() * 20},${15},${0.15 + rnd() * 0.25})`; g.lineWidth = 1 + rnd() * 4; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= 2048; y += 64) g.lineTo(x + Math.sin(y / 300 + i) * 10, y); g.stroke(); }
    tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  };
})();

export const Scene: React.FC<{t: number; cues: Cues}> = ({t, cues}) => {
  const [earthMap, moonMap] = useLoader(THREE.TextureLoader, [staticFile('textures/earth.jpg'), staticFile('textures/moon.jpg')]);
  useMemo(() => { earthMap.colorSpace = THREE.SRGBColorSpace; moonMap.colorSpace = THREE.SRGBColorSpace; earthMap.anisotropy = 4; }, [earthMap, moonMap]);
  const s = state(t, cues);
  const spin = t * 0.25;
  const bg = new THREE.Color('#02030a').lerp(new THREE.Color('#2a2230'), s.table);
  const earths = [];
  for (let k = 1; k <= N; k++) {
    const sc = s.col(k); if (sc <= 0.001) continue;
    earths.push(
      <mesh key={k} position={posOf(k - 1, s.r)} scale={sc} rotation={[0.41, spin + k * 0.7, 0]}>
        <sphereGeometry args={[0.5, k === 1 ? 96 : 40, k === 1 ? 64 : 28]} />
        <meshStandardMaterial map={earthMap} roughness={0.85} metalness={0} />
      </mesh>,
    );
  }
  const mp = posOf(MOON_Y, s.r, 0.5 - MOON_R);
  return (
    <>
      <color attach="background" args={[bg.r, bg.g, bg.b]} />
      <CameraRig pose={s.pose} />
      <ambientLight intensity={0.55 + 0.3 * s.table} />
      <directionalLight position={[4, 3, 6]} intensity={2.4} />
      <Stars opacity={1 - s.table} />
      {earths}
      <mesh position={mp} rotation={[0, spin * 0.5, 0]}>
        <sphereGeometry args={[MOON_R, 48, 32]} />
        <meshStandardMaterial map={moonMap} roughness={1} />
      </mesh>
      <sprite position={mp} scale={[MOON_R * 9, MOON_R * 9, 1]}>
        <spriteMaterial map={glowTex()} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.8 * (1 - s.table)} />
      </sprite>
      {s.table > 0.001 ? (
        <mesh position={[0, -0.5, 12]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[14, 46]} />
          <meshStandardMaterial map={woodTex()} transparent opacity={s.table} roughness={0.7} />
        </mesh>
      ) : null}
      {s.tape > 0.001 ? (
        <mesh position={[-0.85, -0.49, 0.5 + (MOON_Y - MOON_R - 0.5) * s.tape / 2]}>
          <boxGeometry args={[0.22, 0.01, (MOON_Y - MOON_R - 0.5) * s.tape]} />
          <meshStandardMaterial color="#FFD646" emissive="#5a4300" />
        </mesh>
      ) : null}
    </>
  );
};

const Label: React.FC<{x: number; y: number; text: string; size?: number; color?: string; align?: 'left' | 'center' | 'right'; opacity?: number}> = ({x, y, text, size = 50, color = '#fff', align = 'center', opacity = 1}) => (
  <div style={{position: 'absolute', left: align === 'left' ? x : align === 'right' ? x - 1000 : x - 500, top: y - size * 0.65, width: 1000, textAlign: align, opacity,
    fontFamily: FONT, fontWeight: 900, fontSize: size, color, textShadow: outline(Math.round(size / 10)), whiteSpace: 'nowrap'} as any}>{text}</div>
);

export const Overlay: React.FC<{t: number; cues: Cues}> = ({t, cues}) => {
  const s = state(t, cues); const P = (v: [number, number, number]) => project(s.pose, v);
  const cnt = cueOr(cues, 'count', 3), dm = cueOr(cues, 'diam', 8), ds = cueOr(cues, 'dist', 11), pg = cueOr(cues, 'pong', 14), wd = cueOr(cues, 'wide', 20);
  const out: React.ReactNode[] = [];
  // 数えていく：いちばん上の地球の横に個数
  if (t >= cnt.t0 + 0.2 && t < dm.t0 - 0.1) {
    const n = Math.max(1, Math.floor(s.top + 0.001)); const q = P([0, s.top - 1, 0]);
    if (q) out.push(<Label key="n" x={Math.min(q.x + 70, 760)} y={q.y} text={`${n}個`} size={n === N ? 96 : 72} color={n === N ? '#FFD646' : '#fff'} align="left" />);
  }
  // 地球の直径
  const a1 = ramp(t, dm.t0 + 0.6, dm.t0 + 0.9) * (1 - ramp(t, ds.t0 - 0.1, ds.t0 + 0.2));
  if (a1 > 0) {
    const l = P([-0.5, -0.6, 0]), r = P([0.5, -0.6, 0]);
    if (l && r) out.push(
      <svg key="d" width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: a1}}>
        <line x1={l.x} y1={l.y} x2={r.x} y2={r.y} stroke="#FFD646" strokeWidth={8} />
        <line x1={l.x} y1={l.y - 26} x2={l.x} y2={l.y + 26} stroke="#FFD646" strokeWidth={8} />
        <line x1={r.x} y1={r.y - 26} x2={r.x} y2={r.y + 26} stroke="#FFD646" strokeWidth={8} />
      </svg>,
      <Label key="dl" x={(l.x + r.x) / 2} y={l.y + 80} text="直径 約12,742km" size={60} color="#FFD646" opacity={a1} />,
    );
  }
  // 月までの距離
  const a2 = ramp(t, ds.t0 + 0.7, ds.t0 + 1.0) * (1 - ramp(t, pg.t0 - 0.2, pg.t0 + 0.1));
  if (a2 > 0) {
    const b = P([1.4, 0, 0]), e = P([1.4, MOON_Y, 0]);
    if (b && e) out.push(
      <svg key="m" width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: a2}}>
        <line x1={b.x} y1={b.y} x2={e.x} y2={e.y} stroke="#FFD646" strokeWidth={7} />
        <line x1={b.x - 22} y1={b.y} x2={b.x + 22} y2={b.y} stroke="#FFD646" strokeWidth={7} />
        <line x1={e.x - 22} y1={e.y} x2={e.x + 22} y2={e.y} stroke="#FFD646" strokeWidth={7} />
      </svg>,
      <Label key="ml" x={b.x + 40} y={(b.y + e.y) / 2} text="約384,400km" size={64} color="#FFD646" align="left" opacity={a2} />,
    );
  }
  // 「月」「地球」の名前（宇宙の場面）
  const a3 = t >= ds.t0 && t < pg.t0 - 0.2 ? 1 : 0;
  if (a3) {
    const m = P([0, MOON_Y, 0]), g = P([0, 0, 0]);
    if (m) out.push(<Label key="moon" x={m.x - 40} y={m.y} text="月" size={52} align="right" />);
    if (g) out.push(<Label key="earth" x={g.x - 40} y={g.y} text="地球" size={52} align="right" />);
  }
  // ピンポン玉
  const a4 = ramp(t, pg.t0 + 1.2, pg.t0 + 1.5) * (1 - ramp(t, wd.t0 - 0.2, wd.t0 + 0.1));
  if (a4 > 0) {
    const ball = P([0, 0.75, 0]), moon = P([0, -0.5 + MOON_R * 2 + 0.3, MOON_Y]), mid = P([-0.85, -0.49, MOON_Y * 0.45]);
    if (ball) out.push(<Label key="pb" x={ball.x} y={ball.y - 30} text="地球＝ピンポン玉" size={54} opacity={a4} />);
    if (moon) out.push(<Label key="pm" x={moon.x} y={moon.y - 40} text="月" size={52} opacity={a4} />);
    if (mid) out.push(<Label key="pd" x={mid.x + 30} y={mid.y} text="約1.2m" size={76} color="#FFD646" align="left" opacity={a4 * s.tape} />);
  }
  return <>{out}</>;
};
