/**
 * 「太陽の直径に地球109個」の3D場面（宇宙スケール第2回。第1回 moon30 の数え上げ演出を発展させた倍々版）。
 * 大きさの比は実物どおり：太陽の半径 695,700km ÷ 地球の半径 6,371km ≈ 109.2（NASA Sun Fact Sheet の比）。
 * 地球の直径を1とすると、太陽の直径は約109.2。画面に出す数字は台本にあるものだけ。
 * 台本の行（vis）: q → count → vol → pong → sky → next
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {staticFile} from 'remotion';
import {Cues} from './index';
import {CameraRig, Stars, Pose, mix, ease, easeIO, ramp, clamp01, lerp, project} from './common';
import {outline} from '../Short3D';

const FONT = '"Noto Sans CJK JP", sans-serif';
const R = 109.2 / 2;           // 太陽の半径（地球の直径=1）
const N = 109;                 // 並べる地球の数
const ZR = R + 2;              // 地球の列の奥行き（太陽の手前）
const STEPS = [1, 2, 4, 8, 16, 32, 64, 109];   // 倍々で増やす
const cueOr = (c: Cues, k: string, d: number) => c[k] ?? {t0: d, t1: d + 2};
const earthPos = (i: number): [number, number, number] => [0, -R + 0.5 + i * ((2 * R - 1) / (N - 1)), ZR];

// 望遠の全体図（太陽が画面の上寄りに収まる）
const FULL: Pose = {pos: [60, -22.7, 1500], target: [0, -22.7, 0], fov: 8.3};
const CLOSE: Pose = {pos: [2.6, -R + 1.3, ZR + 5.2], target: [0, -R + 1.8, ZR - 2], fov: 42};
// ピンポン玉（地球）のすぐ後ろ・床の近くから、太陽の玉を見上げる
// 目の高さ＝床の上の玉の高さ。地平線が字幕の少し上に来るよう、少しだけ見上げる
const PONG: Pose = {pos: [0, -R + 0.5, 135], target: [0, -R + 0.5 + Math.tan(3.9 * Math.PI / 180) * 135, 0], fov: 72};
const BALL: [number, number, number] = [0.3, -R + 0.5, 129];
const SKY: Pose = {pos: [0, -22.7 * 9, 11740], target: [0, -22.7 * 9, 0], fov: 6};
const orbit = (t: number): Pose => { const a = 0.04 * t; return {pos: [1500 * Math.sin(a), -22.7, 1500 * Math.cos(a)], target: FULL.target, fov: FULL.fov}; };

export const state = (t: number, c: Cues) => {
  const q = cueOr(c, 'q', 0), cn = cueOr(c, 'count', 4), vo = cueOr(c, 'vol', 9), pg = cueOr(c, 'pong', 13), sk = cueOr(c, 'sky', 20), nx = cueOr(c, 'next', 25);
  // 地球の数：冒頭は完成形 → 1個に戻る → 倍々で 109 個
  let n = N;
  if (t >= 1.9 && t < cn.t0) n = 1;
  else if (t >= cn.t0) { const k = Math.min(STEPS.length - 1, Math.floor(ramp(t, cn.t0 + 0.3, cn.t1 - 0.6) * STEPS.length)); n = STEPS[k]; }
  const stepT = t >= cn.t0 ? (ramp(t, cn.t0 + 0.3, cn.t1 - 0.6) * STEPS.length) % 1 : 1;
  let pose: Pose;
  if (t < cn.t0) pose = mix({...FULL, pos: [FULL.pos[0] - 8 * t, FULL.pos[1], FULL.pos[2]]}, CLOSE, easeIO(ramp(t, 1.9, 3.0)));
  else if (t < pg.t0 - 0.2) pose = mix(CLOSE, FULL, easeIO(ramp(t, cn.t0 + 0.2, cn.t1 - 0.2)));
  else if (t < sk.t0 - 0.2) pose = mix(FULL, PONG, easeIO(ramp(t, pg.t0 - 0.2, pg.t0 + 1.3)));
  else if (t < nx.t0 - 0.2) pose = mix(PONG, SKY, easeIO(ramp(t, sk.t0 - 0.2, sk.t0 + 1.8)));
  else pose = mix(SKY, orbit(t - nx.t0), easeIO(ramp(t, nx.t0 - 0.2, nx.t0 + 1.4)));
  const vol = ramp(t, vo.t0 + 0.2, vo.t0 + 0.9) * (1 - ramp(t, pg.t0 - 0.3, pg.t0 + 0.2));
  const pong = ease(ramp(t, pg.t0 - 0.2, pg.t0 + 0.9)) * (1 - ease(ramp(t, sk.t0 - 0.2, sk.t0 + 0.6)));
  const rowA = (1 - pong) * (1 - ramp(t, sk.t0 - 0.2, sk.t0 + 0.3) + ramp(t, nx.t0, nx.t0 + 0.8));   // 地球の列の見え方
  return {pose, n, stepT, vol, pong, rowA};
};

const glowTex = () => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d')!;
  const gr = g.createRadialGradient(128, 128, 60, 128, 128, 128); gr.addColorStop(0, 'rgba(255,200,90,0.85)'); gr.addColorStop(0.5, 'rgba(255,140,40,0.25)'); gr.addColorStop(1, 'rgba(255,120,20,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(cv);
};

export const Scene: React.FC<{t: number; cues: Cues}> = ({t, cues}) => {
  const [earthMap, sunMap] = useLoader(THREE.TextureLoader, [staticFile('textures/earth.jpg'), staticFile('textures/sun.jpg')]);
  useMemo(() => { earthMap.colorSpace = THREE.SRGBColorSpace; sunMap.colorSpace = THREE.SRGBColorSpace; }, [earthMap, sunMap]);
  const glow = useMemo(glowTex, []);
  const dots = useMemo(() => {   // 体積のイメージ：太陽の中にたくさんの点（実際の個数ではない）
    let s = 99; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const n = 24000, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { let x, y, z; do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; } while (x * x + y * y + z * z > 1); pos.set([x * R * 0.97, y * R * 0.97, z * R * 0.97], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); return g;
  }, []);
  const s = state(t, cues);
  const earths = [];
  for (let i = 0; i < N && s.rowA > 0.01; i++) {
    if (i >= s.n) break;
    const prev = STEPS[Math.max(0, STEPS.indexOf(s.n) - 1)];
    const pop = i >= prev && s.n !== N ? ease(s.stepT * 3) : 1;
    earths.push(
      <mesh key={i} position={earthPos(i)} scale={pop * s.rowA} rotation={[0.41, t * 0.3 + i * 0.6, 0]}>
        <sphereGeometry args={[0.5, 24, 16]} /><meshStandardMaterial map={earthMap} roughness={0.8} />
      </mesh>,
    );
  }
  const sunOpacity = 1 - 0.7 * s.vol;
  const floorY = -R;
  return (
    <>
      <color attach="background" args={[0.01, 0.01, 0.03]} />
      <CameraRig pose={s.pose} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[40, 30, 1500]} intensity={2.2} />
      <Stars opacity={1 - s.pong} center={s.pose.pos} />
      <mesh rotation={[0, t * 0.05, 0]}>
        <sphereGeometry args={[R, 96, 64]} />
        <meshBasicMaterial map={sunMap} transparent={s.vol > 0.01} opacity={sunOpacity} depthWrite={s.vol < 0.01} color={new THREE.Color(1, 1, 1).lerp(new THREE.Color(1, 0.75, 0.5), s.pong)} />
      </mesh>
      <sprite scale={[R * 3.0, R * 3.0, 1]}><spriteMaterial map={glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.9 * (1 - s.pong)} /></sprite>
      {s.vol > 0.01 ? <points geometry={dots}><pointsMaterial color="#7fd0ff" size={2.2} sizeAttenuation={false} transparent opacity={s.vol} depthWrite={false} /></points> : null}
      {earths}
      {s.pong > 0.01 ? (
        <group>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floorY, 20]}><planeGeometry args={[400, 400]} /><meshStandardMaterial color="#3a3f58" transparent opacity={s.pong} /></mesh>
          <gridHelper args={[400, 80, '#566088', '#4a5070']} position={[0, floorY + 0.02, 20]} />
          {/* ピンポン玉にした地球（直径1）。太陽の玉の手前の床の上 */}
          <mesh position={BALL} scale={s.pong}><sphereGeometry args={[0.5, 48, 32]} /><meshStandardMaterial map={earthMap} roughness={0.6} /></mesh>
        </group>
      ) : null}
    </>
  );
};

const Label: React.FC<{x: number; y: number; text: string; size?: number; color?: string; opacity?: number; align?: 'left' | 'center'}> = ({x, y, text, size = 56, color = '#fff', opacity = 1, align = 'center'}) => (
  <div style={{position: 'absolute', left: align === 'left' ? x : x - 500, top: y - size * 0.7, width: 1000, textAlign: align, opacity,
    fontFamily: FONT, fontWeight: 900, fontSize: size, color, textShadow: outline(Math.round(size / 10)), whiteSpace: 'nowrap'}}>{text}</div>
);

export const Overlay: React.FC<{t: number; cues: Cues}> = ({t, cues}) => {
  const s = state(t, cues); const P = (v: [number, number, number]) => project(s.pose, v);
  const cn = cueOr(cues, 'count', 4), vo = cueOr(cues, 'vol', 9), pg = cueOr(cues, 'pong', 13), sk = cueOr(cues, 'sky', 20);
  const out: React.ReactNode[] = [];
  if (t >= cn.t0 + 0.3 && t < vo.t0) {   // 倍々の数え上げ
    const top = P(earthPos(s.n - 1));
    const big = s.n === N;
    if (top) out.push(<Label key="n" x={Math.min(Math.max(top.x + 60, 560), 820)} y={Math.max(top.y, 420)} text={`${s.n}個`} size={big ? 110 : 80} color={big ? '#FFD646' : '#fff'} align="left" />);
  }
  const av = s.vol;
  if (av > 0.02) out.push(<Label key="v" x={540} y={1050} text="体積なら 約130万個分" size={70} color="#9fdcff" opacity={av} />);
  const ap = ramp(t, pg.t0 + 1.0, pg.t0 + 1.4) * s.pong;
  if (ap > 0.02) {
    const ball = P([BALL[0], BALL[1] + 0.8, BALL[2]]), top = P([-R * 0.98, R * 0.2, 0]), tp = P([0, R, 0]), bt = P([0, -R, 0]);
    if (ball) out.push(<Label key="pb" x={ball.x} y={ball.y - 40} text="地球＝ピンポン玉" size={50} opacity={ap} />);
    if (tp && bt) out.push(
      <svg key="br" width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: ap}}>
        <line x1={90} y1={tp.y} x2={90} y2={bt.y} stroke="#FFD646" strokeWidth={8} />
        <line x1={64} y1={tp.y} x2={116} y2={tp.y} stroke="#FFD646" strokeWidth={8} />
        <line x1={64} y1={bt.y} x2={116} y2={bt.y} stroke="#FFD646" strokeWidth={8} />
      </svg>,
      <Label key="pl" x={120} y={(tp.y + bt.y) / 2} text="直径 約4.4m" size={78} color="#FFD646" opacity={ap} align="left" />);
  }
  return <>{out}</>;
};
