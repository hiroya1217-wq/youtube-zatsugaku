/**
 * 心理学のなぜ？「真実錯覚効果」の3D場面。
 * 同じうわさのカード（中身は伏せ字の「○○は××らしい」）が何度も飛んできて、「本当っぽさ」メーターが少しだけ上がる。
 * 効果が小さいことが伝わるよう、初めての文とくり返した文のメーターの差は小さくしてある（目盛りの数字は出さない）。
 * 台本の行（vis）: hook → exp → name → meta → warn → ask
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Cues} from './index';
import {CameraRig, Pose, mix, ease, easeIO, ramp, clamp01, lerp, project} from './common';
import {outline} from '../Short3D';

const FONT = '"Noto Sans CJK JP", sans-serif';
const cueOr = (c: Cues, k: string, d: number) => c[k] ?? {t0: d, t1: d + 2};

const cardTex = (text: string, bg: string, fg = '#1b1b2a', sub?: string) => {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 480; const g = cv.getContext('2d')!;
  g.fillStyle = bg; g.beginPath(); (g as any).roundRect(8, 8, 1008, 464, 56); g.fill();
  g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,.25)'; g.stroke();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 120; g.font = `900 ${size}px ${FONT}`; while (g.measureText(text).width > 900 && size > 40) { size -= 4; g.font = `900 ${size}px ${FONT}`; }
  g.fillText(text, 512, sub ? 210 : 240);
  if (sub) { g.font = `700 54px ${FONT}`; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(sub, 512, 370); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
const markTex = (s: string, col: string) => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d')!;
  g.font = `900 230px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 22; g.strokeStyle = '#000'; g.strokeText(s, 128, 140); g.fillStyle = col; g.fillText(s, 128, 140);
  return new THREE.CanvasTexture(cv);
};

const Card: React.FC<{tex: THREE.Texture; p: [number, number, number]; r?: [number, number, number]; s?: number; w?: number}> = ({tex, p, r = [0, 0, 0], s = 1, w = 2.2}) => (
  <group position={p} rotation={r} scale={s}>
    <mesh position={[0.05, -0.05, -0.04]}><planeGeometry args={[w, w * 0.47]} /><meshBasicMaterial color="#000" transparent opacity={0.35} /></mesh>
    <mesh><planeGeometry args={[w, w * 0.47]} /><meshStandardMaterial map={tex} roughness={0.6} /></mesh>
  </group>
);

/** 半円のメーター。v = 0〜1（針の位置）。色帯は 青→黄→赤 */
const Meter: React.FC<{p: [number, number, number]; v: number; R?: number}> = ({p, v, R = 0.62}) => {
  const segs = 24; const cols = (k: number) => new THREE.Color().setHSL(0.6 - 0.6 * k, 0.75, 0.55);
  const ang = Math.PI * (1 - clamp01(v));
  return (
    <group position={p}>
      {Array.from({length: segs}).map((_, i) => (
        <mesh key={i} rotation={[0, 0, Math.PI * (1 - (i + 1) / segs)]}>
          <torusGeometry args={[R, 0.07, 8, 8, Math.PI / segs + 0.004]} />
          <meshStandardMaterial color={cols((i + 0.5) / segs)} emissive={cols((i + 0.5) / segs)} emissiveIntensity={0.25} />
        </mesh>
      ))}
      <mesh position={[0, -0.02, -0.02]}><circleGeometry args={[R + 0.14, 48, 0, Math.PI]} /><meshStandardMaterial color="#1c2033" /></mesh>
      <group rotation={[0, 0, ang]}>
        <mesh position={[R * 0.45, 0, 0.03]}><boxGeometry args={[R * 0.9, 0.05, 0.03]} /><meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.4} /></mesh>
      </group>
      <mesh position={[0, 0, 0.05]}><circleGeometry args={[0.07, 24]} /><meshStandardMaterial color="#ffffff" /></mesh>
    </group>
  );
};

// 針の位置（目盛りの数字は出さない。差が小さいことだけを見せる）
const BASE = 0.42, REP = 0.56;
const FRONT: Pose = {pos: [0, 0.14, 8.5], target: [0, 0.14, 0], fov: 40};

export const state = (t: number, c: Cues) => {
  const hook = cueOr(c, 'hook', 0), ex = cueOr(c, 'exp', 4), nm = cueOr(c, 'name', 9), mt = cueOr(c, 'meta', 12), wn = cueOr(c, 'warn', 17), ak = cueOr(c, 'ask', 22);
  const split = easeIO(ramp(t, ex.t0 - 0.2, ex.t0 + 0.9)) * (1 - easeIO(ramp(t, ak.t0 - 0.2, ak.t0 + 0.8)));
  // くり返しの回数（カードが重なっていく）
  const reps = (t < ex.t0 ? 1 + 4 * ease(ramp(t, 0.3, hook.t1 - 0.3)) : 5);
  const needleRep = lerp(BASE, REP, ease(ramp(t, ex.t0 + 1.2, ex.t1 - 0.5)));
  const orbit = Math.sin(Math.max(0, t - nm.t0) * 0.5) * 0.35 * ease(ramp(t, nm.t0, nm.t0 + 1.0)) * (1 - ease(ramp(t, ak.t0 - 0.2, ak.t0 + 0.6)));
  const zoom = easeIO(ramp(t, mt.t0 - 0.2, mt.t0 + 1.0)) * (1 - easeIO(ramp(t, wn.t0 + 0.5, wn.t0 + 1.4)));
  const base: Pose = {pos: [FRONT.pos[0] + orbit * 2.2, FRONT.pos[1], FRONT.pos[2] - orbit * 0.4], target: FRONT.target, fov: FRONT.fov};
  const pose = base;
  const doubt = ease(ramp(t, wn.t0 + 0.3, wn.t0 + 0.8)) * (1 - ease(ramp(t, ak.t0 - 0.2, ak.t0 + 0.3)));
  return {pose, split, reps, needleRep, zoom, doubt, ask: ease(ramp(t, ak.t0 + 0.3, ak.t0 + 1.0))};
};

export const Scene: React.FC<{t: number; cues: Cues}> = ({t, cues}) => {
  const tex = useMemo(() => ({
    rumor: cardTex('○○は××らしい', '#fff6d6'), rumor2: cardTex('○○は××らしい', '#ffe48a'), fresh: cardTex('○○は△△らしい', '#dff1ff'),
    first: cardTex('何回も聞いた嘘は、本当っぽく聞こえやすい', '#ffffff', '#1b1b2a', 'この動画の最初の文'),
    q: markTex('？', '#ff5a6a'),
  }), []);
  const s = state(t, cues);
  const sp = s.split;
  // くり返しのカードの山（左右に分かれると右側へ）
  const stackX = lerp(0, 0.78, sp), stackY = lerp(1.3, 1.45, sp), stackS = lerp(0.85, 0.62, sp);
  const cards = [];
  const n = Math.floor(s.reps + 0.999);
  for (let i = 0; i < n; i++) {
    const k = clamp01(s.reps - i);                       // 飛んでくる途中 0→1
    const z = -0.12 * (n - 1 - i);
    const fly = 1 - ease(k);
    cards.push(<Card key={i} tex={i === n - 1 ? tex.rumor2 : tex.rumor}
      p={[stackX + 0.05 * Math.sin(i * 2.1) * stackS + fly * 3.5, stackY + 0.06 * i * stackS + fly * 0.8, z]}
      r={[0, fly * -0.9, 0.05 * Math.sin(i * 1.7) + fly * 0.4]} s={stackS * (1 - s.ask)} />);
  }
  const wob = 0.015 * Math.sin(t * 6);
  return (
    <>
      <color attach="background" args={[0.04, 0.05, 0.1]} />
      <CameraRig pose={s.pose} />
      <ambientLight intensity={0.8} />
      <directionalLight position={[2, 3, 6]} intensity={1.6} />
      <mesh position={[0, 0, -3]}><planeGeometry args={[40, 30]} /><meshStandardMaterial color="#141a33" /></mesh>
      {cards}
      {sp > 0.01 ? <Card tex={tex.fresh} p={[lerp(-3.5, -0.78, sp), 1.45, 0]} s={0.62} /> : null}
      {sp > 0.01 ? <Meter p={[-0.78, 0, 0]} v={BASE + wob} R={0.55 * sp} /> : null}
      {s.ask < 0.97 ? <Meter p={[lerp(0, 0.78, sp), 0, 0]} v={(sp > 0.01 ? s.needleRep : BASE + 0.12 * clamp01((s.reps - 1) / 4)) + wob + (s.ask > 0 ? 0.08 * Math.sin(t * 3) * s.ask : 0)} R={lerp(0.75, 0.55, sp) * (1 - s.ask) + 0.001} /> : null}
      {s.doubt > 0.01 ? <sprite position={[1.38, 1.72, 0.4]} scale={[0.75 * s.doubt, 0.75 * s.doubt, 1]}><spriteMaterial map={tex.q} transparent depthWrite={false} /></sprite> : null}
      {s.ask > 0.01 ? <Card tex={tex.first} p={[0, 1.6, 0.3]} s={1.15 * s.ask} w={2.6} /> : null}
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
  const ex = cueOr(cues, 'exp', 4), mt = cueOr(cues, 'meta', 12), wn = cueOr(cues, 'warn', 17), hook = cueOr(cues, 'hook', 0), ak = cueOr(cues, 'ask', 22);
  const out: React.ReactNode[] = [];
  // くり返しの回数（1回目、2回目…）
  if (t < ex.t0 - 0.1 && t > 0.3) {
    const n = Math.min(5, Math.floor(s.reps + 0.001)); const q = P([0.75, 0.88, 0]);
    if (q) out.push(<Label key="n" x={q.x} y={q.y} text={`${n}回目`} size={58} color="#FFD646" />);
  }
  const a = s.split * (1 - ramp(t, ak.t0 - 0.3, ak.t0));
  if (a > 0.02) {
    const l = P([-0.78, 0.95, 0]), r = P([0.78, 0.95, 0]), ml = P([-0.78, -0.2, 0]), mr = P([0.78, -0.2, 0]);
    if (l) out.push(<Label key="l" x={l.x} y={l.y} text="初めての文" size={44} color="#1a1a2e" bg="#9fd3ff" opacity={a} />);
    if (r) out.push(<Label key="r" x={r.x} y={r.y} text="くり返した文" size={44} color="#1a1a2e" bg="#FFD646" opacity={a} />);
    const am0 = ramp(t, mt.t0 + 0.6, mt.t0 + 0.9) * (1 - ramp(t, wn.t0 + 0.2, wn.t0 + 0.5));
    if (ml && mr) out.push(<Label key="m" x={(ml.x + mr.x) / 2} y={ml.y + 10} text="「本当っぽさ」" size={44} opacity={a * (1 - am0)} />);
  }
  // メタ分析：差は小さい
  const am = ramp(t, mt.t0 + 0.8, mt.t0 + 1.2) * (1 - ramp(t, wn.t0 + 0.4, wn.t0 + 0.8));
  if (am > 0) {
    const q = P([0, -0.2, 0]);
    out.push(<Label key="mt" x={540} y={380} text="2026年のメタ分析" size={52} color="#1a1a2e" bg="#ffffff" opacity={am} />);
    if (q) out.push(<Label key="sm" x={q.x} y={q.y + 10} text="「本当っぽさ」の差は小さい。でも、ある" size={48} color="#FFD646" opacity={am} />);
  }
  const aw = s.doubt;
  if (aw > 0.02) { const q = P([0.78, 2.35, 0.4]); if (q) out.push(<Label key="w" x={540} y={380} text="「前に聞いた」≠「本当」" size={60} color="#ff8a95" opacity={aw} />); }
  return <>{out}</>;
};
