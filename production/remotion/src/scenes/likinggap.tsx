/**
 * 心理学のなぜ？ 第4回「ライキング・ギャップ」（3D強化版の試作）
 * 台本: scripts/2026-12-27_心理学_ライキングギャップ.md ／ 出典: Boothby et al. (2018) Psychological Science
 *
 * 場所（set）を時間で切りかえる：
 *   cafe  … カフェの立ち飲みテーブル（原点）。なべちゃんこと友だちが話す。好きのサイン（ハート）、見ている第三者
 *   head  … なべちゃんこの頭の中の「反省会議室」（z=-40）。小さななべちゃんこが 1→2→4→8 人に増える
 *   lab   … 実験室（x=40）。2人が5分話す → 質問の札
 *   meter … 実験室の奥。7段階の目盛りの大きなガラスの筒（高さは平均値 5.82 / 5.17 に比例。0〜7）
 *   months… 寮の部屋（x=40, z=-30）。カレンダーがめくれても2本の筒の差が残る
 * カメラ・キャラ・ピントはすべて state(t) で時間から決める。
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {CameraRig, Pose, mix, ease, easeIO, ramp, lerp, lerp3, project, clamp01} from './common';
import {Cues, SceneProps} from './index';
import {NabeHQ, Expr, aimArmHQ} from './nabeHQ';
import {Lightformers, PostFX, woodTex, plasterTex, textTex, useHeartGeo, lathe, rnd, Former} from './hq';

type V3 = [number, number, number];
const N: V3 = [-0.58, 0, 0.05], F: V3 = [0.58, 0, 0.05];
const LAB: V3 = [40, 0, 0], HEAD: V3 = [0, 0, -40], DORM: V3 = [40, 0, -30];
const ACT = 5.82, PER = 5.17; // 研究1a の平均（7段階）
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cue = (c: Cues, k: string) => c[k] ?? {t0: 0, t1: 0};
const ampAt = (amp: number[] | undefined, t: number) => (amp ? amp[Math.min(amp.length - 1, Math.max(0, Math.round(t * 30)))] ?? 0 : 0);
const chat = (t: number, ph: number) => Math.max(0, Math.sin(t * 11 + ph) * 0.5 + Math.sin(t * 7.3 + ph * 2) * 0.4); // 会話のふりの口パク

type Char = {pos: V3; rotY: number; face: Expr; talk: number; armL?: THREE.Vector3 | null; armR?: THREE.Vector3 | null; headYaw?: number; headPitch?: number; walk?: number; walkPhase?: number; lean?: number; jump?: number; scale?: number; vis?: boolean};
type State = {set: 'cafe' | 'head' | 'lab' | 'meter' | 'months'; cam: Pose; focus: V3; bokeh: number; nabe: Char; friend: Char; observer?: Char;
  cloud: number; hearts: number; heartsGlow: number; heartReach: number; pop: number; meters: number; minis: number; clock: number; cards: number; fill: number; months: number; flash: number; vf: number};

export const state = (t: number, c: Cues, amp?: number[]): State => {
  const h = cue(c, 'hook'), nm = cue(c, 'name'), hd = cue(c, 'head'), lb = cue(c, 'lab'), mt = cue(c, 'meter'), sg = cue(c, 'signal'),
    ob = cue(c, 'observer'), mo = cue(c, 'months'), fl = cue(c, 'flip'), ak = cue(c, 'askc'), nx = cue(c, 'next');
  const a = ampAt(amp, t);
  const toF = Math.PI / 2 - 0.55, toN = -Math.PI / 2 + 0.55; // 向かい合いつつ、少しカメラの方へ
  const nabe: Char = {pos: N, rotY: toF, face: 'normal', talk: chat(t, 0) * (Math.sin(t * 1.3) > 0 ? 1 : 0.1)};
  const friend: Char = {pos: F, rotY: toN, face: 'joy', talk: chat(t, 2) * (Math.sin(t * 1.3) <= 0 ? 1 : 0.1)};
  let set: State['set'] = 'cafe';
  const HOOK_A: Pose = {pos: [0.7, 1.4, 5.2], target: [0, 0.66, 0], fov: 40};
  let cam: Pose = HOOK_A; let focus: V3 = add(N, [0, 0.8, 0]); let bokeh = 3;
  let cloud = 0, hearts = 0, heartsGlow = 0.6, heartReach = 0, pop = 0, meters = 0, minis = 0, clock = 0, cards = 0, fill = 0, months = 0, flash = 0, vf = 0;
  let observer: Char | undefined;
  const MED: Pose = {pos: add(N, [Math.sin(0.6) * 3.0, 0.95, Math.cos(0.6) * 3.0]), target: add(N, [0, 0.52, 0]), fov: 40};
  const CLOSE: Pose = {pos: add(N, [0.07, 0.8, 1.5]), target: add(N, [0, 0.625, 0]), fov: 40};
  const UNDER: Pose = {pos: add(N, [1.2, 0.95, 2.7]), target: add(N, [0.05, 0.6, 0]), fov: 40};

  if (t < nm.t0) { // 冒頭：2本のメーター（到達点）
    meters = 1; const k = easeIO(ramp(t, 0.6, h.t1));
    cam = mix(HOOK_A, {pos: [0.45, 1.2, 3.9], target: [0, 0.86, 0], fov: 40}, k);
    nabe.headPitch = -0.3 * k; nabe.headYaw = 0.35 * k; nabe.face = k > 0.5 ? 'surprise' : 'normal';
    focus = [0, 1.1, 0];
  } else if (t < hd.t0) { // 名前：テーブルのまわりを回る
    const k = easeIO(ramp(t, nm.t0, nm.t1)); const ang = lerp(0.35, -0.95, k); const R = 3.0;
    cam = {pos: [Math.sin(ang) * R, 1.25 + 0.3 * k, Math.cos(ang) * R], target: [0, 0.85, 0], fov: 38}; focus = [0, 0.8, 0]; meters = 1 - ramp(t, nm.t0, nm.t0 + 0.6);
  } else if (t < hd.t0 + 1.6) { // 話したあと：友だちが手を振って去り、なべちゃんこはうつむく
    const k = ramp(t, hd.t0, hd.t0 + 1.6);
    friend.pos = [F[0] + 1.2 * ease(ramp(t, hd.t0 + 0.4, hd.t0 + 1.6)), 0, F[2] + 0.3 * k]; friend.rotY = k > 0.25 ? 1.2 : toN; friend.walk = k > 0.25 ? 1 : 0; friend.walkPhase = t * 9;
    friend.armR = k < 0.3 ? new THREE.Vector3(0.5 + 0.3 * Math.sin(t * 12), 1, 0.3) : null; friend.talk = 0;
    nabe.face = k > 0.35 ? 'down' : 'joy'; nabe.headPitch = 0.35 * ease(ramp(k, 0.3, 0.7)); nabe.talk = 0; nabe.rotY = lerp(toF, 0.6, ease(k));
    cloud = ease(ramp(k, 0.45, 1));
    cam = MED; focus = add(N, [0, 0.8, 0]);
  } else if (t < hd.t0 + 2.75) { // 頭の中へ入る
    const k = easeIO(ramp(t, hd.t0 + 1.6, hd.t0 + 2.75));
    nabe.face = 'down'; nabe.headPitch = 0.35; nabe.rotY = 0.6; nabe.talk = 0; friend.pos = [F[0] + 1.2, 0, F[2] + 0.3]; friend.rotY = 1.2; cloud = 1;
    const head = add(N, [0.0, 0.79, 0]); const into: V3 = [head[0] + Math.sin(0.6) * 0.1, head[1] + 0.02, head[2] + Math.cos(0.6) * 0.1];
    cam = mix(MED, {pos: into, target: head, fov: 60}, k);
    focus = head; bokeh = 1.5; flash = ramp(t, hd.t0 + 2.35, hd.t0 + 2.75);
  } else if (t < lb.t0) { // 反省会議室：小さななべちゃんこが倍々に増える
    set = 'head'; const k = ramp(t, hd.t0 + 2.75, hd.t1);
    flash = 1 - ramp(t, hd.t0 + 2.75, hd.t0 + 3.1);
    minis = t - (hd.t0 + 2.75);
    const ang = lerp(0.9, 0.2, easeIO(k));
    cam = {pos: add(HEAD, [Math.sin(ang) * 2.5, lerp(1.9, 1.45, k), Math.cos(ang) * 2.5]), target: add(HEAD, [0, 0.38, 0]), fov: 44}; focus = add(HEAD, [0, 0.4, 0.3]); bokeh = 2.5;
  } else if (t < mt.t0) { // 実験：2人が5分話す → 質問の札
    set = 'lab';
    const n2: V3 = add(LAB, [-0.5, 0, 0]), f2: V3 = add(LAB, [0.5, 0, 0]);
    nabe.pos = n2; friend.pos = f2; nabe.face = 'normal'; friend.face = 'normal';
    clock = ramp(t, lb.t0 + 0.4, lb.t0 + 3.6); cards = ease(ramp(t, lb.t0 + 3.8, lb.t0 + 4.4));
    if (cards > 0) { nabe.talk = 0; friend.talk = 0; nabe.face = 'think'; friend.face = 'think'; nabe.headPitch = -0.3; friend.headPitch = -0.3; nabe.rotY = 0.5; friend.rotY = -0.5;
      nabe.armR = new THREE.Vector3(-0.35, 0.6, 1); friend.armL = new THREE.Vector3(0.35, 0.6, 1); }
    const k = easeIO(ramp(t, lb.t0, lb.t1));
    cam = cards > 0 ? mix({pos: add(LAB, [0.0, 1.2, 4.0]), target: add(LAB, [0, 0.95, 0]), fov: 42}, {pos: add(LAB, [0.0, 1.15, 3.6]), target: add(LAB, [0, 0.98, 0]), fov: 42}, ramp(t, lb.t0 + 3.8, lb.t1))
      : mix({pos: add(LAB, [-1.6, 1.0, 2.3]), target: add(LAB, [0.2, 0.9, -0.3]), fov: 40}, {pos: add(LAB, [-0.9, 1.05, 2.6]), target: add(LAB, [0.3, 0.95, -0.4]), fov: 40}, k);
    focus = add(LAB, [0, 0.9, 0]);
  } else if (t < sg.t0) { // 7段階のメーター
    set = 'meter'; fill = easeIO(ramp(t, mt.t0 + 0.2, mt.t0 + 3.2));
    const base = add(LAB, [0, 0, -6]); nabe.pos = add(base, [0, 0, 1.2]); nabe.rotY = 0; nabe.face = fill > 0.6 ? 'surprise' : 'normal'; nabe.headPitch = -0.55; nabe.talk = 0;
    nabe.armR = aimArmHQ(nabe.pos, 0, add(base, [0.7, 3.5, 0]), 1, 1);
    const k = easeIO(ramp(t, mt.t0 + 3.0, mt.t1 - 0.5));
    cam = mix({pos: add(base, [0.6, 0.35, 2.6]), target: add(base, [0, 1.9, 0]), fov: 48}, {pos: add(base, [0.15, 2.4, 9.2]), target: add(base, [0, 2.05, 0]), fov: 36}, k);
    focus = k < 0.3 ? add(nabe.pos, [0, 0.8, 0]) : add(base, [0, 2, 0]); bokeh = lerp(3.5, 1.2, k);
  } else if (t < ob.t0) { // 好きのサイン：友だちから出るハートが、うつむくなべちゃんこに届かない
    cloud = 1; hearts = t - sg.t0; nabe.face = 'down'; nabe.headPitch = 0.38; nabe.talk = 0; friend.face = 'joy'; friend.talk = chat(t, 1);
    friend.armL = new THREE.Vector3(-0.6, 0.2, 0.8);
    const mid = sg.t0 + 3.0;
    cam = t < mid ? mix({pos: [-0.25, 0.88, 1.55], target: add(F, [0, 0.66, 0]), fov: 40}, {pos: [-0.15, 0.86, 1.35], target: add(F, [0, 0.66, 0]), fov: 40}, ramp(t, sg.t0, mid))
      : mix(UNDER, {pos: add(N, [1.0, 0.92, 2.4]), target: add(N, [0.05, 0.62, 0]), fov: 40}, ramp(t, mid, ob.t0));
    focus = t < mid ? add(F, [0, 0.8, 0]) : add(N, [0, 0.85, 0]); bokeh = 3.5; heartsGlow = 0.5;
  } else if (t < mo.t0) { // 第三者には見えている
    cloud = 1; hearts = t - sg.t0; nabe.face = 'down'; nabe.headPitch = 0.38; nabe.talk = 0; friend.face = 'joy'; friend.talk = chat(t, 1); heartsGlow = 1.6;
    friend.armL = new THREE.Vector3(-0.6, 0.2, 0.8);
    observer = {pos: [0.15, 0, 2.15], rotY: Math.PI, face: 'surprise', talk: 0, headPitch: 0.05, armR: new THREE.Vector3(-0.2, 0.4, 1), armL: new THREE.Vector3(0.2, 0.4, 1)};
    const mid = ob.t0 + 2.4;
    if (t < mid) { const k = easeIO(ramp(t, ob.t0, mid)); cam = mix({pos: [1.3, 2.4, 5.6], target: [0, 0.55, 0.7], fov: 40}, {pos: [0.9, 1.6, 4.7], target: [0, 0.6, 0.6], fov: 40}, k); focus = [0.15, 0.9, 2.15]; bokeh = 2.2; }
    else { vf = 1; cam = {pos: [-0.02, 0.98, 1.72], target: [0, 0.92, 0], fov: lerp(46, 40, ramp(t, mid, mo.t0))}; focus = [0, 0.9, 0]; bokeh = 1.2; }
  } else if (t < fl.t0) { // 数か月
    set = 'months'; months = ramp(t, mo.t0 + 0.3, mo.t1 - 0.3);
    nabe.pos = add(DORM, [-0.55, 0, 0.6]); friend.pos = add(DORM, [0.55, 0, 0.6]); nabe.rotY = 0.35; friend.rotY = -0.35; nabe.face = 'trouble'; friend.face = 'joy'; nabe.talk = 0; friend.talk = 0;
    const k = easeIO(ramp(t, mo.t0, mo.t1));
    cam = {pos: add(DORM, [lerp(-1.0, 0.9, k), 1.35, 4.6]), target: add(DORM, [0, 0.95, -0.4]), fov: 42}; focus = add(DORM, [0, 1.2, -0.3]); bokeh = 1.6;
  } else if (t < ak.t0) { // 反転：反省の雲がはじけて、ハートが届く
    const pk = ramp(t, fl.t0 + 0.4, fl.t0 + 1.0); pop = pk; cloud = 1 - (pk > 0 ? 1 : 0);
    hearts = t - sg.t0; heartReach = ease(ramp(t, fl.t0 + 0.9, fl.t0 + 2.4));
    nabe.face = pk < 0.2 ? 'down' : pk < 1 ? 'surprise' : 'joy'; nabe.headPitch = pk < 0.2 ? 0.38 : -0.05; nabe.jump = 0.05 * Math.max(0, Math.sin(ramp(t, fl.t0 + 1.0, fl.t0 + 1.5) * Math.PI));
    nabe.talk = 0; friend.face = 'joy'; friend.talk = 0;
    const k = easeIO(ramp(t, fl.t0, fl.t1));
    cam = t < fl.t0 + 2.6 ? mix(UNDER, {pos: add(N, [0.95, 0.9, 2.5]), target: add(N, [0.08, 0.6, 0]), fov: 40}, ramp(t, fl.t0, fl.t0 + 2.6))
      : mix({pos: [0.15, 1.0, 3.6], target: [0, 0.62, 0], fov: 40}, {pos: add(N, [0.8, 0.88, 2.2]), target: add(N, [0.1, 0.6, 0]), fov: 40}, easeIO(ramp(t, fl.t0 + 2.6, fl.t1))); focus = add(N, [0, 0.85, 0]); bokeh = 2.8;
  } else if (t < nx.t0) { // 問いかけ：なべちゃんこがこちらを向く
    const k = easeIO(ramp(t, ak.t0, ak.t0 + 0.8));
    nabe.rotY = lerp(toF, 0.05, k); nabe.face = 'think'; nabe.talk = a; nabe.armR = new THREE.Vector3(-0.4, 0.55, 1); nabe.headYaw = 0; nabe.headPitch = -0.05;
    friend.face = 'joy'; friend.talk = 0;
    cam = mix({pos: add(N, [0.8, 0.88, 2.2]), target: add(N, [0.1, 0.6, 0]), fov: 40}, CLOSE, k); focus = add(N, [0, 0.86, 0.1]); bokeh = 3.2;
  } else { // 次回：手を振って、冒頭の絵に戻る
    const k = easeIO(ramp(t, nx.t0 + 1.0, nx.t1));
    nabe.rotY = lerp(0.05, toF, ease(ramp(t, nx.t1 - 1.6, nx.t1))); nabe.face = 'joy'; nabe.talk = a;
    nabe.armL = k < 0.7 ? new THREE.Vector3(-(0.45 + 0.35 * Math.sin(t * 9)), 1, 0.25) : null;
    friend.face = 'joy'; meters = ease(ramp(t, nx.t1 - 1.4, nx.t1 - 0.3));
    cam = mix(CLOSE, HOOK_A, k); focus = add(N, [0, 0.8, 0]); bokeh = lerp(3.2, 3, k);
  }
  return {set, cam, focus, bokeh, nabe, friend, observer, cloud, hearts, heartsGlow, heartReach, pop, meters, minis, clock, cards, fill, months, flash, vf};
};

/* ---------------- 部品 ---------------- */
const M = {
  glass: () => new THREE.MeshPhysicalMaterial({color: '#ffffff', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6, depthWrite: false}),
};

/** 7段階の目盛りのガラスの筒。value は 0〜7、h は筒の高さ */
const Meter: React.FC<{pos: V3; value: number; color: string; h: number; r: number; fill: number; label?: boolean}> = ({pos, value, color, h, r, fill}) => {
  const glass = useMemo(M.glass, []);
  const liq = useMemo(() => new THREE.MeshPhysicalMaterial({color, roughness: 0.15, clearcoat: 1, emissive: new THREE.Color(color), emissiveIntensity: 0.35, transmission: 0, transparent: true, opacity: 0.92}), [color]);
  const ring = useMemo(() => new THREE.MeshStandardMaterial({color: '#3d3d46', roughness: 0.35, metalness: 0.7}), []);
  const wood = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#7a5236', roughness: 0.45, clearcoat: 0.6}), []);
  const lv = Math.max(0.001, (value / 7) * h * fill);
  return (
    <group position={pos}>
      <mesh position={[0, -0.04 * h, 0]} material={wood} castShadow receiveShadow><cylinderGeometry args={[r * 1.45, r * 1.6, 0.08 * h, 48]} /></mesh>
      <mesh position={[0, lv / 2, 0]} material={liq}><cylinderGeometry args={[r * 0.86, r * 0.86, lv, 48]} /></mesh>
      <mesh position={[0, lv, 0]} rotation={[-Math.PI / 2, 0, 0]} material={liq}><circleGeometry args={[r * 0.86, 48]} /></mesh>
      <mesh position={[0, h / 2, 0]} material={glass}><cylinderGeometry args={[r, r, h, 64, 1, true]} /></mesh>
      {[1, 2, 3, 4, 5, 6, 7].map((k) => <mesh key={k} position={[0, (k / 7) * h, 0]} rotation={[Math.PI / 2, 0, 0]} material={ring}><torusGeometry args={[r * 1.02, r * 0.035, 8, 48]} /></mesh>)}
      <mesh position={[0, h + 0.03 * h, 0]} material={wood} castShadow><cylinderGeometry args={[r * 1.15, r * 1.15, 0.05 * h, 48]} /></mesh>
    </group>
  );
};

/** なやみの雲（暗い雲のかたまり）。k=出かた、pop=はじけ */
const Cloud: React.FC<{pos: V3; k: number; pop: number; t: number}> = ({pos, k, pop, t}) => {
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#5b5f72', roughness: 0.8, sheen: 1, sheenColor: new THREE.Color('#9aa0c0')}), []);
  const balls = useMemo(() => { const r = rnd(5); return Array.from({length: 14}, () => [(r() - 0.5) * 0.5, (r() - 0.5) * 0.14, (r() - 0.5) * 0.25, 0.08 + r() * 0.07] as [number, number, number, number]); }, []);
  if (k <= 0 && pop <= 0) return null;
  if (pop > 0) {
    return <group position={pos}>{balls.map(([x, y, z, rr], i) => { const d = 1 + pop * 4; const s = (1 - pop) * rr; return s > 0.002 ? <mesh key={i} position={[x * d, y * d + pop * 0.3, z * d]} material={mat}><sphereGeometry args={[s, 16, 12]} /></mesh> : null; })}</group>;
  }
  return (
    <group position={[pos[0], pos[1] + 0.02 * Math.sin(t * 2), pos[2]]} scale={k}>
      {balls.map(([x, y, z, rr], i) => <mesh key={i} position={[x, y, z]} material={mat} castShadow><sphereGeometry args={[rr, 20, 16]} /></mesh>)}
    </group>
  );
};

/** 好きのサイン：友だちからなべちゃんこへ流れるハート。reach=0 では雲の手前で消える、1 で届く */
const Hearts: React.FC<{tt: number; glow: number; reach: number}> = ({tt, glow, reach}) => {
  const geo = useHeartGeo();
  const mats = useMemo(() => [0, 1, 2].map(() => new THREE.MeshPhysicalMaterial({color: '#ff6b8f', roughness: 0.2, clearcoat: 1, emissive: new THREE.Color('#ff4f7a'), emissiveIntensity: 0.6, transparent: true})), []);
  if (tt <= 0) return null;
  const out: JSX.Element[] = [];
  for (let i = 0; i < 9; i++) {
    const life = 2.2; const st = i * 0.45; let u = ((tt - st) % (life * 2)) / life; if (tt < st || u > 1) continue;
    const lim = lerp(0.62, 1.0, reach); if (u > lim) continue;
    const from = add(F, [-0.1, 0.95, 0.05]), to = add(N, [0.05, 1.0 + (reach > 0.5 ? -0.12 : 0.15), 0.05]);
    const p = lerp3(from, to, u); p[1] += Math.sin(u * Math.PI) * 0.22 + 0.03 * Math.sin(i * 2.1); p[2] += 0.08 * Math.sin(i * 1.7);
    const fade = Math.min(1, u * 6, (lim - u) * 8);
    const m = mats[i % 3]; m.opacity = fade; m.emissiveIntensity = 0.4 * glow + 0.2;
    out.push(<mesh key={i} geometry={geo} material={m} position={p} rotation={[0, Math.PI / 2 * 0.3, 0.2 * Math.sin(tt * 3 + i)]} scale={0.07 * (0.8 + 0.4 * Math.sin(i)) * (glow > 1 ? 1.25 : 1)} />);
  }
  return <>{out}</>;
};

/** 吹き出しの板（カメラの方を向くように少し回す） */
const Bubble: React.FC<{text: string[]; pos: V3; w: number; k: number; rotY?: number; tail?: boolean; bg?: string; fg?: string}> = ({text, pos, w, k, rotY = 0, tail = true, bg, fg}) => {
  const tex = textTex(text.join('/') + (bg ?? ''), text, {w: 1024, h: 512, size: text.length > 1 ? 112 : 130, tail, bg, fg});
  const mat = useMemo(() => new THREE.MeshBasicMaterial({map: tex, transparent: true, toneMapped: false, depthWrite: false}), [tex]);
  if (k <= 0) return null;
  return <mesh position={pos} rotation={[0, rotY, 0]} scale={[w * k, w * 0.5 * k, 1]} material={mat}><planeGeometry args={[1, 1]} /></mesh>;
};

/* ---------------- 場所 ---------------- */
const Cafe: React.FC<{s: State; t: number}> = ({s, t}) => {
  const floor = useMemo(() => new THREE.MeshPhysicalMaterial({map: woodTex('floor', [168, 112, 72], 8, [4, 4]), roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.3}), []);
  const wall = useMemo(() => new THREE.MeshStandardMaterial({map: plasterTex('wallW', [240, 226, 210], [3, 2]), roughness: 0.92}), []);
  const panel = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#6e4a33', roughness: 0.5, clearcoat: 0.3}), []);
  const top = useMemo(() => new THREE.MeshPhysicalMaterial({map: woodTex('top', [120, 78, 48], 5), roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.12}), []);
  const iron = useMemo(() => new THREE.MeshStandardMaterial({color: '#25252b', roughness: 0.35, metalness: 0.8}), []);
  const cer = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#f7f3ec', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05}), []);
  const latte = useMemo(() => new THREE.MeshStandardMaterial({color: '#c99a6b', roughness: 0.6}), []);
  const win = useMemo(() => new THREE.MeshBasicMaterial({color: new THREE.Color('#fff1d8').multiplyScalar(2.2), toneMapped: false}), []);
  const leaf = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#5d8f4e', roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color('#c8f0a0')}), []);
  const pot = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#d98a5f', roughness: 0.7}), []);
  const bulb = useMemo(() => new THREE.MeshBasicMaterial({color: new THREE.Color('#ffd9a0').multiplyScalar(3), toneMapped: false}), []);
  const shade = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#e9b44c', roughness: 0.3, metalness: 0.5, side: THREE.DoubleSide}), []);
  const cupGeo = useMemo(() => lathe([[0.0, 0.0], [0.032, 0.002], [0.04, 0.02], [0.046, 0.06], [0.047, 0.075], [0.043, 0.076], [0.04, 0.062], [0.0, 0.06]], 40), []);
  const potGeo = useMemo(() => lathe([[0, 0], [0.15, 0.0], [0.19, 0.3], [0.21, 0.33], [0.19, 0.34], [0.0, 0.3]], 40), []);
  const shadeGeo = useMemo(() => lathe([[0.02, 0.18], [0.05, 0.16], [0.14, 0.06], [0.2, 0.0]], 48), []);
  const stemGeo = useMemo(() => lathe([[0.22, 0], [0.2, 0.02], [0.05, 0.05], [0.03, 0.12], [0.03, 0.4], [0.06, 0.44], [0.0, 0.45]], 40), []);
  const leaves = useMemo(() => { const r = rnd(3); return Array.from({length: 22}, () => { const a = r() * Math.PI * 2, h = 0.4 + r() * 0.75; return {p: [Math.cos(a) * (0.08 + r() * 0.2), h, Math.sin(a) * (0.08 + r() * 0.2)] as V3, rz: (r() - 0.5) * 1.6, ry: a, s: 0.11 + r() * 0.08}; }); }, []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={floor} receiveShadow><planeGeometry args={[14, 14]} /></mesh>
      <mesh position={[0, 2.2, -2.3]} material={wall} receiveShadow><planeGeometry args={[14, 4.6]} /></mesh>
      <mesh position={[2.9, 2.2, 0]} rotation={[0, -Math.PI / 2, 0]} material={wall} receiveShadow><planeGeometry args={[14, 4.6]} /></mesh>
      <mesh position={[0, 0.32, -2.28]} material={panel} receiveShadow><boxGeometry args={[14, 0.64, 0.03]} /></mesh>
      <mesh position={[2.88, 0.32, 0]} rotation={[0, -Math.PI / 2, 0]} material={panel} receiveShadow><boxGeometry args={[14, 0.64, 0.03]} /></mesh>
      {/* 窓（光る面＋桟） */}
      <group position={[-1.35, 1.75, -2.27]}>
        <mesh material={win}><planeGeometry args={[1.5, 1.7]} /></mesh>
        {[[0, 0.86, 1.62, 0.07], [0, -0.86, 1.62, 0.07], [0.78, 0, 0.07, 1.78], [-0.78, 0, 0.07, 1.78], [0, 0, 0.04, 1.7], [0, 0.1, 1.5, 0.04]].map(([x, y, w, hh], i) =>
          <mesh key={i} position={[x, y, 0.02]} material={panel} castShadow><boxGeometry args={[w, hh, 0.05]} /></mesh>)}
      </group>
      {/* 棚と本 */}
      <group position={[1.1, 1.55, -2.18]}>
        <mesh material={panel} castShadow receiveShadow><boxGeometry args={[1.3, 0.04, 0.22]} /></mesh>
        {['#c0504d', '#4f81bd', '#e0b050', '#7aa870', '#9b6fb0', '#e07a5f'].map((cl, i) => <mesh key={i} position={[-0.5 + i * 0.12, 0.13 + (i % 2) * 0.02, 0]} rotation={[0, 0, i === 5 ? 0.25 : 0]} castShadow><boxGeometry args={[0.08, 0.22 + (i % 3) * 0.03, 0.16]} /><meshPhysicalMaterial color={cl} roughness={0.6} /></mesh>)}
        <mesh position={[0.4, 0.09, 0]} geometry={potGeo} scale={0.45} material={pot} castShadow />
      </group>
      {/* 立ち飲みテーブル */}
      <mesh geometry={stemGeo} material={iron} castShadow receiveShadow />
      <mesh position={[0, 0.47, 0]} material={top} castShadow receiveShadow><cylinderGeometry args={[0.42, 0.42, 0.04, 64]} /></mesh>
      <mesh position={[0, 0.47, 0]} rotation={[Math.PI / 2, 0, 0]} material={top}><torusGeometry args={[0.42, 0.02, 12, 64]} /></mesh>
      {[[-0.2, 0.06], [0.2, -0.04]].map(([x, z], i) => (
        <group key={i} position={[x, 0.49, z]}>
          <mesh material={cer} castShadow receiveShadow><cylinderGeometry args={[0.07, 0.065, 0.01, 40]} /></mesh>
          <mesh position={[0, 0.006, 0]} geometry={cupGeo} material={cer} castShadow />
          <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} material={latte}><circleGeometry args={[0.041, 32]} /></mesh>
          <mesh position={[i ? -0.052 : 0.052, 0.045, 0]} rotation={[0, 0, Math.PI / 2]} material={cer}><torusGeometry args={[0.018, 0.006, 8, 20, Math.PI]} /></mesh>
        </group>
      ))}
      {/* 吊りランプ */}
      <group position={[0, 1.95, 0]}>
        <mesh position={[0, 0.6, 0]} material={iron}><cylinderGeometry args={[0.004, 0.004, 1.2, 6]} /></mesh>
        <mesh geometry={shadeGeo} material={shade} castShadow />
        <mesh position={[0, 0.02, 0]} material={bulb}><sphereGeometry args={[0.045, 20, 14]} /></mesh>
        <pointLight position={[0, -0.05, 0]} intensity={2.2} distance={4} decay={1.6} color="#ffcf8f" />
      </group>
      {/* 鉢植え */}
      <group position={[2.2, 0, -1.6]}>
        <mesh geometry={potGeo} material={pot} castShadow receiveShadow />
        {leaves.map((l, i) => <mesh key={i} position={l.p} rotation={[0.3, l.ry, l.rz]} scale={[l.s, l.s * 0.22, l.s * 0.5]} material={leaf} castShadow><sphereGeometry args={[1, 16, 10]} /></mesh>)}
      </group>
      {/* 第三者の三脚カメラ */}
      {s.observer ? (
        <group position={[0, 0, 1.78]}>
          {[0, 1, 2].map((i) => { const a = i * 2.1; return <mesh key={i} position={[Math.sin(a) * 0.12, 0.4, Math.cos(a) * 0.12]} rotation={[Math.cos(a) * 0.28, 0, -Math.sin(a) * 0.28]} material={iron} castShadow><cylinderGeometry args={[0.008, 0.008, 0.85, 8]} /></mesh>; })}
          <mesh position={[0, 0.88, 0]} material={iron} castShadow><boxGeometry args={[0.16, 0.11, 0.12]} /></mesh>
          <mesh position={[0, 0.88, -0.09]} rotation={[Math.PI / 2, 0, 0]} material={iron}><cylinderGeometry args={[0.04, 0.045, 0.08, 24]} /></mesh>
          <mesh position={[0.05, 0.92, 0.065]} material={bulb}><sphereGeometry args={[0.008, 8, 6]} /></mesh>
        </group>
      ) : null}
      {s.meters > 0 ? (
        <group scale={[1, s.meters, 1]} position={[0, 0, 0]}>
          <Meter pos={[-0.17, 1.08, -0.05]} value={PER} color="#7fb3ff" h={0.52} r={0.06} fill={1} />
          <Meter pos={[0.17, 1.08, -0.05]} value={ACT} color="#ff7fa4" h={0.52} r={0.06} fill={1} />
        </group>
      ) : null}
    </group>
  );
};

const HeadRoom: React.FC<{s: State; t: number}> = ({s, t}) => {
  const floor = useMemo(() => new THREE.MeshPhysicalMaterial({map: woodTex('hfloor', [150, 96, 70], 7, [3, 3]), roughness: 0.55, clearcoat: 0.25}), []);
  const dome = useMemo(() => new THREE.MeshStandardMaterial({color: '#f1d6a4', roughness: 0.85, side: THREE.BackSide}), []);
  const top = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#8a5a3a', roughness: 0.4, clearcoat: 0.7}), []);
  const paper = useMemo(() => new THREE.MeshStandardMaterial({color: '#fbf7ee', roughness: 0.9}), []);
  const lamp = useMemo(() => new THREE.MeshBasicMaterial({color: new THREE.Color('#ffd79a').multiplyScalar(3), toneMapped: false}), []);
  const eyeWin = useMemo(() => new THREE.MeshBasicMaterial({color: new THREE.Color('#bfe0ff').multiplyScalar(1.6), toneMapped: false}), []);
  // 小さななべちゃんこ：1→2→4→8（0.55秒ごとに倍）
  const n = s.minis < 0.25 ? 1 : s.minis < 0.8 ? 2 : s.minis < 1.35 ? 4 : 8;
  const words = [['話しすぎた？'], ['変なこと', '言ったかも'], ['つまらな', 'かった？'], ['あの返し…'], ['笑い方', '変だった？'], ['しゃべり', 'すぎた…'], ['目、合わせ', 'すぎた？'], ['嫌われた', 'かも']];
  return (
    <group position={HEAD}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={floor} receiveShadow><circleGeometry args={[3.2, 64]} /></mesh>
      <mesh position={[0, 0, 0]} material={dome}><sphereGeometry args={[3.3, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      {/* 目の窓（外の光） */}
      {[-1, 1].map((sd) => <mesh key={sd} position={[sd * 0.9, 1.4, 3.05]} rotation={[0, Math.PI, 0]} material={eyeWin}><circleGeometry args={[0.5, 40]} /></mesh>)}
      <mesh position={[0, 2.6, 0]} material={lamp}><sphereGeometry args={[0.12, 20, 14]} /></mesh>
      <pointLight position={[0, 2.4, 0]} intensity={3} distance={7} decay={1.4} color="#ffd59a" castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} />
      <mesh position={[0, 0.3, 0]} material={top} castShadow receiveShadow><cylinderGeometry args={[0.62, 0.55, 0.06, 64]} /></mesh>
      <mesh position={[0, 0.14, 0]} material={top} castShadow><cylinderGeometry args={[0.06, 0.12, 0.28, 24]} /></mesh>
      {Array.from({length: 7}, (_, i) => <mesh key={i} position={[Math.sin(i * 1.3) * 0.25, 0.335 + i * 0.004, Math.cos(i * 1.3) * 0.25]} rotation={[-Math.PI / 2, 0, i * 0.7]} material={paper}><planeGeometry args={[0.16, 0.22]} /></mesh>)}
      {Array.from({length: n}, (_, i) => {
        const born = i === 0 ? 0 : i < 2 ? 0.25 : i < 4 ? 0.8 : 1.35; const pk = ease(ramp(s.minis, born, born + 0.3));
        const a = (i / n) * Math.PI * 2 + 0.4; const R = 0.95; const p: V3 = [Math.sin(a) * R, 0, Math.cos(a) * R];
        return (
          <group key={i}>
            <NabeHQ position={p} rotY={a + Math.PI} scale={0.62 * pk} face={i % 3 === 0 ? 'trouble' : 'down'} headPitch={0.3} talk={chat(t, i) * 0.6} t={t} blinkSeed={i}
              armR={new THREE.Vector3(-0.3, 0.5 + 0.2 * Math.sin(t * 5 + i), 1)} />
            <Bubble text={words[i]} pos={[p[0] * 1.1, 0.92 + (i % 2) * 0.1, p[2] * 1.1]} w={0.44} k={ease(ramp(s.minis, born + 0.15, born + 0.4))} rotY={Math.atan2(Math.sin(0.55), Math.cos(0.55))} />
          </group>
        );
      })}
    </group>
  );
};

const Lab: React.FC<{s: State; t: number; meterSet: boolean}> = ({s, t, meterSet}) => {
  const floor = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#e9eef2', roughness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.2}), []);
  const wall = useMemo(() => new THREE.MeshStandardMaterial({map: plasterTex('labW', [236, 241, 245], [3, 2]), roughness: 0.9}), []);
  const white = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#ffffff', roughness: 0.3, clearcoat: 0.6}), []);
  const dark = useMemo(() => new THREE.MeshStandardMaterial({color: '#2b2f3a', roughness: 0.4, metalness: 0.5}), []);
  const red = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#e8424f', roughness: 0.3, clearcoat: 1}), []);
  const face = useMemo(() => new THREE.MeshBasicMaterial({map: textTex('clockface', ['5分'], {w: 512, h: 512, bg: '#fffdf6', fg: '#2a2a2a', size: 120, radius: 256}), toneMapped: false}), []);
  const base = add(LAB, [0, 0, -6]);
  return (
    <group>
      <mesh position={[LAB[0], 0, LAB[2] - 3]} rotation={[-Math.PI / 2, 0, 0]} material={floor} receiveShadow><planeGeometry args={[16, 18]} /></mesh>
      <mesh position={[LAB[0], 3, LAB[2] - 7.6]} material={wall} receiveShadow><planeGeometry args={[16, 6]} /></mesh>
      <mesh position={[LAB[0], 3, LAB[2] - 1.9]} material={wall} receiveShadow visible={!meterSet}><planeGeometry args={[16, 6]} /></mesh>
      {!meterSet ? (<>
        {/* 小さな丸テーブルと、5分のタイマー */}
        <mesh position={[LAB[0], 0.22, LAB[2]]} material={white} castShadow><cylinderGeometry args={[0.04, 0.16, 0.44, 32]} /></mesh>
        <mesh position={[LAB[0], 0.46, LAB[2]]} material={white} castShadow receiveShadow><cylinderGeometry args={[0.34, 0.34, 0.035, 64]} /></mesh>
        <group position={[LAB[0], 2.0, LAB[2] - 1.85]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={dark} castShadow><cylinderGeometry args={[0.42, 0.42, 0.06, 64]} /></mesh>
          <mesh position={[0, 0, 0.032]} material={face}><circleGeometry args={[0.38, 64]} /></mesh>
          <group position={[0, 0, 0.045]} rotation={[0, 0, -s.clock * Math.PI * 2]}><mesh position={[0, 0.15, 0]} material={red}><boxGeometry args={[0.022, 0.3, 0.012]} /></mesh></group>
          {/* 経過した扇形 */}
          {s.clock > 0.002 ? <mesh position={[0, 0, 0.036]} rotation={[0, 0, Math.PI / 2]} scale={[-1, 1, 1]}><circleGeometry args={[0.37, 64, 0, s.clock * Math.PI * 2]} /><meshBasicMaterial color="#ffd0d4" transparent opacity={0.7} toneMapped={false} /></mesh> : null}
        </group>
        <Bubble text={['相手を', 'どれくらい好き？']} pos={add(LAB, [-0.4, 1.3, 0.05])} w={0.66} k={s.cards} tail bg="#ffffff" />
        <Bubble text={['どれくらい', '好かれたと思う？']} pos={add(LAB, [0.4, 1.3, 0.05])} w={0.66} k={ease(ramp(s.cards, 0.3, 1))} tail bg="#ffffff" />
      </>) : (<>
        <Meter pos={add(base, [-0.75, 0, 0])} value={PER} color="#7fb3ff" h={3.6} r={0.42} fill={s.fill} />
        <Meter pos={add(base, [0.75, 0, 0])} value={ACT} color="#ff7fa4" h={3.6} r={0.42} fill={s.fill} />
      </>)}
    </group>
  );
};

const Dorm: React.FC<{s: State; t: number}> = ({s, t}) => {
  const floor = useMemo(() => new THREE.MeshPhysicalMaterial({map: woodTex('dfloor', [190, 140, 96], 8, [3, 3]), roughness: 0.5, clearcoat: 0.3}), []);
  const wall = useMemo(() => new THREE.MeshStandardMaterial({map: plasterTex('dW', [222, 232, 240], [3, 2]), roughness: 0.9}), []);
  const board = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#8b5e3c', roughness: 0.45, clearcoat: 0.5}), []);
  const ring = useMemo(() => new THREE.MeshStandardMaterial({color: '#555', metalness: 0.8, roughness: 0.3}), []);
  const bed = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#9fc4e8', roughness: 0.9, sheen: 1, sheenColor: new THREE.Color('#ffffff')}), []);
  const bed2 = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#f2b7b7', roughness: 0.9, sheen: 1, sheenColor: new THREE.Color('#ffffff')}), []);
  const page = Math.min(2, Math.floor(s.months * 3)); const flipK = (s.months * 3) % 1;
  const pages = ['1か月目', '2か月目', '3か月目'];
  const pm = useMemo(() => pages.map((p) => new THREE.MeshStandardMaterial({map: textTex('cal' + p, [p], {w: 512, h: 512, bg: '#fffaf0', fg: '#c0392b', size: 96, radius: 20}), roughness: 0.9, })), []);
  return (
    <group position={DORM}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={floor} receiveShadow><planeGeometry args={[10, 10]} /></mesh>
      <mesh position={[0, 2, -1.6]} material={wall} receiveShadow><planeGeometry args={[10, 4]} /></mesh>
      {/* ベッド2つ */}
      <mesh position={[-1.9, 0.2, -0.9]} material={bed} castShadow receiveShadow><boxGeometry args={[1.1, 0.4, 1.3]} /></mesh>
      <mesh position={[1.9, 0.2, -0.9]} material={bed2} castShadow receiveShadow><boxGeometry args={[1.1, 0.4, 1.3]} /></mesh>
      {/* カレンダー：ページがめくれる */}
      <group position={[0, 1.95, -1.55]}>
        <mesh material={board} castShadow><boxGeometry args={[0.8, 0.85, 0.03]} /></mesh>
        <mesh position={[0, 0, 0.02]} material={pm[page]}><planeGeometry args={[0.72, 0.72]} /></mesh>
        {page < 2 ? <group position={[0, 0.36, 0.03]} rotation={[-ease(flipK) * Math.PI * 0.95, 0, 0]}><mesh position={[0, -0.36, 0]} material={pm[page]}><planeGeometry args={[0.72, 0.72]} /></mesh><mesh position={[0, -0.36, -0.002]} rotation={[0, Math.PI, 0]}><planeGeometry args={[0.72, 0.72]} /><meshStandardMaterial color="#f3ede0" roughness={0.9} /></mesh></group> : null}
        {[-0.2, 0, 0.2].map((x) => <mesh key={x} position={[x, 0.4, 0.035]} rotation={[0, Math.PI / 2, 0]} material={ring}><torusGeometry args={[0.025, 0.006, 6, 16]} /></mesh>)}
      </group>
      <Meter pos={[-0.25, 0.0, -1.3]} value={PER} color="#7fb3ff" h={1.05} r={0.1} fill={1} />
      <Meter pos={[0.25, 0.0, -1.3]} value={ACT} color="#ff7fa4" h={1.05} r={0.1} fill={1} />
    </group>
  );
};

const FORMERS: Former[] = [
  {pos: [0, 6, 0], size: [8, 8], color: '#fff3e6', k: 1.4, lookAt: [0, 0, 0]},
  {pos: [-5, 2.2, -3], size: [3, 3.5], color: '#ffe0b0', k: 4.5, lookAt: [0, 1, 0]},
  {pos: [6, 2, 1], size: [2, 5], color: '#d4e4ff', k: 1.8, lookAt: [0, 1, 0]},
  {pos: [0, 1.4, 7], size: [6, 2], color: '#ffffff', k: 0.7, lookAt: [0, 1, 0]},
];

export const Scene: React.FC<SceneProps> = ({t, cues, amp}) => {
  const s = state(t, cues, amp);
  const keyTarget = s.set === 'cafe' ? [0, 0.5, 0] : s.set === 'head' ? HEAD : s.set === 'months' ? DORM : s.set === 'meter' ? add(LAB, [0, 1.5, -6]) : LAB;
  const keyPos: V3 = add(keyTarget as V3, s.set === 'meter' ? [-4, 7, 5] : [-3.2, 4.5, 3.2]);
  const shadowBox = s.set === 'meter' ? 4.5 : 2.6;
  const bg = s.set === 'head' ? '#2b1d18' : s.set === 'lab' || s.set === 'meter' ? '#e6ecf1' : '#efe2d4';
  const nb = s.nabe, fr = s.friend;
  return (
    <>
      <CameraRig pose={s.cam} />
      <color attach="background" args={[bg]} />
      <Lightformers formers={FORMERS} base={s.set === 'head' ? '#2a1d16' : '#4a3d36'} intensity={s.set === 'head' ? 0.35 : 0.7} />
      <hemisphereLight args={['#fff5ec', '#8a6b5a', s.set === 'head' ? 0.12 : 0.35]} />
      <directionalLight position={keyPos} intensity={s.set === 'head' ? 0.5 : 2.6} color="#fff0de" castShadow
        shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-shadowBox} shadow-camera-right={shadowBox} shadow-camera-top={shadowBox} shadow-camera-bottom={-shadowBox}
        shadow-camera-near={0.5} shadow-camera-far={30} shadow-bias={-0.0003} shadow-normalBias={0.02} shadow-radius={4}>
        <object3D attach="target" position={keyTarget as V3} />
      </directionalLight>
      <directionalLight position={add(keyTarget as V3, [3, 2.5, -3])} intensity={0.9} color="#ffd6e6" />
      {s.set === 'cafe' ? (<>
        <Cafe s={s} t={t} />
        <Cloud pos={add(N, [0.05, 1.32, 0])} k={s.cloud} pop={s.pop} t={t} />
        {s.cloud > 0.6 && s.hearts <= 0 ? <Bubble text={['話しすぎた？']} pos={add(N, [0.05, 1.32, 0.16])} w={0.42} k={ease(ramp(s.cloud, 0.6, 1))} tail={false} bg="#e9ebf5" fg="#3a3f5a" rotY={0.6} /> : null}
        <Hearts tt={s.hearts} glow={s.heartsGlow} reach={s.heartReach} />
        <NabeHQ look="nabe" position={nb.pos} rotY={nb.rotY} face={nb.face} talk={nb.talk} armL={nb.armL} armR={nb.armR} headYaw={nb.headYaw} headPitch={nb.headPitch} walk={nb.walk} walkPhase={nb.walkPhase} jump={nb.jump} t={t} />
        <NabeHQ look="friend" position={fr.pos} rotY={fr.rotY} face={fr.face} talk={fr.talk} armL={fr.armL} armR={fr.armR} headPitch={fr.headPitch} walk={fr.walk} walkPhase={fr.walkPhase} t={t} blinkSeed={2} />
        {s.observer ? <NabeHQ look="observer" position={s.observer.pos} rotY={s.observer.rotY} face={s.observer.face} armL={s.observer.armL} armR={s.observer.armR} headPitch={s.observer.headPitch} t={t} blinkSeed={4} /> : null}
      </>) : null}
      {s.set === 'head' ? <HeadRoom s={s} t={t} /> : null}
      {s.set === 'lab' || s.set === 'meter' ? (<>
        <Lab s={s} t={t} meterSet={s.set === 'meter'} />
        <NabeHQ look="nabe" position={nb.pos} rotY={nb.rotY} face={nb.face} talk={nb.talk} armL={nb.armL} armR={nb.armR} headPitch={nb.headPitch} t={t} />
        {s.set === 'lab' ? <NabeHQ look="friend" position={fr.pos} rotY={fr.rotY} face={fr.face} talk={fr.talk} armL={fr.armL} armR={fr.armR} headPitch={fr.headPitch} t={t} blinkSeed={2} /> : null}
      </>) : null}
      {s.set === 'months' ? (<>
        <Dorm s={s} t={t} />
        <NabeHQ look="nabe" position={nb.pos} rotY={nb.rotY} face={nb.face} t={t} />
        <NabeHQ look="friend" position={fr.pos} rotY={fr.rotY} face={fr.face} t={t} blinkSeed={2} />
      </>) : null}
      <PostFX focus={s.focus} bokeh={s.bokeh} focusRange={s.set === 'meter' ? 2.5 : 0.7} bloom={s.set === 'head' ? 0.6 : 0.4} ao={2.0} />
    </>
  );
};

/* ---------------- 2Dの重ね（3D座標に合わせたラベル） ---------------- */
const FONT = '"Noto Sans CJK JP", "Noto Sans JP", sans-serif';
const Label: React.FC<{x: number; y: number; text: string; sub?: string; color: string; a?: number}> = ({x, y, text, sub, color, a = 1}) => (
  <div style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%,-50%)', opacity: a, textAlign: 'center', fontFamily: FONT, fontWeight: 900}}>
    <div style={{background: color, color: '#fff', fontSize: 34, padding: '8px 22px', borderRadius: 40, boxShadow: '0 6px 16px rgba(0,0,0,.3)', whiteSpace: 'nowrap'}}>{text}</div>
    {sub ? <div style={{marginTop: 6, fontSize: 62, color: '#fff', textShadow: '0 0 10px rgba(0,0,0,.6), 0 3px 6px rgba(0,0,0,.6)'}}>{sub}</div> : null}
  </div>
);
export const Overlay: React.FC<SceneProps> = ({t, cues, amp}) => {
  const s = state(t, cues, amp); const out: JSX.Element[] = [];
  const lbl = (p: V3, text: string, color: string, sub?: string, a = 1, dy = 0) => { const q = project(s.cam, p); if (q && q.y > 230 && q.y < 1120) out.push(<Label key={text + (sub ?? '')} x={Math.min(900, Math.max(180, q.x))} y={q.y + dy} text={text} sub={sub} color={color} a={a} />); };
  if (s.set === 'cafe' && s.meters > 0.6 && t < (cues['name']?.t0 ?? 0)) {
    const k = clamp01((t - 0.3) / 0.4);
    lbl([-0.17, 1.02, -0.05], '予想', '#3d7bd9', undefined, k); lbl([0.17, 1.02, -0.05], '実際', '#e0457b', undefined, k);
  }
  if (s.set === 'meter') {
    const base = add(LAB, [0, 0, -6]); const k = clamp01((s.fill - 0.85) / 0.15);
    lbl(add(base, [-0.75, 3.95, 0]), '本人の予想', '#3d7bd9', k > 0 ? `平均${(PER).toFixed(1)}` : undefined, 1, -30);
    lbl(add(base, [0.75, 3.95, 0]), '相手の実際の好意', '#e0457b', k > 0 ? `平均${(ACT).toFixed(1)}` : undefined, 1, -30);
    for (const v of [1, 4, 7]) { const q = project(s.cam, add(base, [1.35, (v / 7) * 3.6, 0])); if (q && q.y > 230 && q.y < 1120) out.push(<div key={'tk' + v} style={{position: 'absolute', left: q.x, top: q.y - 22, fontFamily: FONT, fontWeight: 900, fontSize: 36, color: '#4a5260'}}>{v}</div>); }
    const q = project(s.cam, add(base, [1.35, 4.15, 0])); if (q && q.y > 230) out.push(<div key="sc" style={{position: 'absolute', left: q.x - 30, top: q.y - 30, fontFamily: FONT, fontWeight: 700, fontSize: 28, color: '#4a5260'}}>7段階</div>);
  }
  if (s.set === 'months') { lbl(add(DORM, [-0.25, 1.25, -1.3]), '予想', '#3d7bd9'); lbl(add(DORM, [0.25, 1.25, -1.3]), '実際', '#e0457b', undefined, 1, -40); }
  if (s.vf > 0) {
    const C = '#ffffff'; const B = (st: React.CSSProperties) => <div style={{position: 'absolute', width: 90, height: 90, ...st}} />;
    out.push(<div key="vf" style={{position: 'absolute', inset: 0}}>
      {B({left: 80, top: 330, borderLeft: `8px solid ${C}`, borderTop: `8px solid ${C}`})}{B({right: 80, top: 330, borderRight: `8px solid ${C}`, borderTop: `8px solid ${C}`})}
      {B({left: 80, top: 1040, borderLeft: `8px solid ${C}`, borderBottom: `8px solid ${C}`})}{B({right: 80, top: 1040, borderRight: `8px solid ${C}`, borderBottom: `8px solid ${C}`})}
      <div style={{position: 'absolute', left: 120, top: 380, fontFamily: FONT, fontWeight: 900, fontSize: 40, color: '#fff', display: 'flex', alignItems: 'center', gap: 12, textShadow: '0 2px 6px rgba(0,0,0,.6)'}}>
        <span style={{width: 26, height: 26, borderRadius: 13, background: '#ff3b3b', opacity: Math.floor(t * 2) % 2 ? 1 : 0.3}} />REC</div>
    </div>);
  }
  if (s.flash > 0) out.push(<div key="fl" style={{position: 'absolute', inset: 0, background: '#fff8ee', opacity: s.flash}} />);
  return <>{out}</>;
};
