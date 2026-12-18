/**
 * ライキング・ギャップ（3D強化版）の「時間 → 場面の状態」。React を使わないので、node のチェック（tools/framecheck.mjs）からも呼べる。
 * 方針（2026-12-18 ユーザー指示の10項目）:
 *  - キャラの位置・向き・腕・首は、同じショットの中では連続に動かす（突然の跳びを作らない）
 *  - ショットは約3秒ごとに切りかえる。場所（set）が変わるところは Overlay で短い白のディップを入れる
 *  - 寄りでも顔・帽子・手は画面の内側に余白を残す（tools/framecheck.mjs で確認）
 */
import * as THREE from 'three';
import {Pose, mix, ease, easeIO, ramp, lerp, lerp3, clamp01} from './math';
import type {Expr} from './nabeHQ';

export type V3 = [number, number, number];
export type Cues = Record<string, {t0: number; t1: number}>;
export const N: V3 = [-0.58, 0, 0.05], F: V3 = [0.58, 0, 0.05];
export const LAB: V3 = [40, 0, 0], HEAD: V3 = [0, 0, -40], DORM: V3 = [40, 0, -30];
export const MBASE: V3 = [40, 0, -6]; // 大きなメーターの足もと
export const OBS: V3 = [1.45, 0, 3.25], TRIPOD: V3 = [1.25, 0, 2.85]; // 第三者と三脚カメラ
export const ACT = 5.82, PER = 5.17; // 研究1a の平均（7段階）
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cue = (c: Cues, k: string) => c[k] ?? {t0: 0, t1: 0};
const ampAt = (amp: number[] | undefined, t: number) => (amp ? amp[Math.min(amp.length - 1, Math.max(0, Math.round(t * 30)))] ?? 0 : 0);
export const chat = (t: number, ph: number) => Math.max(0, Math.sin(t * 11 + ph) * 0.5 + Math.sin(t * 7.3 + ph * 2) * 0.4);

/** 腕の向き：null は自然に下ろした腕。a→b を k で補間（腕が跳ばないように） */
export const NAT = (side: number) => new THREE.Vector3(side * 0.26, -1, 0.06);
export const armBlend = (side: number, a: THREE.Vector3 | null, b: THREE.Vector3 | null, k: number) => {
  const A = (a ?? NAT(side)).clone().normalize(), B = (b ?? NAT(side)).clone().normalize();
  return A.lerp(B, clamp01(k)).normalize();
};
export const aim = (from: V3, rotY: number, target: V3, scale = 1, side: 1 | -1 = 1) => {
  const d = new THREE.Vector3(target[0] - from[0], target[1] - (from[1] + 0.52 * scale), target[2] - from[2]);
  d.applyAxisAngle(new THREE.Vector3(0, 1, 0), -rotY); d.x -= side * 0.13 * scale; return d.normalize();
};
const WAVE = (t: number) => new THREE.Vector3(-(0.35 + 0.25 * Math.sin(t * 9)), 1, 0.35);
const CHIN = () => new THREE.Vector3(-0.4, 0.55, 1);

export type Char = {id: 'nabe' | 'friend' | 'observer'; pos: V3; rotY: number; face: Expr; talk: number; armL: THREE.Vector3 | null; armR: THREE.Vector3 | null;
  headYaw: number; headPitch: number; walk: number; walkPhase: number; jump: number; scale: number};
export type Set = 'cafe' | 'head' | 'lab' | 'meter' | 'months';
export type State = {set: Set; shot: string; cam: Pose; focus: V3; bokeh: number; chars: Char[];
  cloud: number; hearts: number; heartsGlow: number; heartReach: number; pop: number; meters: number; minis: number; clock: number; cards: number; fill: number; months: number; flash: number; vf: number};

const mk = (id: Char['id'], pos: V3, rotY: number, face: Expr = 'normal'): Char => ({id, pos, rotY, face, talk: 0, armL: null, armR: null, headYaw: 0, headPitch: 0, walk: 0, walkPhase: 0, jump: 0, scale: 1});

export const toF = Math.PI / 2 - 0.55, toN = -Math.PI / 2 + 0.55; // 向かい合いつつ少しカメラの方へ
export const HOOK_A: Pose = {pos: [0.7, 1.4, 5.2], target: [0, 0.66, 0], fov: 40};
const MED: Pose = {pos: add(N, [Math.sin(0.6) * 3.0, 0.95, Math.cos(0.6) * 3.0]), target: add(N, [0, 0.52, 0]), fov: 40};
const CLOSE: Pose = {pos: add(N, [0.06, 0.86, 1.75]), target: add(N, [0, 0.6, 0]), fov: 40};
const UNDER: Pose = {pos: add(N, [1.2, 0.95, 2.7]), target: add(N, [0.05, 0.6, 0]), fov: 40};
const TWO: Pose = {pos: [0.15, 1.08, 4.4], target: [0, 0.6, 0], fov: 40};

export const state = (t: number, c: Cues, amp?: number[]): State => {
  const h = cue(c, 'hook'), nm = cue(c, 'name'), hd = cue(c, 'head'), lb = cue(c, 'lab'), mt = cue(c, 'meter'), sg = cue(c, 'signal'),
    ob = cue(c, 'observer'), mo = cue(c, 'months'), fl = cue(c, 'flip'), ak = cue(c, 'askc'), nx = cue(c, 'next');
  const a = ampAt(amp, t);
  const nabe = mk('nabe', N, toF), friend = mk('friend', F, toN, 'joy');
  // 会話のふり：交互に話す
  nabe.talk = chat(t, 0) * (Math.sin(t * 1.3) > 0 ? 1 : 0.1); friend.talk = chat(t, 2) * (Math.sin(t * 1.3) <= 0 ? 1 : 0.1);
  let set: Set = 'cafe', shot = '', cam: Pose = HOOK_A, focus: V3 = add(N, [0, 0.8, 0]), bokeh = 3;
  let cloud = 0, hearts = 0, heartsGlow = 0.6, heartReach = 0, pop = 0, meters = 0, minis = 0, clock = 0, cards = 0, fill = 0, months = 0, flash = 0, vf = 0;
  const chars: Char[] = [nabe, friend];

  if (t < nm.t0) {
    // 冒頭（0〜3秒で到達点）：2人と、頭の上の「予想／実際」の2本のメーター
    meters = 1;
    const cut = Math.min(2.2, (h.t1 - h.t0) * 0.5);
    if (t < cut) { shot = 'hookA'; cam = mix(HOOK_A, {pos: [0.62, 1.36, 4.85], target: [0, 0.7, 0], fov: 40}, easeIO(ramp(t, 0, cut))); focus = [0, 1.0, 0]; }
    else {
      shot = 'hookB'; const k = easeIO(ramp(t, cut, h.t1));
      cam = mix({pos: [-0.45, 1.45, 4.7], target: [0, 0.78, 0], fov: 40}, {pos: [-0.35, 1.42, 4.45], target: [0, 0.8, 0], fov: 40}, k); focus = [0, 1.15, 0];
      nabe.headPitch = -0.3 * ease(ramp(t, cut, cut + 0.6)); nabe.headYaw = 0.35 * ease(ramp(t, cut, cut + 0.6)); nabe.face = t > cut + 0.3 ? 'surprise' : 'normal';
    }
  } else if (t < hd.t0) {
    // 名前：テーブルのまわりを回り込む（メーターはしぼんで消える）
    shot = 'name'; const k = easeIO(ramp(t, nm.t0, nm.t1)); const ang = lerp(0.3, -0.75, k); const R = 3.7;
    cam = {pos: [Math.sin(ang) * R, 1.2, Math.cos(ang) * R], target: [0, 0.62, 0], fov: 40}; focus = [0, 0.75, 0];
    meters = 1 - ease(ramp(t, nm.t0, nm.t0 + 0.7));
    nabe.headPitch = -0.3 * (1 - ease(ramp(t, nm.t0, nm.t0 + 0.6))); nabe.headYaw = 0.35 * (1 - ease(ramp(t, nm.t0, nm.t0 + 0.6)));
  } else if (t < hd.t0 + 1.6) {
    // 話したあと：友だちが手を振って去り、なべちゃんこはうつむく
    shot = 'after'; const k = ramp(t, hd.t0, hd.t0 + 1.6);
    const wk = ease(ramp(t, hd.t0 + 0.45, hd.t0 + 1.6));
    friend.pos = [F[0] + 1.3 * wk, 0, F[2] + 0.35 * wk]; friend.rotY = lerp(toN, 1.25, ease(ramp(t, hd.t0 + 0.2, hd.t0 + 0.9)));
    friend.walk = ease(ramp(t, hd.t0 + 0.35, hd.t0 + 0.55)); friend.walkPhase = t * 9; friend.talk = 0;
    friend.armR = armBlend(1, null, new THREE.Vector3(0.5 + 0.3 * Math.sin(t * 12), 1, 0.3), 1 - ramp(t, hd.t0 + 0.3, hd.t0 + 0.55));
    nabe.face = k > 0.35 ? 'down' : 'joy'; nabe.headPitch = 0.35 * ease(ramp(k, 0.3, 0.7)); nabe.talk = 0; nabe.rotY = lerp(toF, 0.6, ease(k));
    cloud = ease(ramp(k, 0.45, 1));
    cam = mix(MED, {pos: add(MED.pos, [0, -0.02, -0.15]), target: MED.target, fov: 40}, k); focus = add(N, [0, 0.8, 0]);
  } else if (t < hd.t0 + 2.75) {
    // 頭の中へ入る
    shot = 'dive'; const k = easeIO(ramp(t, hd.t0 + 1.6, hd.t0 + 2.75));
    nabe.face = 'down'; nabe.headPitch = 0.35; nabe.rotY = 0.6; nabe.talk = 0;
    friend.pos = [F[0] + 1.3, 0, F[2] + 0.35]; friend.rotY = 1.25; friend.walk = 1; friend.walkPhase = t * 9; friend.talk = 0;
    friend.pos[0] += 0.9 * (t - hd.t0 - 1.6); cloud = 1;
    const head = add(N, [0.0, 0.79, 0]); const into: V3 = [head[0] + Math.sin(0.6) * 0.1, head[1] + 0.02, head[2] + Math.cos(0.6) * 0.1];
    cam = mix({pos: add(MED.pos, [0, -0.02, -0.15]), target: MED.target, fov: 40}, {pos: into, target: head, fov: 60}, k);
    focus = head; bokeh = 1.5; flash = ramp(t, hd.t0 + 2.35, hd.t0 + 2.75);
  } else if (t < lb.t0) {
    // 反省会議室：小さななべちゃんこが倍々に増える
    set = 'head'; shot = 'room'; chars.length = 0; const k = ramp(t, hd.t0 + 2.75, hd.t1);
    flash = 1 - ramp(t, hd.t0 + 2.75, hd.t0 + 3.1); minis = t - (hd.t0 + 2.75);
    const ang = lerp(0.5, -0.3, easeIO(k));
    cam = {pos: add(HEAD, [Math.sin(ang) * 0.6, lerp(2.5, 2.25, k), lerp(2.9, 2.6, k)]), target: add(HEAD, [0, 0.15, -0.75]), fov: 46}; focus = add(HEAD, [0, 0.35, 0.3]); bokeh = 2;
  } else if (t < mt.t0) {
    // 実験：2人が5分話す → タイマー → 質問の札
    set = 'lab';
    const n2: V3 = add(LAB, [-0.5, 0, 0]), f2: V3 = add(LAB, [0.5, 0, 0]);
    nabe.pos = n2; friend.pos = f2; nabe.face = 'normal'; friend.face = 'normal';
    const c1 = lb.t0 + 2.6, c2 = lb.t0 + 4.4;
    clock = ramp(t, lb.t0 + 0.3, c2 - 0.2);
    cards = ease(ramp(t, c2 + 0.1, c2 + 0.6));
    const th = ease(ramp(t, c2, c2 + 0.6)); // 考えるポーズへ（なめらかに）
    nabe.rotY = lerp(toF, 0.45, th); friend.rotY = lerp(toN, -0.45, th); nabe.headPitch = -0.25 * th; friend.headPitch = -0.25 * th;
    nabe.armR = armBlend(1, null, CHIN(), th); friend.armL = armBlend(-1, null, new THREE.Vector3(0.4, 0.55, 1), th);
    if (th > 0.3) { nabe.face = 'think'; friend.face = 'think'; nabe.talk *= 1 - th; friend.talk *= 1 - th; }
    if (t < c1) { shot = 'lab1'; cam = mix({pos: add(LAB, [-1.9, 1.05, 3.3]), target: add(LAB, [0.05, 0.66, -0.3]), fov: 40}, {pos: add(LAB, [-1.4, 1.05, 3.5]), target: add(LAB, [0.05, 0.66, -0.3]), fov: 40}, easeIO(ramp(t, lb.t0, c1))); focus = add(LAB, [0, 0.8, 0]); }
    else if (t < c2) { shot = 'clock'; cam = mix({pos: add(LAB, [0.45, 1.85, 1.6]), target: add(LAB, [0, 1.85, -1.85]), fov: 40}, {pos: add(LAB, [0.3, 1.85, 1.2]), target: add(LAB, [0, 1.85, -1.85]), fov: 40}, ramp(t, c1, c2)); focus = add(LAB, [0, 2.0, -1.85]); bokeh = 1.5; }
    else if (t < c2 + 1.9) { shot = 'cards1'; cam = mix({pos: add(LAB, [0.0, 1.15, 4.4]), target: add(LAB, [0, 0.8, 0]), fov: 40}, {pos: add(LAB, [0.0, 1.13, 4.2]), target: add(LAB, [0, 0.82, 0]), fov: 40}, ramp(t, c2, c2 + 1.9)); focus = add(LAB, [0, 0.8, 0]); }
    else { shot = 'cards2'; cam = mix({pos: add(LAB, [0.9, 1.1, 4.1]), target: add(LAB, [0, 0.8, 0]), fov: 40}, {pos: add(LAB, [0.7, 1.1, 4.0]), target: add(LAB, [0, 0.8, 0]), fov: 40}, ramp(t, c2 + 1.9, mt.t0)); focus = add(LAB, [0, 0.8, 0]); }
  } else if (t < sg.t0) {
    // 7段階のメーター（高さは平均値に比例）
    set = 'meter'; chars.length = 0; chars.push(nabe); fill = easeIO(ramp(t, mt.t0 + 0.2, mt.t0 + 3.0));
    nabe.pos = add(MBASE, [0, 0, 1.3]); nabe.rotY = 0; nabe.face = fill > 0.6 ? 'surprise' : 'normal'; nabe.headPitch = -0.5; nabe.talk = 0;
    nabe.armR = armBlend(1, null, aim(nabe.pos, 0, add(MBASE, [0.75, 3.0, 0]), 1, 1), ease(ramp(t, mt.t0 + 0.6, mt.t0 + 1.3)));
    const c1 = mt.t0 + 3.1, c2 = mt.t0 + 5.6;
    if (t < c1) { shot = 'mlow'; cam = mix({pos: add(MBASE, [0.8, 0.35, 4.0]), target: add(MBASE, [0, 0.7, 0.6]), fov: 50}, {pos: add(MBASE, [0.7, 0.3, 3.8]), target: add(MBASE, [0, 0.75, 0.6]), fov: 50}, ramp(t, mt.t0, c1)); focus = add(nabe.pos, [0, 0.8, 0]); bokeh = 2.5; }
    else if (t < c2) { shot = 'mwide'; cam = mix({pos: add(MBASE, [0.6, 1.5, 7.4]), target: add(MBASE, [0, 1.75, 0]), fov: 40}, {pos: add(MBASE, [0.15, 2.3, 9.0]), target: add(MBASE, [0, 2.05, 0]), fov: 36}, easeIO(ramp(t, c1, c2))); focus = add(MBASE, [0, 2, 0]); bokeh = 1.2; }
    else { shot = 'mside'; cam = mix({pos: add(MBASE, [-3.2, 2.6, 7.2]), target: add(MBASE, [0, 2.1, 0]), fov: 36}, {pos: add(MBASE, [-2.6, 2.5, 7.6]), target: add(MBASE, [0, 2.1, 0]), fov: 36}, ramp(t, c2, sg.t0)); focus = add(MBASE, [0, 2.2, 0]); bokeh = 1; }
  } else if (t < ob.t0) {
    // 好きのサイン：友だちから出るハートが、雲の下のなべちゃんこに届かない（第三者は三脚のうしろにすでにいる）
    cloud = 1; hearts = t - sg.t0; nabe.face = 'down'; nabe.headPitch = 0.38; nabe.talk = 0; friend.face = 'joy'; friend.talk = chat(t, 1);
    friend.armL = armBlend(-1, null, new THREE.Vector3(-0.6, 0.2, 0.8), ease(ramp(t, sg.t0, sg.t0 + 0.6)));
    chars.push(observerAt(t, sg.t0));
    const mid = sg.t0 + 3.0;
    if (t < mid) { shot = 'sig1'; cam = mix({pos: [-0.2, 0.9, 1.95], target: add(F, [0, 0.62, 0]), fov: 40}, {pos: [-0.12, 0.88, 1.75], target: add(F, [0, 0.62, 0]), fov: 40}, ramp(t, sg.t0, mid)); focus = add(F, [0, 0.8, 0]); }
    else { shot = 'sig2'; cam = mix(UNDER, {pos: add(N, [1.0, 0.92, 2.45]), target: add(N, [0.05, 0.62, 0]), fov: 40}, ramp(t, mid, ob.t0)); focus = add(N, [0, 0.85, 0]); }
    bokeh = 3; heartsGlow = 0.5;
  } else if (t < mo.t0) {
    // 第三者には見えている
    cloud = 1; hearts = t - sg.t0; nabe.face = 'down'; nabe.headPitch = 0.38; nabe.talk = 0; friend.face = 'joy'; friend.talk = chat(t, 1); heartsGlow = 1.6;
    friend.armL = new THREE.Vector3(-0.6, 0.2, 0.8).normalize();
    chars.push(observerAt(t, sg.t0));
    const mid = ob.t0 + 2.4;
    if (t < mid) { shot = 'obs1'; const k = easeIO(ramp(t, ob.t0, mid)); cam = mix({pos: [3.0, 2.3, 7.0], target: [0.5, 0.1, 1.4], fov: 40}, {pos: [2.7, 2.0, 6.6], target: [0.5, 0.15, 1.4], fov: 40}, k); focus = add(OBS, [0, 0.9, 0]); bokeh = 2; }
    else { shot = 'obs2'; vf = 1; cam = {pos: add(TRIPOD, [-0.06, 0.9, -0.14]), target: [0, 0.62, 0], fov: 50}; focus = [0, 0.8, 0]; bokeh = 1.2; }
  } else if (t < fl.t0) {
    // 数か月：カレンダーがめくれても差が残る
    set = 'months'; months = ramp(t, mo.t0 + 0.3, mo.t1 - 0.3);
    nabe.pos = add(DORM, [-0.55, 0, 0.6]); friend.pos = add(DORM, [0.55, 0, 0.6]); nabe.rotY = 0.35; friend.rotY = -0.35; nabe.face = 'trouble'; friend.face = 'joy'; nabe.talk = 0; friend.talk = 0;
    const mid = mo.t0 + 2.5;
    if (t < mid) { shot = 'cal'; cam = mix({pos: add(DORM, [0.35, 1.9, 0.5]), target: add(DORM, [0, 1.78, -1.55]), fov: 40}, {pos: add(DORM, [0.25, 1.9, 0.35]), target: add(DORM, [0, 1.78, -1.55]), fov: 40}, ramp(t, mo.t0, mid)); focus = add(DORM, [0, 1.9, -1.5]); bokeh = 1.5; }
    else { shot = 'dorm'; cam = mix({pos: add(DORM, [-0.6, 1.3, 5.3]), target: add(DORM, [0, 0.85, -0.4]), fov: 42}, {pos: add(DORM, [0.5, 1.3, 5.2]), target: add(DORM, [0, 0.85, -0.4]), fov: 42}, easeIO(ramp(t, mid, fl.t0))); focus = add(DORM, [0, 1.0, 0]); bokeh = 1.5; }
  } else if (t < ak.t0) {
    // 反転：反省の雲がはじけて、ハートが届く
    const pk = ramp(t, fl.t0 + 0.4, fl.t0 + 1.0); pop = pk; cloud = pk > 0 ? 0 : 1;
    hearts = t - sg.t0; heartReach = ease(ramp(t, fl.t0 + 0.9, fl.t0 + 2.4));
    const up = ease(ramp(t, fl.t0 + 0.4, fl.t0 + 0.9));
    nabe.face = pk < 0.2 ? 'down' : pk < 1 ? 'surprise' : 'joy'; nabe.headPitch = lerp(0.38, -0.05, up); nabe.jump = 0.05 * Math.max(0, Math.sin(ramp(t, fl.t0 + 1.0, fl.t0 + 1.5) * Math.PI));
    nabe.talk = 0; friend.face = 'joy'; friend.talk = 0;
    const mid = fl.t0 + 2.6;
    if (t < mid) { shot = 'flip1'; cam = mix(UNDER, {pos: add(N, [0.95, 0.9, 2.5]), target: add(N, [0.08, 0.6, 0]), fov: 40}, ramp(t, fl.t0, mid)); }
    else { shot = 'flip2'; cam = mix(TWO, {pos: [0.05, 1.05, 4.1], target: [-0.05, 0.6, 0], fov: 40}, easeIO(ramp(t, mid, fl.t1))); }
    focus = add(N, [0, 0.85, 0]); bokeh = 2.5;
  } else if (t < nx.t0) {
    // 問いかけ：なべちゃんこがこちらを向く（あごに手）
    shot = 'ask'; const k = easeIO(ramp(t, ak.t0, ak.t0 + 0.8));
    nabe.rotY = lerp(toF, 0.05, k); nabe.face = 'think'; nabe.talk = a; nabe.armR = armBlend(1, null, CHIN(), k); nabe.headPitch = -0.05;
    friend.face = 'joy'; friend.talk = 0;
    cam = mix({pos: add(N, [0.5, 0.9, 2.1]), target: add(N, [0.05, 0.6, 0]), fov: 40}, CLOSE, k); focus = add(N, [0, 0.86, 0.1]); bokeh = 3;
  } else {
    // 次回予告＋長尺誘導：手を振って、冒頭の絵に戻る
    const mid = nx.t0 + 2.4;
    nabe.face = 'joy'; nabe.talk = a; friend.face = 'joy';
    const w = ease(ramp(t, nx.t0, nx.t0 + 0.4)) * (1 - ease(ramp(t, nx.t1 - 1.8, nx.t1 - 1.2)));
    nabe.armR = armBlend(1, CHIN(), null, ease(ramp(t, nx.t0, nx.t0 + 0.4)));
    nabe.armL = armBlend(-1, null, WAVE(t), w);
    nabe.rotY = lerp(0.05, toF, ease(ramp(t, nx.t1 - 1.6, nx.t1)));
    meters = ease(ramp(t, nx.t1 - 1.5, nx.t1 - 0.4));
    if (t < mid) { shot = 'next1'; cam = mix(CLOSE, {pos: add(N, [0.15, 0.92, 2.5]), target: add(N, [0.05, 0.62, 0]), fov: 40}, easeIO(ramp(t, nx.t0, mid))); focus = add(N, [0, 0.85, 0]); }
    else { shot = 'next2'; cam = mix({pos: [0.3, 1.2, 4.5], target: [0, 0.66, 0], fov: 40}, HOOK_A, easeIO(ramp(t, mid, nx.t1))); focus = [0, 0.9, 0]; }
  }
  return {set, shot, cam, focus, bokeh, chars, cloud, hearts, heartsGlow, heartReach, pop, meters, minis, clock, cards, fill, months, flash, vf};
};

/** 第三者：三脚カメラのうしろ。サインの場面の始めから、そこにいる */
const observerAt = (t: number, t0: number): Char => {
  const o = mk('observer', OBS, Math.atan2(-OBS[0], -OBS[2]), 'surprise');
  o.headPitch = 0.05; o.armR = new THREE.Vector3(-0.2, 0.4, 1).normalize(); o.armL = new THREE.Vector3(0.2, 0.4, 1).normalize();
  return o;
};

/** 枠のチェック用：キャラの見えてほしい点（顔・帽子の上・手・足） */
export const keyPoints = (ch: Char) => {
  const R = (v: V3): V3 => { const q = new THREE.Vector3(...v).applyAxisAngle(new THREE.Vector3(0, 1, 0), ch.rotY).multiplyScalar(ch.scale); return [ch.pos[0] + q.x, ch.pos[1] + q.y + ch.jump, ch.pos[2] + q.z]; };
  const hand = (side: 1 | -1, d: THREE.Vector3 | null) => { const v = (d ?? NAT(side)).clone().normalize().multiplyScalar(0.2); return R([side * 0.132 + v.x, 0.52 + v.y, v.z]); };
  return {face: R([0, 0.74, 0.12]), top: R([0, ch.id === 'nabe' ? 1.02 : 0.93, 0]), handL: hand(-1, ch.armL), handR: hand(1, ch.armR), feet: R([0, 0.0, 0.03]), knee: R([0, 0.14, 0.03])};
};
