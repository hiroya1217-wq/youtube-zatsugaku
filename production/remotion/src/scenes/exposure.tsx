/**
 * 心理学のなぜ？「単純接触効果」の3D場面（第2回3D版 truth3d.tsx と同じ「机の上」の作り）。
 * 同じなべちゃんこの写真立てが机に1枚ずつ並び、立体の計器「好き度」の針が少しずつ上がる。
 * 後半は奥のボードに立体の逆U字グラフ（軸の数字なし）。玉がグラフをたどると、針も上がってから下がる。
 * 台本の行（vis）: hook → rep → name → but → meta → ask
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {staticFile} from 'remotion';
import {Cues} from './index';
import {CameraRig, Pose, mix, ease, easeIO, ramp, clamp01, lerp, project} from './common';
import {outline} from '../Short3D';

const FONT = '"Noto Sans CJK JP", sans-serif';
const cueOr = (c: Cues, k: string, d: number) => c[k] ?? {t0: d, t1: d + 2};
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d')!; draw(g);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const dialFace = (label: string) => canvasTex(512, 512, (g) => {
  g.fillStyle = '#f4f1e8'; g.beginPath(); g.arc(256, 256, 256, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 60; i++) {
    const a0 = Math.PI + (i / 60) * Math.PI, a1 = Math.PI + ((i + 1) / 60) * Math.PI + 0.01;
    g.strokeStyle = `hsl(${200 + 140 * (i / 60)}, 75%, 60%)`; g.lineWidth = 46; g.beginPath(); g.arc(256, 300, 190, a0, a1); g.stroke();
  }
  g.strokeStyle = '#333'; g.lineWidth = 6;
  for (let i = 0; i <= 10; i++) { const a = Math.PI + (i / 10) * Math.PI; g.beginPath(); g.moveTo(256 + Math.cos(a) * 150, 300 + Math.sin(a) * 150); g.lineTo(256 + Math.cos(a) * 165, 300 + Math.sin(a) * 165); g.stroke(); }
  g.fillStyle = '#e0457b'; g.font = `900 70px ${FONT}`; g.textAlign = 'center'; g.fillText('♥', 256, 250);
  g.fillStyle = '#333'; g.font = `900 52px ${FONT}`; g.fillText(label, 256, 420);
});
const woodTex = () => { const t = canvasTex(1024, 1024, (g) => {
  g.fillStyle = '#7a4e2c'; g.fillRect(0, 0, 1024, 1024);
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 220; i++) { const y = rnd() * 1024; g.strokeStyle = `rgba(${40 + rnd() * 40},${22 + rnd() * 18},10,${0.12 + rnd() * 0.25})`; g.lineWidth = 1 + rnd() * 5;
    g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y + Math.sin(x / 210 + i) * 8); g.stroke(); }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3.3, 3.3); return t; };
const boardTex = () => canvasTex(1024, 768, (g) => {
  g.fillStyle = '#17324a'; g.fillRect(0, 0, 1024, 768);
  g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 2;
  for (let x = 0; x < 1024; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 768); g.stroke(); }
  for (let y = 0; y < 768; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
});

// ---------- 部品 ----------
/** 写真立て（厚みのある額＋なべちゃんこの絵＋後ろの支え） */
const Photo: React.FC<{img: THREE.Texture; p: [number, number, number]; r?: number; s?: number; tilt?: number}> = ({img, p, r = 0, s = 1, tilt = 0}) => (
  <group position={p} rotation={[tilt, r, 0]} scale={s}>
    <group position={[0, 0.5, 0]} rotation={[-0.12, 0, 0]}>
      <mesh castShadow receiveShadow><boxGeometry args={[0.66, 0.86, 0.06]} /><meshStandardMaterial color="#f6efe0" roughness={0.6} /></mesh>
      <mesh position={[0, 0.02, 0.031]}><planeGeometry args={[0.56, 0.7]} /><meshStandardMaterial color="#cfe9ff" roughness={0.8} /></mesh>
      <mesh position={[0, 0.02, 0.033]}><planeGeometry args={[0.46, 0.69]} /><meshStandardMaterial map={img} transparent alphaTest={0.05} roughness={0.8} /></mesh>
      <mesh position={[0, -0.1, -0.16]} rotation={[0.45, 0, 0]} castShadow><boxGeometry args={[0.12, 0.62, 0.03]} /><meshStandardMaterial color="#d9cdb3" /></mesh>
    </group>
  </group>
);

const Gauge: React.FC<{p: [number, number, number]; v: number; face: THREE.Texture; s?: number; ry?: number}> = ({p, v, face, s = 1, ry = 0}) => {
  const ang = Math.PI - Math.PI * clamp01(v);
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

// ---------- 逆U字グラフ（数字なし。形だけ） ----------
const GB = {x: -0.35, y: 1.25, z: -1.35, w: 2.0, h: 1.6};          // ボードの中心と大きさ
const curveY = (u: number) => 0.12 + 0.78 * (1 - Math.pow((u - 0.55) / 0.55, 2));  // u=0〜1、上がってから下がる
const curvePt = (u: number): [number, number, number] => [GB.x - GB.w * 0.42 + GB.w * 0.84 * u, GB.y - GB.h * 0.42 + GB.h * 0.84 * curveY(u) * 0.95, GB.z + 0.08];

// ---------- 時間の流れ ----------
const N = 6;                                         // 並ぶ写真立ての数（くり返し見せる回数のイメージ）
const photoPos = (i: number): [number, number, number] => [-0.95 + i * 0.3, 0, 0.75 - i * 0.28];
const GP: [number, number, number] = [0.85, 0, -0.05];
// カメラ位置は、写真立てとグラフが字幕より上・画面の中に収まるように探索して決めた
const P0: Pose = {pos: [2.57, 1.55, 7.8], target: [-0.2, -0.3, 0.2], fov: 40};
const P1: Pose = {pos: [-1.06, 1.99, 7.03], target: [0, -0.4, 0], fov: 40};
const P2: Pose = {pos: [2.38, 2.26, 7.7], target: [0, -0.45, 0], fov: 40};
const P3: Pose = {pos: [0.69, 2.09, 6.33], target: [0.1, 0.6, -1], fov: 40};
const P4: Pose = {pos: [-1.93, 1.39, 6.24], target: [0, -0.1, 0], fov: 40};
const GP2: [number, number, number] = [1.05, 0, -0.9];     // グラフの場面では計器をボードの右へ

export const state = (t: number, c: Cues) => {
  const hook = cueOr(c, 'hook', 0), rp = cueOr(c, 'rep', 4), nm = cueOr(c, 'name', 10), bt = cueOr(c, 'but', 13), mt = cueOr(c, 'meta', 16), ak = cueOr(c, 'ask', 25);
  const seq: [number, Pose][] = [[0, {...P0, pos: [P0.pos[0] - 0.06 * t, P0.pos[1], P0.pos[2]]}], [rp.t0 + 0.3, P1], [nm.t0, P2], [bt.t0 + 0.6, P3], [ak.t0, P4]];
  let pose = seq[0][1];
  for (let i = 1; i < seq.length; i++) pose = mix(pose, seq[i][1], easeIO(ramp(t, seq[i][0] - 0.3, seq[i][0] + 1.4)));
  const drift = 0.1 * Math.sin(t * 0.4); pose = {...pose, pos: [pose.pos[0] + drift, pose.pos[1], pose.pos[2]]};
  // 写真立てが1枚ずつ増える（冒頭で1枚、くり返しの行で6枚まで）
  const shown = t < rp.t0 ? 1 + ease(ramp(t, hook.t1 - 1.2, hook.t1 - 0.2)) : 2 + (N - 2) * ramp(t, rp.t0 + 0.2, rp.t1 + 0.6);
  // 好き度：枚数に合わせて少しずつ上がる → グラフの玉に合わせて上がってから下がる
  const u = easeIO(ramp(t, mt.t0 + 0.3, mt.t1 + 0.6));            // グラフをたどる位置
  const graph = ease(ramp(t, bt.t0 + 0.6, bt.t0 + 1.6));
  const liking0 = 0.3 + 0.32 * clamp01((shown - 1) / (N - 1));
  const liking = t < mt.t0 + 0.3 ? liking0 : 0.2 + 0.7 * curveY(u) / 0.9;
  const ask = ease(ramp(t, ak.t0 + 0.2, ak.t0 + 1.0));
  const side = graph * (1 - ease(ramp(t, ak.t0 - 0.2, ak.t0 + 0.8)));   // 写真立てを下げて計器を横へ
  return {pose, shown, liking, graph, u, ask, side};
};

export const Scene: React.FC<{t: number; cues: Cues}> = ({t, cues}) => {
  const img = useLoader(THREE.TextureLoader, staticFile('mascot/mascot_normal.png'));
  useMemo(() => { img.colorSpace = THREE.SRGBColorSpace; img.anisotropy = 8; }, [img]);
  const tex = useMemo(() => ({dial: dialFace('好き度'), wood: woodTex(), board: boardTex()}), []);
  const s = state(t, cues);
  const photos = [];
  const n = Math.min(N, Math.floor(s.shown + 0.999));
  for (let i = 0; i < n; i++) {
    const k = ease(clamp01(s.shown - i)); const pop = k < 1 ? 0.2 + 0.8 * k + 0.12 * Math.sin(k * Math.PI) : 1;
    const [x, y, z] = photoPos(i);
    photos.push(<Photo key={i} img={img} p={[x, y + (1 - k) * 0.8, z]} r={0.25 - i * 0.05} s={pop * (1 - 0.999 * s.side)} />);
  }
  // 逆U字グラフ：線を少しずつ描く
  const curve = useMemo(() => new THREE.CatmullRomCurve3(Array.from({length: 40}, (_, i) => new THREE.Vector3(...curvePt(i / 39)))), []);
  const drawn = s.graph;
  const tube = useMemo(() => new THREE.TubeGeometry(curve, 160, 0.035, 10, false), [curve]);
  const ball = curvePt(s.u);
  return (
    <>
      <color attach="background" args={[0.05, 0.06, 0.11]} />
      <fog attach="fog" args={['#0d1020', 7, 16]} />
      <CameraRig pose={s.pose} />
      <hemisphereLight args={['#b7c4ff', '#2a1a10', 0.65]} />
      <directionalLight position={[3, 6, 4]} intensity={2.2} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024}
        shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-bias={-0.0005} />
      <pointLight position={[-2.5, 2.2, 2.5]} intensity={6} distance={8} color="#ffcf8a" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[30, 30]} /><meshStandardMaterial map={tex.wood} roughness={0.75} /></mesh>
      <mesh position={[0, 3, -2.2]} receiveShadow><planeGeometry args={[14, 8]} /><meshStandardMaterial color="#1e2440" roughness={0.95} /></mesh>
      {photos}
      <Gauge p={[lerp(GP[0], GP2[0], s.side), 0, lerp(GP[2], GP2[2], s.side)]} v={s.liking + 0.01 * Math.sin(t * 5)} face={tex.dial} s={0.8} ry={lerp(-0.25, -0.1, s.side)} />
      {drawn > 0.01 && s.side > 0.01 ? (
        <group>
          <mesh position={[GB.x, GB.y, GB.z]} scale={[1, drawn * s.side, 1]} castShadow receiveShadow><boxGeometry args={[GB.w, GB.h, 0.08]} /><meshStandardMaterial map={tex.board} roughness={0.8} /></mesh>
          <mesh position={[GB.x, GB.y - GB.h / 2 - 0.05, GB.z]}><boxGeometry args={[GB.w + 0.1, 0.1, 0.2]} /><meshStandardMaterial color="#3a4060" /></mesh>
          {/* 軸（数字なし） */}
          <mesh position={[GB.x, GB.y - GB.h * 0.42, GB.z + 0.07]}><boxGeometry args={[GB.w * 0.88, 0.025, 0.02]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[GB.x - GB.w * 0.43, GB.y, GB.z + 0.07]}><boxGeometry args={[0.025, GB.h * 0.86, 0.02]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh geometry={tube} castShadow>
            <meshStandardMaterial color="#ff6f9c" emissive="#7a1438" roughness={0.4} transparent opacity={drawn} />
          </mesh>
          {s.u > 0.001 ? <mesh position={[ball[0], ball[1], ball[2] + 0.05]} castShadow><sphereGeometry args={[0.08, 24, 16]} /><meshStandardMaterial color="#FFD646" emissive="#6a4a00" /></mesh> : null}
        </group>
      ) : null}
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
  const rp = cueOr(cues, 'rep', 4), nm = cueOr(cues, 'name', 10), mt = cueOr(cues, 'meta', 16), ak = cueOr(cues, 'ask', 25);
  const out: React.ReactNode[] = [];
  // 何回目
  if (t > 0.3 && t < nm.t0 - 0.1) {
    const n = Math.min(N, Math.max(1, Math.floor(s.shown + 0.001))); const q = P([photoPos(n - 1)[0], 1.1, photoPos(n - 1)[2]]);
    if (q) out.push(<Label key="n" x={q.x} y={q.y - 30} text={`${n}回目`} size={56} color="#FFD646" />);
  }
  // グラフの文字（数字は出さない）
  const ag = s.side;
  if (ag > 0.02) {
    const xa = P([GB.x + GB.w * 0.3, GB.y - GB.h * 0.5, GB.z + 0.1]), ya = P([GB.x - GB.w * 0.43, GB.y + GB.h * 0.5, GB.z + 0.1]);
    if (xa) out.push(<Label key="xa" x={xa.x} y={xa.y + 20} text="見た回数 →" size={40} opacity={ag} />);
    if (ya) out.push(<Label key="ya" x={ya.x + 40} y={ya.y - 10} text="↑ 好き度" size={40} opacity={ag} />);
    const pk = P(curvePt(0.55)), dn = P(curvePt(0.92));
    const a1 = ag * ramp(t, mt.t0 + 0.6, mt.t0 + 1.0);
    if (pk) out.push(<Label key="pk" x={pk.x} y={pk.y - 60} text="逆U字" size={54} color="#FFD646" opacity={a1} />);
    const a2 = ag * ramp(t, mt.t0 + 0.3 + (mt.t1 - mt.t0) * 0.6, mt.t0 + 0.6 + (mt.t1 - mt.t0) * 0.6);
    if (dn) out.push(<Label key="dn" x={Math.min(dn.x, 760)} y={dn.y - 70} text="見せすぎると下がる" size={44} color="#ff8fb0" opacity={a2} />);
  }
  return <>{out}</>;
};
