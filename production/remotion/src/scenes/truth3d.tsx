/**
 * 心理学のなぜ？「真実錯覚効果」3D版（立体感を強めた作り直し）。
 * 机の上に厚みのあるうわさカードが積み上がり、奥の立体メーター（計器）の針が少しだけ上がる。カメラは斜めから回り込む。影あり。
 * うわさの中身は伏せ字。メーターに目盛りの数字は出さない。差は小さく見せる（効果は小さいという出典に合わせる）。
 * 台本の行（vis）: hook → exp → name → meta → warn → ask（truth.tsx と同じ）
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Cues} from './index';
import {CameraRig, Pose, mix, ease, easeIO, ramp, clamp01, lerp, project} from './common';
import {outline} from '../Short3D';

const FONT = '"Noto Sans CJK JP", sans-serif';
const cueOr = (c: Cues, k: string, d: number) => c[k] ?? {t0: d, t1: d + 2};

// ---------- テクスチャ ----------
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d')!; draw(g);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const cardFace = (text: string, bg: string, sub?: string) => canvasTex(1024, 560, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 560);
  g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 6; for (let y = 120; y < 560; y += 90) { g.beginPath(); g.moveTo(60, y); g.lineTo(964, y); g.stroke(); }
  g.fillStyle = '#1b1b2a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 130; g.font = `900 ${size}px ${FONT}`; while (g.measureText(text).width > 900 && size > 40) { size -= 4; g.font = `900 ${size}px ${FONT}`; }
  g.fillText(text, 512, sub ? 250 : 280);
  if (sub) { g.font = `700 58px ${FONT}`; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(sub, 512, 420); }
});
const dialFace = () => canvasTex(512, 512, (g) => {
  g.fillStyle = '#f4f1e8'; g.beginPath(); g.arc(256, 256, 256, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 60; i++) {           // 色帯（左＝青 → 右＝赤）。目盛りの数字は描かない
    const a0 = Math.PI + (i / 60) * Math.PI, a1 = Math.PI + ((i + 1) / 60) * Math.PI + 0.01;
    g.strokeStyle = `hsl(${216 - 216 * (i / 60)}, 75%, 55%)`; g.lineWidth = 46; g.beginPath(); g.arc(256, 300, 190, a0, a1); g.stroke();
  }
  g.strokeStyle = '#333'; g.lineWidth = 6;
  for (let i = 0; i <= 10; i++) { const a = Math.PI + (i / 10) * Math.PI; g.beginPath(); g.moveTo(256 + Math.cos(a) * 150, 300 + Math.sin(a) * 150); g.lineTo(256 + Math.cos(a) * 165, 300 + Math.sin(a) * 165); g.stroke(); }
  g.fillStyle = '#333'; g.font = `900 46px ${FONT}`; g.textAlign = 'center'; g.fillText('本当っぽさ', 256, 420);
});
const woodTex = () => { const t = canvasTex(1024, 1024, (g) => {
  g.fillStyle = '#7a4e2c'; g.fillRect(0, 0, 1024, 1024);
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 220; i++) { const y = rnd() * 1024; g.strokeStyle = `rgba(${40 + rnd() * 40},${22 + rnd() * 18},10,${0.12 + rnd() * 0.25})`; g.lineWidth = 1 + rnd() * 5;
    g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y + Math.sin(x / 210 + i) * 8); g.stroke(); }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3.3, 3.3); return t; };

// ---------- 部品 ----------
const CW = 1.6, CH = CW * 560 / 1024, CT = 0.05;   // カードの大きさと厚み
const Card: React.FC<{face: THREE.Texture; p: [number, number, number]; r?: [number, number, number]; s?: number; edge?: string}> = ({face, p, r = [0, 0, 0], s = 1, edge = '#e8e0c8'}) => {
  const mats = useMemo(() => {
    const e = new THREE.MeshStandardMaterial({color: edge, roughness: 0.7});
    return [e, e, e, e, new THREE.MeshStandardMaterial({map: face, roughness: 0.55}), e];
  }, [face, edge]);
  return <mesh position={p} rotation={r} scale={s} castShadow receiveShadow material={mats}><boxGeometry args={[CW, CH, CT]} /></mesh>;
};

/** 立体の計器。v = 0〜1（針）。机の上に立つ */
const Gauge: React.FC<{p: [number, number, number]; v: number; face: THREE.Texture; s?: number; ry?: number}> = ({p, v, face, s = 1, ry = 0}) => {
  const ang = Math.PI / 2 - Math.PI * clamp01(v) + Math.PI / 2; // 0→左（π）, 1→右（0）
  return (
    <group position={p} scale={s} rotation={[0, ry, 0]}>
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow><boxGeometry args={[0.9, 0.12, 0.45]} /><meshStandardMaterial color="#2a2f45" metalness={0.3} roughness={0.5} /></mesh>
      <mesh position={[0, 0.32, 0]} castShadow><boxGeometry args={[0.12, 0.42, 0.12]} /><meshStandardMaterial color="#3a4060" metalness={0.4} roughness={0.4} /></mesh>
      <group position={[0, 0.95, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.56, 0.56, 0.2, 48]} /><meshStandardMaterial color="#c9a24a" metalness={0.7} roughness={0.3} /></mesh>
        <mesh position={[0, 0, 0.101]}><circleGeometry args={[0.5, 48]} /><meshStandardMaterial map={face} roughness={0.6} /></mesh>
        <mesh position={[0, 0, 0.11]}><torusGeometry args={[0.52, 0.035, 12, 48]} /><meshStandardMaterial color="#e2c26a" metalness={0.8} roughness={0.25} /></mesh>
        <group position={[0, -0.085, 0.16]} rotation={[0, 0, ang - Math.PI / 2]}>
          <mesh position={[0, 0.2, 0]} castShadow><boxGeometry args={[0.035, 0.4, 0.03]} /><meshStandardMaterial color="#d22" emissive="#600" /></mesh>
        </group>
        <mesh position={[0, -0.085, 0.18]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.045, 0.045, 0.05, 20]} /><meshStandardMaterial color="#222" metalness={0.6} /></mesh>
      </group>
    </group>
  );
};

/** 立体の「？」（トーラスの弧＋棒＋玉） */
const Question: React.FC<{p: [number, number, number]; s: number; ry: number}> = ({p, s, ry}) => (
  <group position={p} scale={s} rotation={[0, ry, 0]}>
    <mesh position={[0, 0.32, 0]} rotation={[0, 0, -Math.PI * 0.35]} castShadow><torusGeometry args={[0.22, 0.075, 16, 40, Math.PI * 1.45]} /><meshStandardMaterial color="#ff4d5e" roughness={0.35} /></mesh>
    <mesh position={[0.02, 0.0, 0]} castShadow><cylinderGeometry args={[0.075, 0.075, 0.2, 20]} /><meshStandardMaterial color="#ff4d5e" roughness={0.35} /></mesh>
    <mesh position={[0.02, -0.25, 0]} castShadow><sphereGeometry args={[0.09, 24, 16]} /><meshStandardMaterial color="#ff4d5e" roughness={0.35} /></mesh>
  </group>
);

// ---------- 時間の流れ ----------
const BASE = 0.42, REP = 0.56;   // 針の位置（差は小さく）
const L = {x: -0.65, z: 0.55}, R = {x: 0.65, z: 0.55};   // 2つの山の位置（机の上）
const GZ = -0.6, GS = 0.8, CS = 0.75;                    // 計器の奥行き位置・大きさ、カードの大きさ
// カメラ位置は、計器の上端が画面の上の方・カードの山が字幕より上に来るように探索して決めた
const P0: Pose = {pos: [2.8, 1.52, 5.79], target: [0, 0.05, 0], fov: 40};
const P1: Pose = {pos: [-0.86, 2.94, 7.13], target: [0, -0.1, 0], fov: 40};
const P2: Pose = {pos: [1.58, 2.76, 7.08], target: [0, -0.1, 0], fov: 40};
const P3: Pose = {pos: [1.13, 1.21, 6.23], target: [0, 0.25, 0], fov: 40};
const P4: Pose = {pos: [-2.14, 2.76, 6.93], target: [0, -0.1, 0], fov: 40};
const P5: Pose = {pos: [0, 1.7, 4.6], target: [0, 0.75, 0], fov: 40};

export const state = (t: number, c: Cues) => {
  const hook = cueOr(c, 'hook', 0), ex = cueOr(c, 'exp', 4), nm = cueOr(c, 'name', 9), mt = cueOr(c, 'meta', 12), wn = cueOr(c, 'warn', 17), ak = cueOr(c, 'ask', 22);
  const seq: [number, Pose][] = [[0, {...P0, pos: [P0.pos[0] - 0.08 * t, P0.pos[1], P0.pos[2]]}], [ex.t0, P1], [nm.t0, P2], [mt.t0, P3], [wn.t0, P4], [ak.t0, P5]];
  let pose = seq[0][1];
  for (let i = 1; i < seq.length; i++) pose = mix(pose, seq[i][1], easeIO(ramp(t, seq[i][0] - 0.3, seq[i][0] + 1.3)));
  const drift = 0.12 * Math.sin(t * 0.4); pose = {...pose, pos: [pose.pos[0] + drift, pose.pos[1], pose.pos[2]]};
  const reps = t < ex.t0 ? 1 + 4 * ease(ramp(t, 0.3, hook.t1 - 0.3)) : 5;
  const split = easeIO(ramp(t, ex.t0 - 0.2, ex.t0 + 1.0));
  const needleRep = t < ex.t0 ? BASE + 0.1 * clamp01((reps - 1) / 4) : lerp(BASE + 0.1, REP, ease(ramp(t, ex.t0 + 1.0, ex.t1 - 0.5)));
  const doubt = ease(ramp(t, wn.t0 + 0.4, wn.t0 + 1.0)) * (1 - ease(ramp(t, ak.t0 - 0.2, ak.t0 + 0.3)));
  const ask = ease(ramp(t, ak.t0 + 0.2, ak.t0 + 1.2));
  return {pose, reps, split, needleRep, doubt, ask};
};

export const Scene: React.FC<{t: number; cues: Cues}> = ({t, cues}) => {
  const tex = useMemo(() => ({
    rumor: cardFace('○○は××らしい', '#fff6d6'), fresh: cardFace('○○は△△らしい', '#dff1ff'),
    first: cardFace('何回も聞いた嘘は、本当っぽく聞こえやすい', '#ffffff', 'この動画の最初の文'), dial: dialFace(), wood: woodTex(),
  }), []);
  const s = state(t, cues);
  const sx = lerp(0, R.x, s.split), sz = lerp(0.5, R.z, s.split);
  const cards = [];
  const n = Math.floor(s.reps + 0.999);
  for (let i = 0; i < n; i++) {
    const k = ease(clamp01(s.reps - i)); const fly = 1 - k;      // 空中から机へ落ちてくる
    const y = 0.02 + i * (CT * CS + 0.003);
    cards.push(<Card key={i} face={tex.rumor} p={[sx + 0.04 * Math.sin(i * 2.3) + fly * 1.5, y + fly * 2.2, sz + 0.03 * Math.cos(i * 1.7) - fly * 1.2]}
      r={[-Math.PI / 2 + fly * 1.2, 0, 0.12 * Math.sin(i * 1.9) + fly * 2.0]} s={CS * (1 - 0.3 * s.ask)} />);
  }
  const askY = lerp(-1, 1.2, s.ask);
  return (
    <>
      <color attach="background" args={[0.05, 0.06, 0.11]} />
      <fog attach="fog" args={['#0d1020', 7, 16]} />
      <CameraRig pose={s.pose} />
      <hemisphereLight args={['#b7c4ff', '#2a1a10', 0.6]} />
      <directionalLight position={[3, 6, 4]} intensity={2.2} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024}
        shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-bias={-0.0005} />
      <pointLight position={[-2.5, 2.2, 2.5]} intensity={6} distance={8} color="#ffcf8a" />
      {/* 机と壁 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[30, 30]} /><meshStandardMaterial map={tex.wood} roughness={0.75} /></mesh>
      <mesh position={[0, 3, -2.2]} receiveShadow><planeGeometry args={[14, 8]} /><meshStandardMaterial color="#1e2440" roughness={0.95} /></mesh>
      {cards}
      {s.split > 0.01 ? <Card face={tex.fresh} p={[lerp(-3.5, L.x, s.split), 0.02, L.z]} r={[-Math.PI / 2, 0, -0.08]} s={CS * (1 - 0.3 * s.ask)} edge="#cfe3f2" /> : null}
      {s.split > 0.01 ? <Gauge p={[L.x, 0, GZ]} v={BASE + 0.012 * Math.sin(t * 5)} face={tex.dial} s={GS * s.split * (1 - s.ask * 0.999)} ry={0.12} /> : null}
      <Gauge p={[lerp(0, R.x, s.split), 0, GZ]} v={s.needleRep + 0.012 * Math.sin(t * 5 + 1)} face={tex.dial} s={GS * (1 - s.ask * 0.999)} ry={-0.12 * s.split} />
      {s.doubt > 0.01 ? <Question p={[R.x + 0.1, 0.65 + 0.05 * Math.sin(t * 3), 0.5]} s={s.doubt * 1.0} ry={t * 1.5} /> : null}
      {s.ask > 0.01 ? <Card face={tex.first} p={[0, askY, 0.6]} r={[-0.1, 0.2 * Math.sin(t * 0.8), 0]} s={0.95} /> : null}
    </>
  );
};

const Label: React.FC<{x: number; y: number; text: string; size?: number; color?: string; opacity?: number; bg?: string}> = ({x, y, text, size = 50, color = '#fff', opacity = 1, bg}) => (
  <div style={{position: 'absolute', left: x - 500, top: y - size * 0.7, width: 1000, textAlign: 'center', opacity}}>
    <span style={{fontFamily: FONT, fontWeight: 900, fontSize: size, color, textShadow: bg ? 'none' : outline(Math.round(size / 10)), background: bg, padding: bg ? '8px 28px' : 0, borderRadius: 40, whiteSpace: 'nowrap'}}>{text}</span>
  </div>
);

export const Overlay: React.FC<{t: number; cues: Cues}> = ({t, cues}) => {
  const s = state(t, cues); const P = (v: [number, number, number]) => project(s.pose, v);
  const ex = cueOr(cues, 'exp', 4), mt = cueOr(cues, 'meta', 12), wn = cueOr(cues, 'warn', 17), ak = cueOr(cues, 'ask', 22);
  const out: React.ReactNode[] = [];
  if (t < ex.t0 - 0.1 && t > 0.3) {
    const n = Math.min(5, Math.floor(s.reps + 0.001)); const q = P([0.75, 0.25, 0.75]);
    if (q) out.push(<Label key="n" x={q.x} y={q.y} text={`${n}回目`} size={60} color="#FFD646" />);
  }
  const nm = cueOr(cues, 'name', 9);
  const a = s.split * (1 - ramp(t, nm.t0 - 0.3, nm.t0));   // 左右の名前は「くらべる」場面だけ（テロップと重ねない）
  if (a > 0.02) {
    const l = P([L.x, 1.3, GZ]), r = P([R.x, 1.3, GZ]);
    if (l) out.push(<Label key="l" x={l.x} y={l.y - 30} text="初めての文" size={42} color="#1a1a2e" bg="#9fd3ff" opacity={a} />);
    if (r) out.push(<Label key="r" x={r.x} y={r.y - 30} text="くり返した文" size={42} color="#1a1a2e" bg="#FFD646" opacity={a} />);
  }
  const am = ramp(t, mt.t0 + 1.0, mt.t0 + 1.4) * (1 - ramp(t, wn.t0 + 0.2, wn.t0 + 0.6));
  if (am > 0) {
    out.push(<Label key="mt" x={540} y={380} text="2026年のメタ分析" size={52} color="#1a1a2e" bg="#ffffff" opacity={am} />);
    out.push(<Label key="sm" x={540} y={470} text="差は小さい。でも、ある" size={58} color="#FFD646" opacity={am} />);
  }
  if (s.doubt > 0.02) out.push(<Label key="w" x={540} y={380} text="「前に聞いた」≠「本当」" size={60} color="#ff8a95" opacity={s.doubt} />);
  return <>{out}</>;
};
