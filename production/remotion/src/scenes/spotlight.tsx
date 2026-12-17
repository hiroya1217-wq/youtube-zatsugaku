/**
 * 心理学のなぜ？「スポットライト効果」の3D場面（実験を再現したイメージ。人物は簡単な人形）。
 * 台本の行（vis）: hook → exp1（本人の予想）→ exp2（実際）→ def1 → def2 → relief1 → relief2 → cta
 * 予想と実際の「約2倍」は、こちらを向く人数（予想6人／実際3人）で表す。画面に人数の数字は出さない。
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Cues} from './index';
import {CameraRig, Pose, mix, ease, easeIO, ramp, clamp01, lerp, project} from './common';
import {outline} from '../Short3D';

const FONT = '"Noto Sans CJK JP", sans-serif';
const cueOr = (c: Cues, k: string, d: number) => c[k] ?? {t0: d, t1: d + 2};

// まわりの人（乱数の種を固定した配置）
type P = {x: number; z: number; face: number; col: string};
const CROWD: P[] = (() => {
  let s = 4242; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const out: P[] = []; const cols = ['#5b6b8c', '#7a6a8f', '#4f7d7a', '#8a6f5a', '#6b7f4f', '#8c5b6b', '#5a6f9a'];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rnd() * 0.25; const r = 2.6 + rnd() * 2.2;
    out.push({x: Math.cos(a) * r, z: Math.sin(a) * r, face: rnd() * Math.PI * 2, col: cols[i % cols.length]});
  }
  return out;
})();
const IMAGINED = [0, 2, 5, 8, 11, 13];   // 本人の予想：こちらを向いた人
const REAL = [2, 8, 13];                  // 実際：予想の半分

const CLOSE: Pose = {pos: [0.3, 1.5, 4.4], target: [0, 1.15, 0], fov: 40};
const WIDE: Pose = {pos: [0, 12.5, 8.0], target: [0, 0, 0.6], fov: 52};
const DEF: Pose = {pos: [1.6, 1.3, 3.8], target: [0, 1.2, 0], fov: 42};
const TOP = (t: number): Pose => { const a = 0.15 * t; return {pos: [10 * Math.sin(a), 9, 10 * Math.cos(a)], target: [0, 0.4, 0], fov: 46}; };

export const state = (t: number, c: Cues) => {
  const hook = cueOr(c, 'hook', 0), e1 = cueOr(c, 'exp1', 3), e2 = cueOr(c, 'exp2', 7), d1 = cueOr(c, 'def1', 10), r1 = cueOr(c, 'relief1', 16);
  let pose: Pose;
  if (t < e1.t0 - 0.2) pose = {...CLOSE, pos: [CLOSE.pos[0] + 0.05 * t, CLOSE.pos[1], CLOSE.pos[2] - 0.08 * t]};
  else if (t < d1.t0 - 0.2) pose = mix(CLOSE, WIDE, easeIO(ramp(t, e1.t0 - 0.2, e1.t0 + 1.4)));
  else if (t < r1.t0 - 0.2) pose = mix(WIDE, DEF, easeIO(ramp(t, d1.t0 - 0.2, d1.t0 + 1.2)));
  else pose = mix(DEF, TOP(t - r1.t0), easeIO(ramp(t, r1.t0 - 0.2, r1.t0 + 1.6)));
  // こちらを向く度合い（人ごと）
  const look = (i: number) => {
    const imag = IMAGINED.includes(i) ? ease(ramp(t, e1.t0 + 1.0 + i * 0.04, e1.t0 + 1.5 + i * 0.04)) : 0;
    const real = REAL.includes(i) ? 1 : 0;
    const k = ease(ramp(t, e2.t0 + 0.2, e2.t0 + 0.8));      // 予想 → 実際
    let v = lerp(imag, real, k);
    v *= 1 - ease(ramp(t, r1.t0, r1.t0 + 0.8));              // 締めでは、みんな自分のことへ
    return v;
  };
  const spot = 1 - 0.55 * ease(ramp(t, r1.t0, r1.t0 + 1.0)); // 主役のスポットライト
  const own = ease(ramp(t, r1.t0 + 0.6, r1.t0 + 1.6));       // みんなにも自分のスポットライト
  const phase = t < e1.t0 + 1.0 ? '' : t < e2.t0 + 0.2 ? 'imag' : t < d1.t0 - 0.2 ? 'real' : '';
  const dcam = Math.hypot(...pose.pos); const cone = clamp01((dcam - 5) / 3);  // 近いと光の円すいで画面が白くなるので薄くする
  return {pose, look, spot, own, phase, cone};
};

const radial = (inner: string, outer: string) => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d')!;
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(cv);
};
const coneTex = () => {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const g = cv.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,245,210,0.0)'); gr.addColorStop(1, 'rgba(255,245,210,0.55)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 256); return new THREE.CanvasTexture(cv);
};
const shirtTex = () => {  // 目立つTシャツの柄（架空の顔のイラスト）
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d')!;
  g.fillStyle = '#ffd000'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#ff6fa8'; g.beginPath(); g.arc(128, 128, 92, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#222'; g.beginPath(); g.arc(96, 108, 14, 0, Math.PI * 2); g.arc(160, 108, 14, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#222'; g.lineWidth = 12; g.beginPath(); g.arc(128, 140, 46, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  return new THREE.CanvasTexture(cv);
};
const markTex = (s: string, col: string) => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d')!;
  g.font = `900 110px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14; g.strokeStyle = '#000'; g.strokeText(s, 64, 70); g.fillStyle = col; g.fillText(s, 64, 70);
  return new THREE.CanvasTexture(cv);
};

/** 簡単な人形。face = 向き（ラジアン、+z 方向が正面） */
const Person: React.FC<{x: number; z: number; face: number; body: string; shirt?: THREE.Texture; mark?: number; markTex?: THREE.Texture}> = ({x, z, face, body, shirt, mark = 0, markTex: mt}) => (
  <group position={[x, 0, z]} rotation={[0, face, 0]}>
    <mesh position={[-0.11, 0.42, 0]}><capsuleGeometry args={[0.09, 0.62, 4, 10]} /><meshStandardMaterial color="#2b2f3a" /></mesh>
    <mesh position={[0.11, 0.42, 0]}><capsuleGeometry args={[0.09, 0.62, 4, 10]} /><meshStandardMaterial color="#2b2f3a" /></mesh>
    <mesh position={[0, 1.08, 0]}><capsuleGeometry args={[0.24, 0.42, 6, 16]} /><meshStandardMaterial color={shirt ? '#ffd000' : body} roughness={0.8} /></mesh>
    {shirt ? <mesh position={[0, 1.1, 0.245]}><planeGeometry args={[0.34, 0.34]} /><meshStandardMaterial map={shirt} roughness={0.8} /></mesh> : null}
    <mesh position={[-0.31, 1.0, 0]} rotation={[0, 0, 0.12]}><capsuleGeometry args={[0.07, 0.5, 4, 8]} /><meshStandardMaterial color={shirt ? '#ffd000' : body} /></mesh>
    <mesh position={[0.31, 1.0, 0]} rotation={[0, 0, -0.12]}><capsuleGeometry args={[0.07, 0.5, 4, 8]} /><meshStandardMaterial color={shirt ? '#ffd000' : body} /></mesh>
    <mesh position={[0, 1.6, 0]}><sphereGeometry args={[0.2, 24, 16]} /><meshStandardMaterial color="#f0c9a6" roughness={0.7} /></mesh>
    <mesh position={[-0.07, 1.63, 0.18]}><sphereGeometry args={[0.028, 8, 8]} /><meshBasicMaterial color="#111" /></mesh>
    <mesh position={[0.07, 1.63, 0.18]}><sphereGeometry args={[0.028, 8, 8]} /><meshBasicMaterial color="#111" /></mesh>
    {mark > 0.01 && mt ? (
      <sprite position={[0, 2.25 + 0.1 * mark, 0]} scale={[0.85 * mark, 0.85 * mark, 1]}><spriteMaterial map={mt} transparent depthWrite={false} /></sprite>
    ) : null}
  </group>
);

const angleTo = (x: number, z: number) => Math.atan2(-x, -z);   // (x, z) から原点を向く角度
const lerpAngle = (a: number, b: number, k: number) => { let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

export const Scene: React.FC<{t: number; cues: Cues}> = ({t, cues}) => {
  const tex = useMemo(() => ({pool: radial('rgba(255,240,200,0.9)', 'rgba(255,240,200,0)'), cone: coneTex(), shirt: shirtTex(), bang: markTex('!', '#FFD646'),
    small: radial('rgba(200,220,255,0.6)', 'rgba(200,220,255,0)')}), []);
  const s = state(t, cues);
  return (
    <>
      <color attach="background" args={[0.03, 0.03, 0.06]} />
      <fog attach="fog" args={['#07070f', 9, 28]} />
      <CameraRig pose={s.pose} />
      <hemisphereLight args={['#8a93c0', '#1a1420', 0.55]} />
      <spotLight position={[0, 6, 0.6]} angle={0.42} penumbra={0.5} intensity={60 * s.spot} distance={14} decay={1.4} color="#fff2d0" />
      <directionalLight position={[3, 5, 6]} intensity={0.5} />
      {/* 床 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[14, 64]} /><meshStandardMaterial color="#23222c" roughness={0.95} /></mesh>
      {/* 主役のスポットライト（光だまり＋光の円すい） */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}><planeGeometry args={[3.4, 3.4]} /><meshBasicMaterial map={tex.pool} transparent opacity={0.85 * s.spot} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      <mesh position={[0, 3.1, 0]}><coneGeometry args={[1.45, 6.2, 48, 1, true]} /><meshBasicMaterial map={tex.cone} transparent opacity={0.6 * s.spot * s.cone} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      <Person x={0} z={0} face={0.25 * Math.sin(t * 0.8)} body="#ffd000" shirt={tex.shirt} />
      {CROWD.map((p, i) => {
        const k = s.look(i); const face = lerpAngle(p.face + 0.15 * Math.sin(t * 0.5 + i), angleTo(p.x, p.z), k);
        return (
          <group key={i}>
            <Person x={p.x} z={p.z} face={face} body={p.col} mark={k} markTex={tex.bang} />
            {k > 0.01 ? <mesh rotation={[-Math.PI / 2, 0, 0]} position={[p.x, 0.015, p.z]}><ringGeometry args={[0.42, 0.55, 40]} /><meshBasicMaterial color="#FFD646" transparent opacity={k} /></mesh> : null}
            {s.own > 0.01 ? <mesh rotation={[-Math.PI / 2, 0, 0]} position={[p.x, 0.012, p.z]}><planeGeometry args={[1.6, 1.6]} /><meshBasicMaterial map={tex.small} transparent opacity={0.8 * s.own} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh> : null}
          </group>
        );
      })}
    </>
  );
};

const Label: React.FC<{x: number; y: number; text: string; size?: number; color?: string; opacity?: number; bg?: string}> = ({x, y, text, size = 56, color = '#fff', opacity = 1, bg}) => (
  <div style={{position: 'absolute', left: x - 500, top: y - size * 0.7, width: 1000, textAlign: 'center', opacity}}>
    <span style={{fontFamily: FONT, fontWeight: 900, fontSize: size, color, textShadow: bg ? 'none' : outline(Math.round(size / 10)), background: bg, padding: bg ? '10px 34px' : 0, borderRadius: 50, whiteSpace: 'nowrap'}}>{text}</span>
  </div>
);

export const Overlay: React.FC<{t: number; cues: Cues}> = ({t, cues}) => {
  const s = state(t, cues);
  const e1 = cueOr(cues, 'exp1', 3), e2 = cueOr(cues, 'exp2', 7), d1 = cueOr(cues, 'def1', 10);
  const out: React.ReactNode[] = [];
  const aI = ramp(t, e1.t0 + 1.0, e1.t0 + 1.3) * (1 - ramp(t, e2.t0 + 0.1, e2.t0 + 0.3));
  const aR = ramp(t, e2.t0 + 0.3, e2.t0 + 0.6) * (1 - ramp(t, d1.t0 - 0.3, d1.t0));
  if (aI > 0) out.push(<Label key="i" x={540} y={400} text="本人の予想" size={64} color="#1a1a2e" bg="#9fd3ff" opacity={aI} />);
  if (aR > 0) {
    out.push(<Label key="r" x={540} y={400} text="実際" size={64} color="#1a1a2e" bg="#FFD646" opacity={aR} />);
    const a2 = ramp(t, e2.t0 + 1.0, e2.t0 + 1.3) * aR;
    out.push(<Label key="x2" x={540} y={1030} text="予想は実際の 約2倍" size={70} color="#FFD646" opacity={a2} />);
  }
  return <>{out}</>;
};
