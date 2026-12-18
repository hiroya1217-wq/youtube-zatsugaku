/**
 * 体のウソ常識「舌の味覚地図」3Dキャラ版。なべちゃんこ（3D, nabe3d.tsx）が舌の上を歩き、指さし・タッチ・ジャンプで実演する。
 * 明るいスタジオ（studio.tsx：環境光の映り込み・柔らかい影・縁取りの光）、つやのある舌。
 * 台本の行（vis）は tongue3d.tsx と同じ: map → lie → hist1 → hist2 → fact1 → fact2 → ask1 → ask2
 * 数字は台本の「1901年」「1940年代」だけ。棒グラフに目盛りの数字は出さない。
 */
import React, {useMemo, useLayoutEffect, useRef} from 'react';
import * as THREE from 'three';
import {Cues} from './index';
import {CameraRig, Pose, mix, ease, easeIO, ramp, clamp01, lerp, project} from './common';
import {outline} from '../Short3D';
import {Studio} from './studio';
import {Nabechanko, ARM, aimArm, Expr} from './nabe3d';
import {surf, halfW, TASTES, ZONES, BAR_X, SMALL, BIG, LEN, makeTongueGeo} from './tongue3d';

const FONT = '"Noto Sans CJK JP", sans-serif';
const cueOr = (c: Cues, k: string, d: number) => c[k] ?? {t0: d, t1: d + 2};
const CS = 0.42;                    // キャラの大きさ（舌の長さ 3.4 に対して）
const BAR_V = 0.42;                 // 棒グラフを立てる位置（舌の真ん中あたり）
const barPos = (k: number): [number, number, number] => { const u = BAR_X[k] / 1.0; const [x, y, z] = surf(u * 0.95, BAR_V); return [x, y, z]; };
const on = (u: number, v: number): [number, number, number] => surf(u, v);

// ---------- キャラの動き（時間の関数） ----------
type K = {t: number; u: number; v: number};
const lerpPath = (keys: K[], t: number) => {
  if (t <= keys[0].t) return {u: keys[0].u, v: keys[0].v, moving: 0, dir: 0};
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1], b = keys[i];
    if (t <= b.t) {
      const k = easeIO((t - a.t) / Math.max(1e-3, b.t - a.t)); const d = Math.hypot(b.u - a.u, b.v - a.v);
      const pa = on(a.u, a.v), pb = on(b.u, b.v);
      return {u: lerp(a.u, b.u, k), v: lerp(a.v, b.v, k), moving: d > 0.01 ? Math.sin(Math.PI * Math.min(1, k * 1.0)) > 0 ? 1 : 0 : 0, dir: Math.atan2(pb[0] - pa[0], pb[2] - pa[2])};
    }
  }
  const l = keys[keys.length - 1]; return {u: l.u, v: l.v, moving: 0, dir: 0};
};
const lerpAngle = (a: number, b: number, k: number) => { let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

export const state = (t: number, c: Cues) => {
  const mp = cueOr(c, 'map', 0), li = cueOr(c, 'lie', 3), h1 = cueOr(c, 'hist1', 6), h2 = cueOr(c, 'hist2', 15), f1 = cueOr(c, 'fact1', 28), f2 = cueOr(c, 'fact2', 37), a1 = cueOr(c, 'ask1', 42), a2 = cueOr(c, 'ask2', 47);
  // 舌の上を歩く道すじ
  const keys: K[] = [
    {t: 0, u: 0.42, v: 0.82}, {t: h1.t0 + 0.4, u: 0.42, v: 0.82}, {t: h1.t0 + 3.0, u: -0.05, v: 0.6},
    {t: h2.t0 + 0.8, u: -0.05, v: 0.6}, {t: h2.t0 + 2.4, u: 0.05, v: 0.72},
    {t: f1.t0 + 0.6, u: 0.05, v: 0.72}, {t: f2.t0 - 0.3, u: 0.2, v: 0.3},
    {t: a1.t0 + 0.4, u: 0.2, v: 0.3}, {t: a1.t0 + 2.6, u: 0.3, v: 0.8},
  ];
  const P = lerpPath(keys, t); const pos = on(P.u, P.v);
  const walking = P.moving;
  const walkPhase = t * 11;
  // 向き：歩くときは進む方向、止まると見せたい方向
  const faceCam = 0.35;
  let rotY = faceCam;
  if (walking) rotY = P.dir;
  else if (t >= h1.t0 + 3.0 && t < f1.t0) rotY = 0.45;            // 棒の前で、こちら（カメラ）を向く
  else if (t >= f2.t0 - 0.3 && t < a1.t0 + 0.4) rotY = 0.5;
  // 表情と手
  let face: Expr = 'normal'; let armL: THREE.Vector3 | null = null, armR: THREE.Vector3 | null = null; let lean = 0, jump = 0, steam = 1;
  const tgt = (u: number, v: number, dy = 0.06): [number, number, number] => { const p = on(u, v); return [p[0], p[1] + dy, p[2]]; };
  if (t < mp.t1 - 0.6) { face = 'normal'; armR = aimArm(pos, rotY, tgt(0, 0.95), 0.52, CS); }                 // 「舌の先は甘い」：足もとを指す
  else if (t < li.t0) { face = 'normal'; armR = aimArm(pos, rotY, tgt(0, 0.1, 0.3), 0.52, CS); }               // 「奥は苦い」：奥を指す
  else if (t < h1.t0) {                                                                                       // 「実はウソ」：ジャンプ → 地図が崩れる
    const jk = ramp(t, li.t0 + 0.2, li.t0 + 0.9); jump = Math.sin(jk * Math.PI) * 0.28;
    face = t > li.t0 + 0.8 ? 'surprise' : 'joy'; armL = ARM.up(-1, t); armR = ARM.up(1, t); steam = 1.15;
  } else if (t < h2.t0) {                                                                                     // 1901年：棒にさわる
    face = 'think';
    if (t > h1.t0 + 3.2) { armL = aimArm(pos, rotY, barPos(1).map((x, i) => (i === 1 ? x + 0.35 : x)) as any, 0.52, CS, -1); }
  } else if (t < f1.t0) {                                                                                     // 1940年代：棒が伸びて驚く → 地図を指す
    const mor = ramp(t, h2.t0 + (h2.t1 - h2.t0) * 0.6, h2.t1);
    if (mor < 0.05) { face = 'surprise'; armL = ARM.up(-1, t); armR = ARM.up(1, t); steam = 1.2; }
    else { face = 'think'; armR = aimArm(pos, rotY, tgt(-0.72, 0.68), 0.52, CS); }
  } else if (t < f2.t0) {                                                                                     // 受容体にタッチしながら奥へ
    face = 'joy'; const side = Math.sin(t * 2.2) > 0 ? 1 : -1;
    if (side > 0) armR = ARM.down(1).add(new THREE.Vector3(0.6, 0.2, 0.5)); else armL = ARM.down(-1).add(new THREE.Vector3(-0.6, 0.2, 0.5));
    lean = 0.1;
  } else if (t < a1.t0) { face = 'joy'; armL = ARM.out(-1); armR = ARM.out(1); }                                // 「専用の区域はない」：両手を広げる
  else if (t < a2.t0) { face = 'think'; if (!walking) armR = aimArm(pos, rotY, tgt(0, 0.9, 0.08), 0.52, CS); } // コーヒー豆を指す
  else { face = 'joy'; armR = ARM.wave(1, t); }                                                                // こちらに手をふる
  // 話している間は口が動く
  const talking = Object.values(c).some((q) => t > q.t0 + 0.05 && t < q.t1 - 0.35);
  const talk = talking ? 0.25 + 0.5 * Math.abs(Math.sin(t * 13)) * Math.abs(Math.sin(t * 5.3)) : 0;

  // 地図・棒グラフ・受容体・豆
  const crumble = ease(ramp(t, li.t0 + 0.9, li.t0 + 2.3)) * (t > h1.t0 ? 0 : 1);
  const bars = ease(ramp(t, h1.t0 + 0.3, h1.t0 + 1.4)) * (1 - ease(ramp(t, f1.t0 - 0.2, f1.t0 + 0.4)));
  const exag = easeIO(ramp(t, h2.t0 + 0.5, h2.t0 + (h2.t1 - h2.t0) * 0.55));
  const morph = easeIO(ramp(t, h2.t0 + (h2.t1 - h2.t0) * 0.6, h2.t1 + 0.4));
  const mapBack = ease(ramp(t, a2.t0 + (a2.t1 - a2.t0) * 0.5, a2.t1));
  const mapA = t < li.t0 + 0.9 ? 1 : t < h1.t0 ? 1 - crumble : t < h2.t0 ? 0 : t < f1.t0 ? morph * (1 - ease(ramp(t, f1.t0 - 0.3, f1.t0 + 0.4))) : mapBack;
  const receptors = ease(ramp(t, f1.t0 + 0.2, f1.t0 + 1.4)) * (1 - mapBack);
  const bean = ease(ramp(t, a1.t0 + 0.1, a1.t0 + 0.9));

  // カメラ
  const cp = [pos[0], pos[1] + 0.22, pos[2]];
  const HERO: Pose = {pos: [1.7, 2.3, 4.2], target: [0, 0.1, 0.35], fov: 42};
  const OPEN: Pose = {pos: [0.9, 1.25, 3.2], target: [0, 0.15, 0.6], fov: 42};          // 冒頭：地図となべちゃんこ
  const MID: Pose = {pos: [cp[0] + 1.0, cp[1] + 0.75, cp[2] + 1.75], target: [cp[0] - 0.15, cp[1] - 0.14, cp[2] - 0.4], fov: 44};
  const MACRO: Pose = {pos: [cp[0] + 0.42, cp[1] + 0.07, cp[2] - 0.8], target: [cp[0], cp[1] - 0.02, cp[2] + 0.15], fov: 50};   // 前から：顔と、足もとのつぶつぶ
  const UP: Pose = {pos: [cp[0] + 0.9, cp[1] + 1.7, cp[2] + 2.3], target: [cp[0], cp[1], cp[2] - 0.2], fov: 44};
  const bp = surf(0, 0.92); const mid = [(cp[0] + bp[0]) / 2, (cp[1] + bp[1]) / 2, (cp[2] + bp[2]) / 2];
  const TIP: Pose = {pos: [mid[0] + 0.7, mid[1] + 0.95, mid[2] + 2.0], target: [mid[0], mid[1] - 0.05, mid[2]], fov: 40};
  const seq: [number, Pose][] = [[0, OPEN], [mp.t1 - 0.6, HERO], [h1.t0 + 0.2, MID], [f1.t0 + 0.2, MACRO], [f2.t0, UP], [a1.t0 + 0.6, TIP], [a2.t0 + (a2.t1 - a2.t0) * 0.45, HERO]];
  let pose = seq[0][1];
  for (let i = 1; i < seq.length; i++) pose = mix(pose, seq[i][1], easeIO(ramp(t, seq[i][0], seq[i][0] + 1.3)));
  return {pose, pos, rotY, walking, walkPhase, face, armL, armR, lean, jump, steam, talk, crumble, bars, exag, morph, mapA, receptors, bean, mapBack};
};

// ---------- テクスチャ ----------
const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d')!; draw(g);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const letter = (s: string, col: string) => tex(128, 128, (g) => {
  g.font = `900 96px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = '#3a2430'; g.strokeText(s, 64, 70); g.fillStyle = col; g.fillText(s, 64, 70);
});
const tongueTex = () => { const t = tex(512, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#d9707e'); gr.addColorStop(1, '#ee96a0'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${230 + rnd() * 25},${150 + rnd() * 50},${160 + rnd() * 40},0.35)`; g.beginPath(); g.arc(rnd() * 512, rnd() * 512, 1 + rnd() * 3, 0, 7); g.fill(); }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

const usePoints = () => useMemo(() => {
  let s = 77; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pap: [number, number, number][] = [], rec: {p: [number, number, number]; k: number}[] = [];
  for (let i = 0; i < 1500; i++) { const u = rnd() * 1.9 - 0.95, v = 0.05 + rnd() * 0.93; if (halfW(v) < 0.05) continue; pap.push(surf(u, v)); }
  for (let i = 0; i < 480; i++) { const u = rnd() * 1.8 - 0.9, v = 0.06 + rnd() * 0.9; rec.push({p: surf(u, v), k: i % 4}); }
  return {pap, rec};
}, []);

const Papillae: React.FC<{pts: [number, number, number][]}> = ({pts}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => { const m = new THREE.Matrix4(); pts.forEach((p, i) => { m.makeTranslation(p[0], p[1] + 0.004, p[2]); ref.current!.setMatrixAt(i, m); }); ref.current!.instanceMatrix.needsUpdate = true; }, [pts]);
  return <instancedMesh ref={ref} args={[undefined as any, undefined as any, pts.length]} castShadow receiveShadow><sphereGeometry args={[0.03, 12, 8]} /><meshPhysicalMaterial color="#f2a2ad" roughness={0.35} clearcoat={0.8} clearcoatRoughness={0.25} /></instancedMesh>;
};

/** 受容体：キャラが近くを通ると、ふくらんで光る */
const Receptors: React.FC<{rec: {p: [number, number, number]; k: number}[]; a: number; t: number; near: [number, number, number]}> = ({rec, a, t, near}) => {
  const refs = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  const groups = useMemo(() => [0, 1, 2, 3].map((k) => rec.filter((r) => r.k === k)), [rec]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    groups.forEach((g, k) => g.forEach((r, i) => {
      const d = Math.hypot(r.p[0] - near[0], r.p[2] - near[2]); const glow = Math.max(0, 1 - d / 0.35);
      const sc = a * (1 + 0.12 * Math.sin(t * 4 + i) + 0.9 * glow); m.makeScale(sc, sc, sc); m.setPosition(r.p[0], r.p[1] + 0.05 + 0.04 * glow, r.p[2]); refs[k].current!.setMatrixAt(i, m);
    }));
    refs.forEach((r) => (r.current!.instanceMatrix.needsUpdate = true));
  });
  return <>{groups.map((g, k) => (
    <instancedMesh key={k} ref={refs[k]} args={[undefined as any, undefined as any, g.length]} castShadow>
      <sphereGeometry args={[0.028, 16, 12]} /><meshPhysicalMaterial color={TASTES[k].col} emissive={TASTES[k].col} emissiveIntensity={0.35} roughness={0.2} clearcoat={1} />
    </instancedMesh>
  ))}</>;
};

export const Scene: React.FC<{t: number; cues: Cues}> = ({t, cues}) => {
  const s = state(t, cues);
  const tt = useMemo(() => ({tongue: tongueTex(), letters: TASTES.map((x) => letter(x.label, x.col)), geo: makeTongueGeo(-0.22)}), []);
  const {pap, rec} = usePoints();
  const h1 = cueOr(cues, 'hist1', 6), f1 = cueOr(cues, 'fact1', 28);
  const tiles = ZONES.map(([k, u, v, du, dv], i) => {
    const [x, y, z] = surf(u, v); const w = Math.max(0.2, du * halfW(v) * 1.4), d = dv * LEN;
    let px = x, py = y + 0.05, pz = z, rx = 0, rz = 0;
    if (s.crumble > 0) { const c = s.crumble; px += (u || 0.3) * c * 1.4; py += Math.sin(c * Math.PI) * 0.9 - c * c * 2.6; rx = c * (2 + i); rz = c * (1.5 - i * 0.4); }
    const bp = barPos(k); const bh = lerp(SMALL[k], BIG[k], s.exag) * 0.75;
    const m = t >= h1.t0 && t < f1.t1 ? s.morph : 1;
    return {k, i, pos: [lerp(bp[0], px, m), lerp(bp[1] + bh / 2, py, m), lerp(bp[2], pz, m)] as [number, number, number],
      scale: [lerp(0.26, w, m), lerp(bh, 0.07, m), lerp(0.26, d, m)] as [number, number, number], rot: [rx, 0, rz] as [number, number, number]};
  });
  const beanP: [number, number, number] = (() => { const [x, y, z] = surf(0, 0.92); return [x, y + 0.07 + (1 - s.bean) * 1.6, z]; })();
  return (
    <>
      <Studio floorY={-0.55} shadowBox={3} keyPos={[2.5, 5, 3.5]} />
      <CameraRig pose={s.pose} />
      {/* 台座 */}
      <mesh position={[0, -0.39, 0]} receiveShadow castShadow><cylinderGeometry args={[2.3, 2.4, 0.32, 96]} /><meshPhysicalMaterial color="#f6efe9" roughness={0.35} clearcoat={0.6} /></mesh>
      <mesh geometry={tt.geo} castShadow receiveShadow>
        <meshPhysicalMaterial map={tt.tongue} roughness={0.42} clearcoat={0.85} clearcoatRoughness={0.22} sheen={0.4} sheenColor="#ffd0d8" side={THREE.DoubleSide} />
      </mesh>
      <Papillae pts={pap} />
      {s.receptors > 0.01 ? <Receptors rec={rec} a={s.receptors} t={t} near={s.pos} /> : null}
      {s.bars > 0.01 && s.morph < 0.999 ? BAR_X.map((_, k) => {
        const bp = barPos(k); return (
          <sprite key={k} position={[bp[0], bp[1] + lerp(SMALL[k], BIG[k], s.exag) * 0.75 + 0.16, bp[2]]} scale={[0.26 * s.bars, 0.26 * s.bars, 1]}>
            <spriteMaterial map={tt.letters[k]} transparent depthWrite={false} opacity={1 - s.morph} />
          </sprite>);
      }) : null}
      {tiles.map((x) => {
        const fromBar = x.i === 0 || x.i === 1 || x.i === 3 || x.i === 5;
        if (!(s.mapA > 0.01 || (s.bars > 0.01 && fromBar))) return null;
        const a = s.bars > 0.01 && t < f1.t0 ? (fromBar ? s.bars : s.morph) : s.mapA;
        return (
          <group key={x.i} position={x.pos} rotation={x.rot}>
            <mesh scale={[x.scale[0], x.scale[1] * Math.max(0.02, a), x.scale[2]]} castShadow receiveShadow><boxGeometry args={[1, 1, 1]} />
              <meshPhysicalMaterial color={TASTES[x.k].col} roughness={0.3} clearcoat={0.9} transparent opacity={Math.min(1, a * 1.2)} /></mesh>
            {x.scale[1] < 0.2 ? <sprite position={[0, 0.16, 0]} scale={[0.3 * a, 0.3 * a, 1]}><spriteMaterial map={tt.letters[x.k]} transparent depthWrite={false} opacity={a} /></sprite> : null}
          </group>
        );
      })}
      {s.bean > 0.01 ? (
        <group position={beanP} rotation={[0.3, 0.6, 0]}>
          <mesh scale={[0.12, 0.075, 0.17]} castShadow><sphereGeometry args={[1, 40, 24]} /><meshPhysicalMaterial color="#4a2a12" roughness={0.3} clearcoat={0.8} /></mesh>
          <mesh position={[0, 0.07, 0]} scale={[0.01, 0.01, 0.14]}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#1e0f05" /></mesh>
        </group>
      ) : null}
      <Nabechanko position={s.pos} rotY={s.rotY} scale={CS} walk={s.walking} walkPhase={s.walkPhase} armL={s.armL} armR={s.armR}
        face={s.face} talk={s.talk} lean={s.lean} jump={s.jump} steam={s.steam} t={t} />
    </>
  );
};

const Label: React.FC<{x: number; y: number; text: string; size?: number; color?: string; opacity?: number; bg?: string}> = ({x, y, text, size = 50, color = '#fff', opacity = 1, bg}) => (
  <div style={{position: 'absolute', left: x - 500, top: y - size * 0.7, width: 1000, textAlign: 'center', opacity}}>
    <span style={{fontFamily: FONT, fontWeight: 900, fontSize: size, color, textShadow: bg ? 'none' : outline(Math.round(size / 10)), background: bg, padding: bg ? '8px 28px' : 0, borderRadius: 40, whiteSpace: 'nowrap', boxShadow: bg ? '0 6px 16px rgba(0,0,0,.25)' : 'none'}}>{text}</span>
  </div>
);

export const Overlay: React.FC<{t: number; cues: Cues}> = ({t, cues}) => {
  const s = state(t, cues); const P = (v: [number, number, number]) => project(s.pose, v);
  const h1 = cueOr(cues, 'hist1', 6), h2 = cueOr(cues, 'hist2', 15), f1 = cueOr(cues, 'fact1', 28), a1 = cueOr(cues, 'ask1', 42), a2 = cueOr(cues, 'ask2', 47);
  const out: React.ReactNode[] = [];
  const y1 = ramp(t, h1.t0 + 0.6, h1.t0 + 0.9) * (1 - ramp(t, h2.t0 - 0.1, h2.t0 + 0.2));
  if (y1 > 0) out.push(<Label key="y1" x={540} y={420} text="1901年：感じやすさの小さな差" size={54} color="#1a1a2e" bg="#9fd3ff" opacity={y1} />);
  const y2 = ramp(t, h2.t0 + 0.2, h2.t0 + 0.5) * (1 - ramp(t, f1.t0 - 0.3, f1.t0));
  if (y2 > 0) out.push(<Label key="y2" x={540} y={420} text="1940年代：差が誇張されて地図に" size={54} color="#ffffff" bg="#e8424f" opacity={y2} />);
  const ar = s.receptors * (1 - ramp(t, a1.t0 - 0.3, a1.t0));
  if (ar > 0.02) out.push(
    <div key="leg" style={{position: 'absolute', top: 380, width: '100%', display: 'flex', justifyContent: 'center', gap: 18, opacity: ar}}>
      {TASTES.map((x) => <span key={x.key} style={{fontFamily: FONT, fontWeight: 900, fontSize: 40, color: '#1a1a2e', background: x.col, padding: '6px 20px', borderRadius: 30, boxShadow: '0 4px 12px rgba(0,0,0,.2)'}}>{x.name}</span>)}
    </div>);
  const ab = ramp(t, a1.t0 + 1.0, a1.t0 + 1.3) * (1 - ramp(t, a2.t0 + (a2.t1 - a2.t0) * 0.4, a2.t0 + (a2.t1 - a2.t0) * 0.5));
  if (ab > 0) { const [x, y, z] = surf(0, 0.92); const q = P([x, y + 0.25, z]); if (q) out.push(<Label key="b" x={Math.min(Math.max(q.x, 300), 780)} y={Math.max(q.y - 40, 420)} text="舌の先に、苦いもの" size={50} opacity={ab} />); }
  return <>{out}</>;
};
