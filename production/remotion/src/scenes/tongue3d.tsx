/**
 * 体のウソ常識 3D「舌の味覚地図」。舌は自作の3D（模式図）。
 * 冒頭：色分けの地図（学校で習った誤りの地図）→「実はウソ」で地図のタイルが崩れて落ちる
 * 中盤：1901年の「小さな差」の棒グラフ → 1940年代に差が誇張され、棒が地図のタイルに変わる（モーフ）
 *       → カメラが舌の表面に降り、乳頭（つぶつぶ）の上を進む。4色の受容体が舌全体に散らばっている
 * 最後：舌の先にコーヒー豆 → 地図に戻ってループ
 * 台本の行（vis）: map → lie → hist1 → hist2 → fact1 → fact2 → ask1 → ask2
 * 数字は台本の「1901年」「1940年代」だけ。棒グラフに目盛りの数字は出さない。
 */
import React, {useMemo, useLayoutEffect, useRef} from 'react';
import * as THREE from 'three';
import {Cues} from './index';
import {CameraRig, Pose, mix, ease, easeIO, ramp, clamp01, lerp, project} from './common';
import {outline} from '../Short3D';

const FONT = '"Noto Sans CJK JP", sans-serif';
const cueOr = (c: Cues, k: string, d: number) => c[k] ?? {t0: d, t1: d + 2};

// ---------- 舌の形（v=0 奥, v=1 先。u=-1〜1 左右） ----------
export const LEN = 3.4, Z0 = -1.7;
export const halfW = (v: number) => 1.05 * (v < 0.72 ? 1 - 0.12 * (1 - v / 0.72) : Math.sqrt(Math.max(0, 1 - ((v - 0.72) / 0.28) ** 2)));
export const surf = (u: number, v: number): [number, number, number] => {
  const w = halfW(v); const x = u * w;
  const y = 0.34 * Math.sqrt(Math.max(0, 1 - u * u)) * (0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - v * 0.4))) - 0.07 * Math.exp(-((u / 0.14) ** 2)) * (v < 0.9 ? 1 : 0.3);
  return [x, y, Z0 + LEN * v];
};
export const TASTES = [
  {key: 'sweet', label: '甘', name: '甘い', col: '#ffd24a'},
  {key: 'salty', label: '塩', name: '塩辛い', col: '#7fe07a'},
  {key: 'sour', label: '酸', name: '酸っぱい', col: '#7fb8ff'},
  {key: 'bitter', label: '苦', name: '苦い', col: '#c08cff'},
];
// 誤りの地図のタイル（taste の番号, u, v, 幅u, 幅v）
export const ZONES: [number, number, number, number, number][] = [
  [0, 0, 0.9, 0.9, 0.12], [1, -0.72, 0.68, 0.38, 0.16], [1, 0.72, 0.68, 0.38, 0.16],
  [2, -0.75, 0.42, 0.38, 0.18], [2, 0.75, 0.42, 0.38, 0.18], [3, 0, 0.12, 1.1, 0.14],
];
export const BAR_X = [-0.75, -0.25, 0.25, 0.75];
export const SMALL = [0.62, 0.56, 0.6, 0.54];     // 1901年：小さな差（形だけ。数字は出さない）
export const BIG = [1.15, 0.32, 0.8, 0.22];       // 描き直しで誇張された差（イメージ）

// ---------- カメラ ----------
const TOP: Pose = {pos: [0, 5.6, 3.3], target: [0, 0, -0.35], fov: 42};
const CHART: Pose = {pos: [0.4, 2.6, 4.6], target: [0, 0.75, -0.2], fov: 42};
const SKIM = (k: number): Pose => { const z = lerp(1.35, -1.2, k); return {pos: [0.25 * Math.sin(k * 3), 0.62, z + 0.9], target: [0, 0.2, z - 0.6], fov: 50}; };
const TIP: Pose = {pos: [0.7, 1.4, 3.0], target: [0, 0.15, 1.2], fov: 42};

export const state = (t: number, c: Cues) => {
  const mp = cueOr(c, 'map', 0), li = cueOr(c, 'lie', 3), h1 = cueOr(c, 'hist1', 6), h2 = cueOr(c, 'hist2', 12), f1 = cueOr(c, 'fact1', 20), f2 = cueOr(c, 'fact2', 27), a1 = cueOr(c, 'ask1', 31), a2 = cueOr(c, 'ask2', 35);
  // 地図のタイル：最初はある → 崩れる（crumble 0→1）→ 棒からまた作られる（morph）→ 事実の場面で消える → 最後に戻る（ループ用）
  const crumble = ease(ramp(t, li.t0 + 0.6, li.t0 + 2.0)) * (1 - (t > h1.t0 ? 1 : 0));
  const bars = ease(ramp(t, h1.t0 + 0.2, h1.t0 + 1.0)) * (1 - ease(ramp(t, f1.t0 - 0.2, f1.t0 + 0.4)));
  const exag = easeIO(ramp(t, h2.t0 + 0.5, h2.t0 + (h2.t1 - h2.t0) * 0.55));
  const morph = easeIO(ramp(t, h2.t0 + (h2.t1 - h2.t0) * 0.6, h2.t1 + 0.4));
  const mapBack = ease(ramp(t, a2.t0 + (a2.t1 - a2.t0) * 0.55, a2.t1 + 0.2));
  const mapA = t < li.t0 + 0.6 ? 1 : t < h1.t0 ? 1 - crumble : t < h2.t0 ? 0 : t < f1.t0 ? morph * (1 - ease(ramp(t, f1.t0 - 0.3, f1.t0 + 0.4))) : mapBack;
  const receptors = ease(ramp(t, f1.t0 + 0.4, f1.t0 + 1.6)) * (1 - mapBack);
  const bean = ease(ramp(t, a1.t0 + 0.2, a1.t0 + 1.0));
  // カメラ
  let pose: Pose;
  if (t < h1.t0 - 0.2) pose = {...TOP, pos: [TOP.pos[0] + 0.15 * Math.sin(t * 0.6), TOP.pos[1], TOP.pos[2]]};
  else if (t < f1.t0 - 0.2) pose = mix(TOP, CHART, easeIO(ramp(t, h1.t0 - 0.2, h1.t0 + 1.0)));
  else if (t < f2.t0 - 0.2) pose = mix(CHART, SKIM(ease(ramp(t, f1.t0 + 0.6, f2.t0))), easeIO(ramp(t, f1.t0 - 0.2, f1.t0 + 1.2)));
  else if (t < a1.t0 - 0.2) pose = mix(SKIM(1), TOP, easeIO(ramp(t, f2.t0 - 0.2, f2.t0 + 1.4)));
  else pose = mix(mix(TOP, TIP, easeIO(ramp(t, a1.t0 - 0.2, a1.t0 + 1.2))), TOP, easeIO(ramp(t, a2.t0 + (a2.t1 - a2.t0) * 0.5, a2.t1)));
  return {pose, mapA, crumble, bars, exag, morph, receptors, bean, mapBack};
};

// ---------- テクスチャ ----------
const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d')!; draw(g);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const tongueTex = () => tex(512, 512, (g) => {
  g.fillStyle = '#e8848f'; g.fillRect(0, 0, 512, 512);
  let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${200 + rnd() * 55},${90 + rnd() * 50},${110 + rnd() * 40},0.5)`; g.beginPath(); g.arc(rnd() * 512, rnd() * 512, 1 + rnd() * 3, 0, 7); g.fill(); }
});
const letter = (s: string, col: string) => tex(128, 128, (g) => {
  g.font = `900 96px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = '#222'; g.strokeText(s, 64, 70); g.fillStyle = col; g.fillText(s, 64, 70);
});

/** 舌の形（上面＋縁から下へ垂らした側面）。3Dキャラ版（tongue3dv2）でも使う */
export const makeTongueGeo = (bottom = -0.25) => {
    const NU = 56, NV = 90, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const u = -1 + 2 * i / NU, v = j / NV; pos.push(...surf(u, v)); uv.push(i / NU * 2, v * 3); }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    // 縁から下へ垂らす（厚みに見せる）
    const base = pos.length / 3; const rim: number[] = [];
    for (let j = 0; j <= NV; j++) rim.push(j * (NU + 1));
    for (let i = 0; i <= NU; i++) rim.push(NV * (NU + 1) + i);
    for (let j = NV; j >= 0; j--) rim.push(j * (NU + 1) + NU);
    rim.forEach((k) => { pos.push(pos[k * 3], bottom, pos[k * 3 + 2]); uv.push(0, 0); });
    for (let r = 0; r < rim.length - 1; r++) { const a = rim[r], b = rim[r + 1], c = base + r, d = base + r + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
};
const TongueMesh: React.FC<{map: THREE.Texture}> = ({map}) => {
  const geo = useMemo(() => makeTongueGeo(), []);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return <mesh geometry={geo} castShadow receiveShadow><meshStandardMaterial map={map} roughness={0.55} side={THREE.DoubleSide} /></mesh>;
};

/** 乳頭（つぶつぶ）と受容体。乱数の種を固定 */
const usePoints = () => useMemo(() => {
  let s = 77; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pap: [number, number, number][] = [], rec: {p: [number, number, number]; k: number}[] = [];
  for (let i = 0; i < 1400; i++) { const u = rnd() * 1.9 - 0.95, v = 0.05 + rnd() * 0.93; if (halfW(v) < 0.05) continue; pap.push(surf(u, v)); }
  for (let i = 0; i < 520; i++) { const u = rnd() * 1.8 - 0.9, v = 0.06 + rnd() * 0.9; rec.push({p: surf(u, v), k: i % 4}); }
  return {pap, rec};
}, []);

const Papillae: React.FC<{pts: [number, number, number][]}> = ({pts}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(); pts.forEach((p, i) => { m.makeTranslation(p[0], p[1] + 0.005, p[2]); ref.current!.setMatrixAt(i, m); }); ref.current!.instanceMatrix.needsUpdate = true;
  }, [pts]);
  return <instancedMesh ref={ref} args={[undefined as any, undefined as any, pts.length]} castShadow><sphereGeometry args={[0.028, 10, 6]} /><meshStandardMaterial color="#f3a0aa" roughness={0.5} /></instancedMesh>;
};

const Receptors: React.FC<{rec: {p: [number, number, number]; k: number}[]; a: number; t: number}> = ({rec, a, t}) => {
  const refs = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  const groups = useMemo(() => [0, 1, 2, 3].map((k) => rec.filter((r) => r.k === k)), [rec]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    groups.forEach((g, k) => g.forEach((r, i) => { const sc = a * (1 + 0.15 * Math.sin(t * 4 + i)); m.makeScale(sc, sc, sc); m.setPosition(r.p[0], r.p[1] + 0.05, r.p[2]); refs[k].current!.setMatrixAt(i, m); }));
    refs.forEach((r) => (r.current!.instanceMatrix.needsUpdate = true));
  });
  return <>{groups.map((g, k) => (
    <instancedMesh key={k} ref={refs[k]} args={[undefined as any, undefined as any, g.length]}>
      <sphereGeometry args={[0.024, 12, 8]} /><meshStandardMaterial color={TASTES[k].col} emissive={TASTES[k].col} emissiveIntensity={0.45} />
    </instancedMesh>
  ))}</>;
};

export const Scene: React.FC<{t: number; cues: Cues}> = ({t, cues}) => {
  const s = state(t, cues);
  const tt = useMemo(() => ({tongue: tongueTex(), letters: TASTES.map((x) => letter(x.label, x.col))}), []);
  const {pap, rec} = usePoints();
  // 地図のタイル（崩れる：上に浮いて回りながら落ちる）
  const tiles = ZONES.map(([k, u, v, du, dv], i) => {
    const [x, y, z] = surf(u, v); const w = Math.max(0.2, du * halfW(v) * 1.4), d = dv * LEN;
    let px = x, py = y + 0.06, pz = z, rx = 0, rz = 0, sc = 1;
    if (s.crumble > 0) { const c = s.crumble; px += (u || 0.3) * c * 1.2; py += Math.sin(c * Math.PI) * 0.8 - c * c * 2.5; rx = c * (2 + i); rz = c * (1.5 - i * 0.4); }
    // 棒グラフから地図へのモーフ（棒 k の位置・形 → タイル）
    const bx = BAR_X[k], bh = lerp(SMALL[k], BIG[k], s.exag);
    const m = t >= cueOr(cues, 'hist1', 6).t0 && t < cueOr(cues, 'fact1', 20).t1 ? s.morph : 1;   // 棒グラフの間は棒の形
    const mx = lerp(bx, px, m), my = lerp(0.35 + bh / 2, py, m), mz = lerp(-0.2, pz, m);
    const sx = lerp(0.36, w, m), sy = lerp(bh, 0.08, m), sz = lerp(0.36, d, m);
    return {k, pos: [mx, my, mz] as [number, number, number], scale: [sx * sc, sy, sz] as [number, number, number], rot: [rx, 0, rz] as [number, number, number]};
  });
  const bean: [number, number, number] = (() => { const [x, y, z] = surf(0, 0.9); return [x, y + 0.1 + (1 - s.bean) * 1.6, z]; })();
  return (
    <>
      <color attach="background" args={['#24101a']} />
      <fog attach="fog" args={['#24101a', 6, 14]} />
      <CameraRig pose={s.pose} />
      <hemisphereLight args={['#ffe0e8', '#3a1020', 0.7]} />
      <directionalLight position={[2, 6, 4]} intensity={2.0} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024}
        shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} shadow-bias={-0.0008} />
      <pointLight position={[-2, 1.5, 2]} intensity={3} distance={8} color="#ffc8a0" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.26, 0]} receiveShadow><planeGeometry args={[30, 30]} /><meshStandardMaterial color="#3a1626" roughness={0.9} /></mesh>
      <TongueMesh map={tt.tongue} />
      <Papillae pts={pap} />
      {s.receptors > 0.01 ? <Receptors rec={rec} a={s.receptors} t={t} /> : null}
      {/* 1901年の棒グラフ（数字なし）→ 誇張 → 地図のタイルへ */}
      {s.bars > 0.01 && s.morph < 0.999 ? (
        <group>
          <mesh position={[0, 0.33, -0.2]} receiveShadow><boxGeometry args={[2.0, 0.04, 0.6]} /><meshStandardMaterial color="#2b2f45" /></mesh>
          {BAR_X.map((bx, k) => (
            <sprite key={k} position={[bx, 0.2, 0.25]} scale={[0.3 * s.bars, 0.3 * s.bars, 1]}><spriteMaterial map={tt.letters[k]} transparent depthWrite={false} /></sprite>
          ))}
        </group>
      ) : null}
      {tiles.map((x, i) => {
        const fromBar = i === 0 || i === 1 || i === 3 || i === 5;    // 棒からできるタイル（各味1枚）。残りは後から現れる
        const visible = s.mapA > 0.01 || (s.bars > 0.01 && fromBar);
        if (!visible) return null;
        const a = s.bars > 0.01 && t < cueOr(cues, 'fact1', 20).t0 ? (fromBar ? s.bars : s.morph) : s.mapA;
        return (
          <group key={i} position={x.pos} rotation={x.rot}>
            <mesh scale={x.scale} castShadow><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color={TASTES[x.k].col} transparent opacity={a} roughness={0.5} /></mesh>
            <sprite position={[0, x.scale[1] / 2 + 0.14, 0]} scale={[0.32 * a, 0.32 * a, 1]}><spriteMaterial map={tt.letters[x.k]} transparent depthWrite={false} opacity={a} /></sprite>
          </group>
        );
      })}
      {s.bean > 0.01 ? (
        <group position={bean} rotation={[0.3, 0.6, 0]} scale={0.9}>
          <mesh scale={[0.13, 0.08, 0.18]} castShadow><sphereGeometry args={[1, 32, 20]} /><meshStandardMaterial color="#5a3416" roughness={0.45} /></mesh>
          <mesh position={[0, 0.075, 0]} scale={[0.012, 0.01, 0.15]}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#2a1608" /></mesh>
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
  const h1 = cueOr(cues, 'hist1', 6), h2 = cueOr(cues, 'hist2', 12), f1 = cueOr(cues, 'fact1', 20), f2 = cueOr(cues, 'fact2', 27), a1 = cueOr(cues, 'ask1', 31), a2 = cueOr(cues, 'ask2', 35);
  const out: React.ReactNode[] = [];
  const y1 = ramp(t, h1.t0 + 0.6, h1.t0 + 0.9) * (1 - ramp(t, h2.t0 - 0.1, h2.t0 + 0.2));
  if (y1 > 0) out.push(<Label key="y1" x={540} y={420} text="1901年：感じやすさの小さな差" size={54} color="#1a1a2e" bg="#9fd3ff" opacity={y1} />);
  const y2 = ramp(t, h2.t0 + 0.2, h2.t0 + 0.5) * (1 - ramp(t, f1.t0 - 0.3, f1.t0));
  if (y2 > 0) out.push(<Label key="y2" x={540} y={420} text="1940年代：差が誇張されて地図に" size={54} color="#ffffff" bg="#e8424f" opacity={y2} />);
  const ar = s.receptors * (1 - ramp(t, a1.t0 - 0.3, a1.t0));
  if (ar > 0.02) out.push(
    <div key="leg" style={{position: 'absolute', top: 380, width: '100%', display: 'flex', justifyContent: 'center', gap: 18, opacity: ar}}>
      {TASTES.map((x) => <span key={x.key} style={{fontFamily: FONT, fontWeight: 900, fontSize: 40, color: '#1a1a2e', background: x.col, padding: '6px 20px', borderRadius: 30}}>{x.name}</span>)}
    </div>);
  const ab = ramp(t, a1.t0 + 1.0, a1.t0 + 1.3) * (1 - ramp(t, a2.t0 + (a2.t1 - a2.t0) * 0.5, a2.t0 + (a2.t1 - a2.t0) * 0.6));
  if (ab > 0) { const [x, y, z] = surf(0, 0.9); const q = P([x, y + 0.35, z]); if (q) out.push(<Label key="b" x={q.x} y={q.y - 30} text="舌の先に、苦いもの" size={50} opacity={ab} />); }
  return <>{out}</>;
};
