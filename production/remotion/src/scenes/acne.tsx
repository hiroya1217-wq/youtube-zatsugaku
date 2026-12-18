/**
 * みんなの悩み解決 1「ニキビ、潰すと中で何が起きてる？」（3D強化版）
 * 台本: scripts/2026-12-20_悩み解決_ニキビ.md ／ 出典: 日本皮膚科学会ガイドライン2023、NIAMS「Acne」
 * 舞台は皮膚の断面ジオラマ（模式図）。グロテスクにしないよう、明るい色と丸い形で作る。状態は acne_state.ts。
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {CameraRig, project, clamp01, ease, ramp, lerp} from './common';
import {SceneProps} from './index';
import {NabeHQ} from './nabeHQ';
import {Lightformers, PostFX, texCanvas, lathe, rnd, Former, fixNormals} from './hq';
import {BigLabel, Bubble2D, CONTENT} from './overlay2d';
import {state, FRONT, PORE, S, NP3} from './acne_state';
import {V3, add} from './charstate';
export {state};

const W0 = 1.5, BOT = -2.2, ZB = -1.6, SLAB = 0.25;
/** 毛包の半径（y の関数）：口は漏斗形、中ほどは細く、根元（毛球）で少しふくらむ */
const R = (y: number) => { const p: [number, number][] = [[0.02, 0.17], [0, 0.155], [-0.12, 0.11], [-0.3, 0.09], [-0.6, 0.085], [-0.85, 0.08], [-0.98, 0.11], [-1.08, 0.09], [-1.14, 0.0]];
  for (let i = 0; i < p.length - 1; i++) if (y <= p[i][0] && y >= p[i + 1][0]) { const k = (y - p[i][0]) / (p[i + 1][0] - p[i][0]); return p[i][1] + (p[i + 1][1] - p[i][1]) * k; } return 0; };
const YS = Array.from({length: 45}, (_, i) => -(i + 1) * 0.025).concat([-1.14]); // y=0 は含めない（形の点が重なると法線が壊れる）

/** 切り口の模様（表皮・真皮・皮下脂肪）。UV は世界座標 x,y から */
const sectionTex = () => texCanvas('acne_section', 1024, 752, (c) => {
  const X = (x: number) => ((x + W0) / (2 * W0)) * 1024, Y = (y: number) => (-y / -BOT) * 752;
  c.fillStyle = '#f6b8ad'; c.fillRect(0, 0, 1024, 752);
  // 真皮の線維（ゆるい波線）
  const r = rnd(4); c.lineCap = 'round';
  for (let i = 0; i < 70; i++) { const y0 = Y(-0.25 - r() * 1.3); c.strokeStyle = `rgba(255,236,230,${0.25 + r() * 0.3})`; c.lineWidth = 3 + r() * 4; c.beginPath();
    for (let x = 0; x <= 1024; x += 24) c.lineTo(x, y0 + Math.sin(x * 0.02 + i) * 6); c.stroke(); }
  // 皮下脂肪（黄色い丸い細胞）
  c.fillStyle = '#f9df98'; c.fillRect(0, Y(-1.6), 1024, 752 - Y(-1.6));
  for (let i = 0; i < 90; i++) { const x = r() * 1024, y = Y(-1.62 - r() * 0.58), rr = 14 + r() * 18; c.fillStyle = '#fbe9b4'; c.strokeStyle = '#e8c477'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, rr, 0, Math.PI * 2); c.fill(); c.stroke(); }
  // 表皮（ベージュの帯＋基底の線）
  const g = c.createLinearGradient(0, 0, 0, Y(-0.2)); g.addColorStop(0, '#f7d6c2'); g.addColorStop(1, '#efb9a3'); c.fillStyle = g; c.fillRect(0, 0, 1024, Y(-0.2));
  c.strokeStyle = '#d98f82'; c.lineWidth = 5; c.beginPath(); for (let x = 0; x <= 1024; x += 16) c.lineTo(x, Y(-0.2) + Math.sin(x * 0.05) * 5); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, 0, 1024, 6);
  void X;
});
/** 赤み（放射状のグラデーション） */
const redTex = () => texCanvas('acne_red', 512, 512, (c) => {
  const g = c.createRadialGradient(256, 256, 10, 256, 256, 256); g.addColorStop(0, 'rgba(235,40,60,0.95)'); g.addColorStop(0.55, 'rgba(235,60,70,0.55)'); g.addColorStop(1, 'rgba(235,60,70,0)');
  c.fillStyle = g; c.fillRect(0, 0, 512, 512);
});
/** 表面の肌のきめ */
const skinTopTex = () => texCanvas('acne_skin', 512, 512, (c) => {
  c.fillStyle = '#f5cdb8'; c.fillRect(0, 0, 512, 512); const r = rnd(9);
  c.strokeStyle = 'rgba(200,140,120,0.35)'; c.lineWidth = 2;
  for (let i = 0; i < 40; i++) { c.beginPath(); const x = r() * 512, y = r() * 512, a = r() * Math.PI; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 60, y + Math.sin(a) * 60); c.stroke(); }
  for (let i = 0; i < 600; i++) { c.fillStyle = `rgba(255,255,255,${r() * 0.12})`; c.fillRect(r() * 512, r() * 512, 3, 3); }
}, {repeat: [3, 2]});

const SkinBlock: React.FC<{red: number; crack: number}> = ({red, crack}) => {
  const slabGeo = useMemo(() => {
    const sh = new THREE.Shape(); sh.moveTo(-W0, 0); sh.lineTo(-R(0), 0);
    const inner = YS.slice(0, -1);  // 底の点（半径0）は1回だけ
    for (const y of inner) sh.lineTo(-R(y), y);
    sh.lineTo(0, YS[YS.length - 1]);
    for (const y of [...inner].reverse()) sh.lineTo(R(y), y);
    sh.lineTo(W0, 0); sh.lineTo(W0, BOT); sh.lineTo(-W0, BOT); sh.lineTo(-W0, 0);
    const g = new THREE.ExtrudeGeometry(sh, {depth: SLAB, bevelEnabled: false, curveSegments: 4});
    // 切り口の UV を世界座標から
    const p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + W0) / (2 * W0), 1 + p.getY(i) / -BOT);
    return fixNormals(g);
  }, []);
  const pipeGeo = useMemo(() => {
    const pts = [0, ...YS].map((y) => new THREE.Vector2(Math.max(0.01, R(y)), y)).reverse();
    return fixNormals(new THREE.LatheGeometry(pts, 48, Math.PI / 2, Math.PI), new THREE.Vector3(0, 0, 1));
  }, []);
  const sec = useMemo(() => new THREE.MeshPhysicalMaterial({map: sectionTex(), roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.4, sheenColor: new THREE.Color('#ffe0d8')}), []);
  const top = useMemo(() => new THREE.MeshPhysicalMaterial({map: skinTopTex(), roughness: 0.5, sheen: 0.6, sheenColor: new THREE.Color('#ffe6dc'), clearcoat: 0.25}), []);
  const wall = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#f2a6a0', roughness: 0.45, clearcoat: 0.5, side: THREE.DoubleSide}), []);
  wall.color.set('#f2a6a0').lerp(new THREE.Color('#e8606a'), red * 0.6);
  const redM = useMemo(() => new THREE.MeshBasicMaterial({map: redTex(), transparent: true, depthWrite: false, toneMapped: false}), []);
  redM.opacity = red * 0.75;
  const crackM = useMemo(() => new THREE.MeshBasicMaterial({color: '#7a1c25'}), []);
  const back = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#f3b2a7', roughness: 0.6}), []);
  // ひび：毛包の右の壁に、ぎざぎざの線
  const cracks = useMemo(() => { const r = rnd(21); const out: {p: V3; a: number; l: number}[] = []; let x = 0.09, y = -0.22;
    for (let i = 0; i < 9; i++) { const a = -0.3 + (r() - 0.5) * 1.6; const l = 0.04 + r() * 0.03; out.push({p: [x, y, FRONT + 0.003], a, l}); x += Math.cos(a) * l * 0.9; y -= 0.025 + r() * 0.01; } return out; }, []);
  return (
    <group>
      <mesh geometry={slabGeo} position={[0, 0, FRONT - SLAB]} material={[sec, top]} castShadow receiveShadow />
      <mesh position={[0, BOT / 2, (ZB + FRONT - SLAB) / 2]} castShadow receiveShadow material={[back, back, top, back, back, back]}><boxGeometry args={[2 * W0, -BOT, FRONT - SLAB - ZB]} /></mesh>
      <mesh geometry={pipeGeo} position={[0, 0, FRONT]} material={wall} receiveShadow />
      {red > 0.01 ? <mesh position={[0, -0.32, FRONT + 0.004]} material={redM} scale={[0.9 + red * 0.5, 0.9 + red * 0.5, 1]}><planeGeometry args={[1.2, 1.3]} /></mesh> : null}
      {cracks.map((c, i) => { const k = clamp01(crack * 9 - i); return k > 0 ? <mesh key={i} position={c.p} rotation={[0, 0, c.a]} material={crackM}><planeGeometry args={[c.l * k, 0.012]} /></mesh> : null; })}
    </group>
  );
};

/** 皮脂腺（黄色いふくらみ）と毛 */
const Gland: React.FC = () => {
  const m = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#f4cf5e', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1, sheen: 0.5, sheenColor: new THREE.Color('#fff2b0')}), []);
  const hair = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#4a3226', roughness: 0.35, clearcoat: 0.6}), []);
  const hairGeo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, -1.05, FRONT - 0.04), new THREE.Vector3(0.005, -0.5, FRONT - 0.04), new THREE.Vector3(0.02, 0.0, FRONT - 0.04), new THREE.Vector3(0.09, 0.5, FRONT - 0.06)]), 40, 0.011, 8), []);
  return (
    <group>
      {[[0.2, -0.5, 0.075], [0.27, -0.58, 0.08], [0.19, -0.64, 0.065], [0.3, -0.47, 0.06]].map(([x, y, r], i) => <mesh key={i} position={[x, y, FRONT - 0.01]} material={m} castShadow><sphereGeometry args={[r, 28, 20]} /></mesh>)}
      <mesh position={[0.12, -0.5, FRONT - 0.01]} rotation={[0, 0, Math.PI / 2]} material={m}><cylinderGeometry args={[0.025, 0.03, 0.12, 16]} /></mesh>
      <mesh geometry={hairGeo} material={hair} castShadow />
    </group>
  );
};

/** 中身：皮脂の粒・古い皮膚細胞・角栓・菌・漏れ */
const Contents: React.FC<{t: number; s: ReturnType<typeof state>}> = ({t, s}) => {
  const sebum = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#f6d257', roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05}), []);
  const flake = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#f1e3cf', roughness: 0.7, sheen: 0.5, side: THREE.DoubleSide}), []);
  const plug = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#efd9a6', roughness: 0.5, clearcoat: 0.4}), []);
  plug.color.set('#efd9a6').lerp(new THREE.Color('#fbf6e8'), s.red * 0.6);
  const bact = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#8b6fe0', roughness: 0.25, clearcoat: 1, emissive: new THREE.Color('#5b3fb0'), emissiveIntensity: 0.25}), []);
  const out: JSX.Element[] = [];
  const topY = lerp(0.06, -0.24, s.clog); // 詰まると、皮脂は出口まで行けない
  const rr = rnd(13); const rs = Array.from({length: 80}, () => rr());
  // 皮脂の粒：腺から出て、毛包を上る
  for (let i = 0; i < 22; i++) {
    const ph = ((t * 0.22 + i / 22) % 1); const stuck = s.clog > 0.4 && ph > 0.55;
    let x: number, y: number;
    if (ph < 0.25) { const k = ph / 0.25; x = lerp(0.13, 0.02, k); y = lerp(-0.5, -0.48, k); }
    else { const k = (ph - 0.25) / 0.75; y = lerp(-0.48, topY + 0.03, k); x = 0.035 * Math.sin(i * 1.7 + k * 4); }
    if (stuck) { y = topY - 0.03 - (i % 5) * 0.032; x = ((i % 3) - 1) * 0.04; }
    if (y > 0.1) continue;
    out.push(<mesh key={'s' + i} position={[x, y, FRONT - 0.035 + (i % 3) * 0.015]} material={sebum}><sphereGeometry args={[0.02 + (i % 3) * 0.004, 14, 10]} /></mesh>);
  }
  // 古い皮膚細胞（うすい板）：壁からはがれて出口に集まる
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1; const y0 = -0.04 - (i / 16) * 0.3; const k = clamp01(s.clog * 1.4 - (i / 16) * 0.4);
    const x = lerp(side * (R(y0) - 0.015), side * 0.03 * ((i % 4) / 3), k); const y = lerp(y0, -0.05 - (i % 6) * 0.03, k);
    out.push(<mesh key={'f' + i} position={[x, y, FRONT - 0.03 + (i % 3) * 0.012]} rotation={[0.3 + rs[i], rs[i + 20] * 3, rs[i + 40] * 2]} material={flake}><cylinderGeometry args={[0.032, 0.032, 0.006, 14]} /></mesh>);
  }
  // 角栓（出口をふさぐかたまり）
  if (s.clog > 0.05) for (let i = 0; i < 9; i++) {
    const a = i * 0.7; out.push(<mesh key={'p' + i} position={[Math.cos(a) * 0.05, -0.08 - (i % 3) * 0.04 + 0.02 * Math.sin(a), FRONT - 0.04 + (i % 2) * 0.02]} scale={s.clog * (0.85 + 0.3 * Math.sin(i))} material={plug}><sphereGeometry args={[0.055, 18, 14]} /></mesh>);
  }
  // 菌（増える）
  const nb = Math.round(s.bact * 34);
  for (let i = 0; i < nb; i++) {
    const y = -0.12 - rs[i] * 0.34, x = (rs[i + 34] - 0.5) * 2 * (R(y) - 0.03); const born = i / 34; const k = clamp01((s.bact - born) * 8);
    out.push(<mesh key={'b' + i} position={[x + 0.006 * Math.sin(t * 6 + i), y, FRONT - 0.02 + rs[i + 10] * 0.03]} rotation={[0, 0, rs[i + 5] * 6 + 0.3 * Math.sin(t * 3 + i)]} scale={k} material={bact}><capsuleGeometry args={[0.013, 0.03, 6, 12]} /></mesh>);
  }
  // 漏れ：右の壁から、皮脂・細胞・菌が周りへ広がる
  if (s.leak > 0) for (let i = 0; i < 26; i++) {
    const a = -0.9 + rs[i] * 1.6; const d = s.leak * (0.12 + rs[i + 26] * 0.38); const y0 = -0.24 - rs[i + 52] * 0.2;
    const p: V3 = [0.1 + Math.cos(a) * d, y0 + Math.sin(a) * d * 0.7, FRONT + 0.01];
    const m = i % 3 === 0 ? bact : i % 3 === 1 ? sebum : flake;
    out.push(<mesh key={'l' + i} position={p} material={m} scale={i % 3 === 0 ? 1 : 0.8}>{i % 3 === 0 ? <capsuleGeometry args={[0.013, 0.03, 6, 12]} /> : i % 3 === 1 ? <sphereGeometry args={[0.02, 12, 8]} /> : <cylinderGeometry args={[0.028, 0.028, 0.006, 12]} />}</mesh>);
  }
  return <>{out}</>;
};

/** 腫れ：表面の毛穴のまわりのふくらみ（奥半分のドーム＋切り口のふた） */
const Bump: React.FC<{red: number}> = ({red}) => {
  const m = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#f5c4b2', roughness: 0.4, clearcoat: 0.5, sheen: 0.5, sheenColor: new THREE.Color('#ffe6e0'), side: THREE.DoubleSide}), []);
  m.color.set('#f5c4b2').lerp(new THREE.Color('#ec6f73'), red * 0.85);
  const cap = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#f8d6a8', roughness: 0.35, clearcoat: 0.8}), []);
  if (red < 0.02) return null;
  const hgt = 0.2 * red;
  return (
    <group position={PORE}>
      <mesh scale={[1, hgt / 0.42, 1]} material={m} castShadow receiveShadow><sphereGeometry args={[0.42, 48, 24, Math.PI, Math.PI, 0, Math.PI / 2]} /></mesh>
      <mesh position={[0, 0, 0.002]} scale={[1, hgt / 0.42, 1]} material={m}><circleGeometry args={[0.42, 48, 0, Math.PI]} /></mesh>
      {red > 0.6 ? <mesh position={[0, hgt * 0.92, -0.06]} scale={[1, 0.6, 1]} material={cap}><sphereGeometry args={[0.06 * (red - 0.5) * 2, 20, 14]} /></mesh> : null}
    </group>
  );
};

/** 外から押す指（模式）。潰し方の説明にならないよう、近づいて止まるだけ */
const Fingers: React.FC<{k: number}> = ({k}) => {
  const skin = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#f0c3a8', roughness: 0.5, sheen: 0.6, sheenColor: new THREE.Color('#ffe2d0')}), []);
  const nail = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#fbe3dc', roughness: 0.15, clearcoat: 1}), []);
  if (k <= 0.01) return null;
  return (<>{[-1, 1].map((sd) => {
    const dir = new THREE.Vector3(-sd * 0.75, -0.35, 0.55).normalize(); const tip = new THREE.Vector3(sd * 0.36, 0.16, FRONT - 0.15);
    const base = tip.clone().addScaledVector(dir, -(0.35 + (1 - k) * 1.2)); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    return (
      <group key={sd} position={base.toArray()} quaternion={q}>
        <mesh position={[0, -0.2, 0]} material={skin} castShadow><capsuleGeometry args={[0.13, 0.7, 10, 24]} /></mesh>
        <mesh position={[0, 0.12, 0.1]} rotation={[0.25, 0, 0]} scale={[1, 1.3, 0.35]} material={nail}><sphereGeometry args={[0.085, 20, 14]} /></mesh>
      </group>
    );
  })}</>);
};

const FORMERS: Former[] = [
  {pos: [0, 6, 2], size: [8, 8], color: '#fff6f0', k: 1.5, lookAt: [0, 0, 0]},
  {pos: [-5, 2.5, 3], size: [3, 4], color: '#ffe8d6', k: 3.5, lookAt: [0, 0, 0]},
  {pos: [5, 2, -1], size: [2, 5], color: '#dbe8ff', k: 1.8, lookAt: [0, 0, 0]},
  {pos: [0, 0.5, 8], size: [6, 3], color: '#ffffff', k: 1.0, lookAt: [0, 0, 0]},
];

export const Scene: React.FC<SceneProps> = ({t, cues, amp, debug = {}}) => {
  const s = state(t, cues, amp);
  const nb = s.chars[0];
  const floor = useMemo(() => new THREE.MeshStandardMaterial({color: '#f3e4ea', roughness: 0.9}), []);
  return (
    <>
      <CameraRig pose={s.cam} />
      <color attach="background" args={['#f7e9ee']} />
      <Lightformers formers={FORMERS} base="#5a4a50" intensity={0.8} />
      <hemisphereLight args={['#fff7f2', '#b89aa0', 0.5]} />
      <directionalLight position={[-3, 5, 4.5]} intensity={2.6} color="#fff2e6" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} shadow-camera-near={0.5} shadow-camera-far={20} shadow-bias={-0.0003} shadow-normalBias={0.02} shadow-radius={4} />
      <directionalLight position={[3, 2, -3]} intensity={0.8} color="#ffd8e8" />
      <directionalLight position={[0.5, 0, 6]} intensity={0.9} color="#ffffff" />
      <mesh position={[0, BOT - 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} material={floor} receiveShadow><planeGeometry args={[30, 30]} /></mesh>
      {debug['noSkinBlock'] ? null : <SkinBlock red={s.red} crack={s.crack} />}
      {debug['noGland'] ? null : <Gland />}
      {debug['noContents'] ? null : <Contents t={t} s={s} />}
      {debug['noBump'] ? null : <Bump red={s.red} />}
      {debug['noFingers'] ? null : <Fingers k={s.fingers} />}
      {debug.noNabe ? null : <NabeHQ look="nabe" position={nb.pos} rotY={nb.rotY} scale={S} face={nb.face} talk={nb.talk} armL={nb.armL} armR={nb.armR} headYaw={nb.headYaw} headPitch={nb.headPitch}
        walk={nb.walk} walkPhase={nb.walkPhase} jump={nb.jump} t={t} />}
      {debug.noPost ? null : <PostFX focus={s.focus} bokeh={s.bokeh} focusRange={0.5} bloom={0.3} ao={1.6} debug={debug} />}
    </>
  );
};

const FONT = '"Noto Sans CJK JP", "Noto Sans JP", sans-serif';
export const Overlay: React.FC<SceneProps> = ({t, cues, amp}) => {
  const s = state(t, cues, amp); const out: JSX.Element[] = []; const P = (v: V3) => project(s.cam, v);
  const tag = (v: V3, text: string, color: string, dx = 0, dy = -90, key = text) => { const q = P(v); if (q && q.x > CONTENT.left && q.x < CONTENT.right && q.y > CONTENT.top && q.y < CONTENT.bottom) out.push(<BigLabel key={key} x={q.x + dx} y={q.y + dy} text={text} color={color} />); };
  if (s.shot === 'inside' || (s.shot === 'dive' && t > (cues['clog']?.t0 ?? 0) + 1.0)) { tag([0.25, -0.56, FRONT], '皮脂', '#C98A00', 150, 40); tag([0, -0.08, FRONT], '古い皮膚細胞', '#8A6A4A', 0, -120); }
  if (s.shot === 'poreedge') tag([0, -0.02, FRONT], '詰まる', '#8A6A4A', 120, -60);
  if (s.shot === 'bact') tag([0, -0.3, FRONT], '菌が増える', '#6A4FD0', 230, 60);
  if (s.shot === 'swell') tag([0, 0.2, FRONT - 0.1], '赤み・腫れ', '#D93A4A', 0, -140);
  if (s.shot === 'crack') tag([0.12, -0.3, FRONT], '毛包の壁', '#7A1C25', 210, -40);
  if (s.shot === 'leak') tag([0.4, -0.45, FRONT], '周りへ漏れる', '#D93A4A', 120, 80);
  if (s.label90 > 0) out.push(<BigLabel key="90" x={540} y={560} text="日本で経験する人" value="90%以上" color="#D93A4A" a={s.label90} />);
  if (s.fingers > 0.3 && s.shot === 'press') {
    const a = clamp01((s.fingers - 0.3) / 0.3);
    out.push(<div key="x" style={{position: 'absolute', left: 540, top: 600, transform: 'translate(-50%,-50%)', fontFamily: FONT, fontWeight: 900, fontSize: 260, color: '#E8243A', opacity: a, textShadow: '0 0 0 #fff, -8px -8px 0 #fff, 8px -8px 0 #fff, -8px 8px 0 #fff, 8px 8px 0 #fff'}}>×</div>);
  }
  if (s.stop > 0.3) { const q = P(add(NP3, [0, 0.62, 0])); if (q) out.push(<Bubble2D key="st" x={q.x + 170} y={q.y - 40} lines={['触らない！']} k={ease(ramp(s.stop, 0.3, 1))} tail="left" color="#E8243A" size={60} />); }
  if (s.chip > 0) out.push(<Bubble2D key="ch" x={540} y={560} lines={['繰り返す・跡が心配なら', '皮膚科に相談する選択肢も']} k={s.chip} tail="none" dark color="#14213D" size={60} />);
  if (s.rewind > 0) {
    out.push(<div key="rw" style={{position: 'absolute', inset: 0, background: 'repeating-linear-gradient(0deg, rgba(255,255,255,0.08) 0 6px, rgba(0,0,0,0.05) 6px 12px)'}} />);
    out.push(<div key="rwt" style={{position: 'absolute', left: 540, top: 520, transform: 'translate(-50%,-50%)', background: '#14213D', color: '#fff', fontFamily: FONT, fontWeight: 900, fontSize: 54, padding: '10px 34px', borderRadius: 50, opacity: Math.floor(t * 3) % 2 ? 1 : 0.75}}>⏪ 巻き戻し</div>);
  }
  return <>{out}</>;
};
