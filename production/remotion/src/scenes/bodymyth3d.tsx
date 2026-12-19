/**
 * 長尺「体のウソ常識9選」に差し込む 3D の実演カット（横 1920×1080）。各章の「前と何が変わったか」を画で見せる。
 * 1 カット = kind ひとつ。t は 0〜dur 秒。約3秒ごとにショットを切りかえ、各カットにカメラの寄り／回り込み／内部入りを最低1回入れる。
 * なべちゃんこ（3D）が歩く・指さす・触る。数字は台本にあるものだけ（10%・1秒未満・8杯・1945年・1,011人 など）。
 * 字幕・シリーズ名・章ラベルは長尺側（ASS）で重ねるので、ここでは描かない。ラベルは画面の内容の帯（y 170〜820）に置く。
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {Pose, mix, ease, easeIO, ramp, lerp, clamp01} from './math';
import {NabeHQ, Expr} from './nabeHQ';
import {Lightformers, PostFX, texCanvas, rnd, lathe, fixNormals, Former} from './hq';
import {armBlend, aim, V3, add, chat} from './charstate';
import {surf, halfW, makeTongueGeo, TASTES, ZONES} from './tongue3d';

export const CW = 1920, CH = 1080;
const FONT = '"Noto Sans CJK JP", "Noto Sans JP", sans-serif';
const CamH: React.FC<{pose: Pose}> = ({pose}) => {
  const {camera} = useThree(); const cam = camera as THREE.PerspectiveCamera;
  cam.fov = pose.fov; cam.near = 0.05; cam.far = 200; cam.aspect = CW / CH;
  cam.position.set(...pose.pos); cam.lookAt(new THREE.Vector3(...pose.target)); cam.updateProjectionMatrix(); return null;
};
export const projH = (pose: Pose, p: V3) => {
  const cam = new THREE.PerspectiveCamera(pose.fov, CW / CH, 0.05, 200); cam.position.set(...pose.pos); cam.lookAt(new THREE.Vector3(...pose.target)); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const v = new THREE.Vector3(...p).project(cam); if (v.z > 1) return null; return {x: (v.x + 1) / 2 * CW, y: (1 - v.y) / 2 * CH};
};
/** 見せたい中心を、高さ h[m] が内容の帯（約650px）に収まるように、方位 az・仰角 el から見る */
const fr = (c: V3, h: number, az: number, el: number, fov = 34): Pose => {
  const d = (h / (2 * Math.tan((fov * Math.PI) / 360))) * (CH / 650); const tg: V3 = [c[0], c[1] - 0.06 * h, c[2]];
  return {pos: [tg[0] + Math.sin(az) * Math.cos(el) * d, tg[1] + Math.sin(el) * d, tg[2] + Math.cos(az) * Math.cos(el) * d], target: tg, fov};
};
/** ショット表：[開始秒, ポーズ(k)→Pose]。k はショット内 0→1 */
const shots = (t: number, list: [number, (k: number) => Pose][], dur: number) => {
  let i = 0; while (i + 1 < list.length && t >= list[i + 1][0]) i++;
  const t0 = list[i][0], t1 = i + 1 < list.length ? list[i + 1][0] : dur; return {i, cam: list[i][1](easeIO(clamp01((t - t0) / (t1 - t0))))};
};

type Nb = {pos: V3; rotY: number; face: Expr; armL?: THREE.Vector3 | null; armR?: THREE.Vector3 | null; walk?: number; walkPhase?: number; headPitch?: number; headYaw?: number; talk?: number; scale?: number; jump?: number};
export type ClipState = {cam: Pose; focus: V3; nabe: Nb; k: Record<string, number>; labels: {p: V3; text: string; color: string; dx?: number; dy?: number; a?: number; big?: string}[]; shot: number};

const S = 0.62;
/* ---------- 各カットの「時間 → 状態」 ---------- */
export const clipState = (kind: string, t: number, dur: number): ClipState => {
  const nb: Nb = {pos: [0, 0, 0], rotY: 0, face: 'normal', scale: S};
  const k: Record<string, number> = {}; const labels: ClipState['labels'] = [];
  let sh = {i: 0, cam: fr([0, 0.5, 0], 1.5, 0.3, 0.15)}; let focus: V3 = [0, 0.5, 0];
  const walkTo = (a: V3, b: V3, t0: number, t1: number) => { const q = ease(ramp(t, t0, t1)); nb.pos = [lerp(a[0], b[0], q), 0, lerp(a[2], b[2], q)]; nb.walk = Math.min(1, Math.sin(Math.PI * clamp01((t - t0) / (t1 - t0))) * 3); nb.walkPhase = t * 10; if (t > t0 && t < t1) nb.rotY = Math.atan2(b[0] - a[0], b[2] - a[2]); };
  const point = (target: V3, t0: number, side: 1 | -1 = 1, t1 = 99) => { const w = ease(ramp(t, t0, t0 + 0.5)) * (1 - ease(ramp(t, t1, t1 + 0.5))); const d = aim(nb.pos, nb.rotY, target, S, side); if (side > 0) nb.armR = armBlend(1, null, d, w); else nb.armL = armBlend(-1, null, d, w); };
  if (kind === 'opening') {
    // 冒頭：脳（10%だけ光る＝ウソ常識）と、色分けの舌の地図（ウソ常識）。到達点として「どちらも？」
    const B: V3 = [-1.15, 0.85, -0.2], T: V3 = [1.2, 0.05, -0.4];
    nb.pos = [0, 0, 0.5]; nb.rotY = 0; nb.face = 'think';
    k.brain10 = 1; k.map = 1;
    sh = shots(t, [[0, (q) => mix(fr(B, 1.3, -0.35, 0.12), fr(B, 1.2, -0.2, 0.12), q)], [3.3, (q) => mix(fr([1.2, 0.2, -0.4], 1.6, 0.35, 0.55), fr([1.2, 0.2, -0.4], 1.5, 0.15, 0.6), q)], [6.6, (q) => mix(fr([0, 0.6, 0], 2.6, 0.25, 0.2), fr([0, 0.6, 0], 2.4, -0.15, 0.2), q)]], dur);
    nb.rotY = sh.i === 0 ? -0.7 : sh.i === 1 ? 0.7 : 0; nb.face = sh.i === 2 ? 'surprise' : 'think';
    if (sh.i === 0) point(add(B, [0.1, 0.2, 0.2]), 0.3, -1); if (sh.i === 1) point([1.2, 0.1, 0.6], 3.5, 1);
    labels.push({p: add(B, [0, 0.95, 0]), text: '脳は10%しか使わない？', color: '#5E3FC8', a: sh.i !== 1 ? 1 : 0});
    labels.push({p: [1.2, 0.85, -0.4], text: '舌には味の地図？', color: '#D3263A', a: sh.i !== 0 ? 1 : 0});
    focus = sh.i === 0 ? B : sh.i === 1 ? T : [0, 0.6, 0];
  } else if (kind === 'hook') {
    // 0〜3秒：脳（10%だけ光る）→ 舌の地図 → 落ちるメロン、を速いカットで → なべちゃんこが驚く（「全部ウソ！？」のスタンプは長尺側で重ねる）
    const B: V3 = [-1.7, 0.95, -0.3], TG: V3 = [0.1, 0.05, -0.75], DP: V3 = [1.9, 0, 0.1];
    k.brain10 = 1; k.map = 1; k.fall = ease(ramp(t, 1.45, 1.95)); k.transfer = ease(ramp(t, 1.95, 2.4));
    nb.pos = [0.1, 0, 0.75]; nb.rotY = 0; nb.face = t > 2.35 ? 'surprise' : 'think'; nb.jump = t > 2.6 ? Math.sin(Math.PI * clamp01((t - 2.6) / 0.4)) * 0.12 : 0;
    if (t > 2.55) { nb.armL = armBlend(-1, null, new THREE.Vector3(-0.6, 0.9, 0.4), ease(ramp(t, 2.55, 2.8))); nb.armR = armBlend(1, null, new THREE.Vector3(0.6, 0.9, 0.4), ease(ramp(t, 2.55, 2.8))); }
    sh = shots(t, [[0, (q) => mix(fr(B, 1.15, -0.3, 0.15), fr(B, 0.85, -0.1, 0.12), q)],
      [0.7, (q) => mix({pos: [1.0, 2.0, 0.9], target: [0.1, 0.05, -0.75], fov: 38}, {pos: [-0.6, 2.0, 0.95], target: [0.1, 0.05, -0.75], fov: 38}, q)],
      [1.4, (q) => mix({pos: [2.6, 0.55, 1.45], target: [1.9, 0.5, 0.1], fov: 40}, {pos: [2.45, 0.3, 1.15], target: [1.9, 0.12, 0.1], fov: 40}, q)],
      [2.35, (q) => mix(fr([0.1, 0.36, 0.75], 0.78, 0.2, 0.08), fr([0.1, 0.38, 0.75], 0.62, 0.05, 0.06), q)]], dur);
    labels.push({p: add(B, [0, 0.75, 0]), text: '脳10%？', color: '#5E3FC8', a: sh.i === 0 ? 1 : 0});
    labels.push({p: add(TG, [0, 0.55, 0.3]), text: '舌の地図？', color: '#D3263A', a: sh.i === 1 ? 1 : 0});
    labels.push({p: add(DP, [0, 0.95, 0]), text: '5秒ルール？', color: '#1F6FEB', a: sh.i === 2 ? 1 : 0});
    focus = sh.i === 0 ? B : sh.i === 1 ? TG : sh.i === 2 ? add(DP, [0, 0.1, 0]) : [0.1, 0.45, 0.75];
  } else if (kind === 'promise') {
    // 9個のカードが弧に並び、順に現れる。なべちゃんこが歩いてきて、カードを指す（視聴者参加の約束）
    k.cards = ramp(t, 0.3, 2.3);
    walkTo([0, 0, 0.15], [0, 0, 0.8], 0, 1.3); if (t >= 1.3) nb.rotY = 0;
    nb.face = t < 1.3 ? 'normal' : 'joy'; if (t > 1.4) point([0.55, 0.85, 0.2], 1.4, 1, 3.0); if (t > 3.0) { nb.armL = armBlend(-1, null, new THREE.Vector3(0, 0.2, 1), ease(ramp(t, 3.0, 3.4))); nb.talk = chat(t, 1); }
    sh = shots(t, [[0, (q) => mix(fr([0, 0.6, 0.45], 1.12, 0.32, 0.08), fr([0, 0.6, 0.45], 1.02, 0.1, 0.08), q)], [2.3, (q) => mix(fr([0, 0.5, 0.65], 0.85, -0.12, 0.05), fr([0, 0.5, 0.7], 0.76, 0.08, 0.04), q)]], dur);
    focus = [0, 0.7, 0.5];
  } else if (kind === 'teaser') {
    // 後半の予告：5秒ルールの実験（落下）→ 指先と爪（答えはまだ見せない）→ 全体
    const DP: V3 = [-1.8, 0, 0], NL: V3 = [1.8, 0, 0];
    k.fall = ease(ramp(t, 0.3, 0.85)); k.transfer = ease(ramp(t, 0.85, 1.5)); k.shrink = 0;
    nb.pos = [0, 0, 1.25]; nb.rotY = 0; nb.face = 'joy'; nb.armR = armBlend(1, null, new THREE.Vector3(0.4, 1, 0.3), ease(ramp(t, 4.4, 4.8))); nb.talk = t > 4.4 ? chat(t, 1) : 0;
    sh = shots(t, [[0, (q) => mix({pos: [-1.2, 0.55, 1.6], target: [-1.8, 0.25, 0], fov: 38}, {pos: [-1.35, 0.4, 1.35], target: [-1.8, 0.15, 0], fov: 38}, q)],
      [2.5, (q) => mix({pos: [2.75, 1.35, 0.95], target: [2.05, 0.78, 0.0], fov: 34}, {pos: [2.6, 1.25, 0.75], target: [2.05, 0.78, 0.0], fov: 34}, q)],
      [4.3, (q) => mix(fr([0, 0.45, 0.6], 1.9, 0.2, 0.16), fr([0, 0.45, 0.65], 1.75, -0.05, 0.14), q)]], dur);
            focus = sh.i === 0 ? add(DP, [0, 0.1, 0]) : sh.i === 1 ? add(NL, [0.3, 0.7, 0]) : [0, 0.6, 0.3];
  } else if (kind.startsWith('pose_')) {
    // 解説ボード用のなべちゃんこ（緑の背景で描いて、あとで切り抜く）
    const f = kind.slice(5); nb.pos = [0, 0, 0]; nb.rotY = f === 'point' ? 0.5 : f === 'pointL' ? -0.5 : 0.15; nb.face = (f === 'point' || f === 'pointL' ? 'joy' : f) as Expr;
    if (f === 'point') nb.armR = armBlend(1, null, new THREE.Vector3(1, 0.55, 0.25), 1);
    if (f === 'pointL') nb.armL = armBlend(-1, null, new THREE.Vector3(-1, 0.55, 0.25), 1);
    if (f === 'surprise') { nb.armL = armBlend(-1, null, new THREE.Vector3(-0.6, 0.9, 0.4), 1); nb.armR = armBlend(1, null, new THREE.Vector3(0.6, 0.9, 0.4), 1); }
    if (f === 'think') nb.armR = armBlend(1, null, new THREE.Vector3(0.2, 0.9, 0.6), 0.8);
    sh = {i: 0, cam: {pos: [0, 0.36, 2.4], target: [0, 0.34, 0], fov: 18}}; focus = [0, 0.35, 0];
  } else if (kind.startsWith('thumb')) {
    // サムネイルの背景（なべちゃんこは切り抜きを後で大きく重ねる）
    k.brain10 = 1; k.map = 1; k.fall = 0.72; k.transfer = 0.6;
    sh = {i: 0, cam: kind === 'thumbC' ? {pos: [0.35, 1.55, 3.0], target: [-0.25, 0.25, 0.15], fov: 34} : {pos: [0.35, 1.25, 3.2], target: [-0.3, 0.5, 0.1], fov: 34}}; focus = [-0.3, 0.45, 0.1];
  } else if (kind === 'dropans') {
    // 4つ目の答え：スイカが床に落ちた瞬間（1秒未満）に、菌が食品へ移る。ストップウォッチは 1 の手前で止まる
    k.fall = ease(ramp(t, 0.55, 1.05)); k.transfer = ease(ramp(t, 1.05, 1.7)); k.flash = clamp01(1 - Math.abs(t - 1.1) / 0.35); k.watch = Math.min(ramp(t, 0.55, 1.05) * 0.85, 0.85);
    nb.pos = [-0.72, 0, 0.5]; nb.rotY = 0.75; nb.face = t > 1.1 ? 'surprise' : 'normal'; nb.jump = t > 1.1 && t < 1.55 ? Math.sin(Math.PI * (t - 1.1) / 0.45) * 0.5 : 0;
    if (t > 3.8) point([0.05, 0.1, 0], 3.9, 1);
    sh = shots(t, [[0, (q) => mix(fr([0.05, 0.42, 0.15], 1.25, 0.32, 0.16), fr([0.05, 0.4, 0.15], 1.12, 0.18, 0.15), q)],
      [1.5, (q) => { const a = lerp(0.55, -0.15, q); return {pos: [Math.sin(a) * 0.62, lerp(0.16, 0.2, q), Math.cos(a) * 0.62], target: [0, 0.06, 0], fov: 34}; }],
      [3.8, (q) => mix(fr([-0.2, 0.4, 0.25], 1.15, -0.25, 0.2), fr([-0.2, 0.4, 0.25], 1.02, 0.08, 0.2), q)]], dur);
    labels.push({p: [0, 0.4, 0], text: '1秒未満でも移ることがある', color: '#D3263A', a: sh.i >= 1 ? ease(ramp(t, 1.7, 2.1)) : 0, dy: -60});
    labels.push({p: [0.78, 0.82, -0.25], text: '5秒より前', color: '#1F6FEB', a: sh.i === 0 ? ease(ramp(t, 0.6, 0.9)) : 0});
    focus = sh.i === 1 ? [0, 0.06, 0] : [0, 0.3, 0.2];
  } else if (kind === 'brainq') {
    // 1つ目の主張と予想：10%だけ光る脳。なべちゃんこが光っている所を指して考える
    const B: V3 = [0, 0.78, 0]; nb.pos = [0.72, 0, 0.42]; nb.rotY = -0.9; nb.face = 'think'; k.brain10 = 1;
    point(add(B, [-0.1, 0.12, 0.3]), 0.4, -1, dur - 2.6);
    if (t > dur - 2.6) { nb.headYaw = 0.5 * ease(ramp(t, dur - 2.6, dur - 2.0)); nb.headPitch = -0.1; }
    sh = shots(t, [[0, (q) => mix(fr([0.3, 0.6, 0.25], 1.2, 0.6, 0.16), fr([0.3, 0.6, 0.25], 1.08, 0.32, 0.16), q)],
      [Math.min(3.4, dur * 0.35), (q) => mix(fr(add(B, [-0.1, 0.05, 0.15]), 0.72, -0.45, 0.3), fr(add(B, [-0.1, 0.05, 0.15]), 0.64, -0.85, 0.26), q)],
      [dur - 2.6, (q) => mix(fr([0.4, 0.55, 0.3], 1.05, 0.25, 0.1), fr([0.4, 0.55, 0.3], 0.92, -0.05, 0.08), q)]], dur);
    labels.push({p: add(B, [0, 0.55, 0]), text: '脳は10%しか使っていない？', color: '#5E3FC8', a: sh.i === 0 ? ease(ramp(t, 0.3, 0.8)) : 0});
    labels.push({p: add(B, [0, 0.45, 0]), text: '残り90%は眠っている？', color: '#7B5234', a: sh.i === 1 ? 1 : 0});
    focus = sh.i === 1 ? add(B, [-0.1, 0.05, 0.15]) : [0.4, 0.6, 0.3];
  } else if (kind === 'brainin' || kind === 'brainall') {
    // 答え：光が脳全体へ → カメラが脳の中へ → 中のネットワークで、光る場所が次々に移る（brainall は中から外へ戻り、脳全体が働く）
    const B: V3 = [0, 0.78, 0]; nb.pos = [0.72, 0, 0.42]; nb.rotY = -0.9;
    if (kind === 'brainin') {
      k.spread = ease(ramp(t, 0.15, 1.5)); k.shell = 1 - 0.85 * ease(ramp(t, 2.7, 3.8)); k.net = ease(ramp(t, 2.2, 3.4)); k.bg = ease(ramp(t, 2.9, 3.6));
      nb.face = t < 1.6 ? 'surprise' : 'joy'; nb.jump = t < 0.5 ? Math.sin(Math.PI * t / 0.5) * 0.5 : 0; point(add(B, [0.25, 0, 0.35]), 0.6, -1);
      sh = shots(t, [[0, (q) => mix(fr([0.3, 0.6, 0.25], 1.2, 0.45, 0.14), fr([0.3, 0.6, 0.25], 1.08, 0.25, 0.14), q)],
        [1.6, (q) => { const z = lerp(1.7, 0.3, easeIO(q)); return {pos: [-0.3 * (1 - q) - 0.04, 0.84, z], target: [0, 0.78, -0.35], fov: lerp(36, 56, q)}; }],
        [4.6, (q) => { const a = lerp(-0.35, 0.45, q); return {pos: [Math.sin(a) * 0.3, 0.83, 0.02 + Math.cos(a) * 0.3], target: [0, 0.78, -0.25], fov: 58}; }]], dur);
            labels.push({p: [0, 0.95, -0.25], text: 'ニューロミス＝脳の誤解', color: '#5E3FC8', a: sh.i === 2 ? ease(ramp(t, 4.8, 5.3)) : 0, dy: -170});
      focus = sh.i === 0 ? B : [0, 0.78, -0.25];
    } else {
      k.spread = 1; k.shell = 0.15 + 0.85 * ease(ramp(t, 1.6, 3.2)); k.net = 1 - ease(ramp(t, 2.6, 3.6)); k.bg = 1 - ease(ramp(t, 1.8, 3.0));
      nb.face = 'joy'; if (t > 3.6) point(add(B, [0.25, 0.1, 0.35]), 3.6, -1); nb.talk = t > 4 ? chat(t, 1) * 0.6 : 0;
      sh = shots(t, [[0, (q) => { const a = lerp(0.45, 0.9, q); return {pos: [Math.sin(a) * 0.3, 0.83, 0.02 + Math.cos(a) * 0.3], target: [0, 0.78, -0.25], fov: 58}; }],
        [1.6, (q) => { const z = lerp(0.3, 1.75, easeIO(q)); return {pos: [lerp(0.25, 0.6, q), lerp(0.83, 0.85, q), z], target: [lerp(0, 0.3, q), lerp(0.78, 0.6, q), lerp(-0.25, 0.2, q)], fov: lerp(56, 36, q)}; }],
        [Math.max(4.4, dur * 0.55), (q) => mix(fr([0.3, 0.6, 0.25], 1.15, -0.2, 0.16), fr([0.3, 0.6, 0.25], 1.02, 0.15, 0.16), q)]], dur);
      labels.push({p: [0, 0.95, -0.25], text: '「眠っている90%」は支持されていない', color: '#5E3FC8', a: sh.i === 0 ? ease(ramp(t, 0.2, 0.7)) : 0, dy: -170});
      labels.push({p: add(B, [0, 0.55, 0]), text: '「1割だけ働く」ではない', color: '#C47F00', a: sh.i === 2 ? ease(ramp(t, dur * 0.55 + 0.2, dur * 0.55 + 0.7)) : 0});
      focus = sh.i === 0 ? [0, 0.78, -0.25] : B;
    }
  } else if (kind === 'brain') {
    // 1つ目：眠っている90%はない → 光が脳全体へ広がっていく
    const B: V3 = [0, 1.0, 0]; nb.pos = [1.05, 0, 0.45]; nb.rotY = -0.9; k.spread = ease(ramp(t, 0.6, dur - 1.5)); k.brain10 = 1 - ease(ramp(t, 0.2, 1.2));
    sh = shots(t, [[0, (q) => mix(fr([0.35, 0.75, 0.3], 1.75, 0.6, 0.18), fr([0.35, 0.75, 0.3], 1.65, 0.3, 0.2), q)], [2.8, (q) => mix(fr(B, 1.2, -0.4, 0.35), fr(B, 1.1, -1.1, 0.35), q)], [5.4, (q) => mix(fr([0.3, 0.75, 0.3], 1.9, 0.3, 0.15), fr([0.3, 0.75, 0.3], 1.8, 0.5, 0.15), q)]], dur);
    walkTo([1.05, 0, 0.45], [0.85, 0, 0.85], 2.8, 4.6); point(add(B, [0.2, 0, 0.3]), 0.5, -1); nb.face = t > 3 ? 'joy' : 'surprise';
    labels.push({p: add(B, [0, 0.85, 0]), text: '「眠っている90%」は支持されていない', color: '#5E3FC8', a: ease(ramp(t, 1.0, 1.6))});
    focus = B;
  } else if (kind === 'tongue') {
    // 2つ目：4つの味の受容体は舌全体に。なべちゃんこが舌の上を歩く
    k.rec = ease(ramp(t, 0.2, 2.0)); nb.scale = 0.5;
    const p0 = surf(0.15, 0.25), p1 = surf(-0.1, 0.75);
    walkTo(p0 as V3, p1 as V3, 3.0, 7.5); nb.pos[1] = surf(0, lerp(0.25, 0.75, ease(ramp(t, 3, 7.5))))[1];
    if (t < 3) { nb.pos = p0 as V3; nb.rotY = 0.3; }
    nb.face = 'joy';
    sh = shots(t, [[0, (q) => mix({pos: [0.5, 4.8, 3.8], target: [0, 0, -0.1], fov: 38}, {pos: [0.3, 4.2, 3.4], target: [0, 0, -0.1], fov: 38}, q)], [3.0, (q) => { const z = lerp(1.6, 0.2, q); return {pos: [0.9, 0.75, z + 1.2], target: [0, 0.25, z - 0.5], fov: 44}; }], [6.0, (q) => mix({pos: [-1.2, 0.5, 0.6], target: [0, 0.2, -0.2], fov: 44}, {pos: [-1.0, 0.45, 0.3], target: [0, 0.2, -0.3], fov: 44}, q)], [9.0, (q) => mix({pos: [0.6, 3.6, 3.6], target: [0, 0, -0.2], fov: 40}, {pos: [0.2, 4.2, 3.9], target: [0, 0, -0.2], fov: 40}, q)]], dur);
    if (sh.i === 2) { nb.armR = armBlend(1, null, new THREE.Vector3(0.3, -0.6, 1), ease(ramp(t, 6.2, 6.7))); nb.face = 'surprise'; }
    labels.push({p: [0, 0.9, -0.3], text: '4つの味の受容体は舌全体に', color: '#D3263A', a: ease(ramp(t, 0.8, 1.4)) * (sh.i === 0 || sh.i === 3 ? 1 : 0)});
    labels.push({p: [0, 0.55, 0.4], text: '場所による小さな差はある', color: '#7B5234', a: sh.i === 3 ? ease(ramp(t, 9.4, 10)) : 0, dy: 90});
    focus = [nb.pos[0], nb.pos[1] + 0.3, nb.pos[2]];
  } else if (kind === 'hair') {
    // 3つ目：自然な毛は先が細い → カミソリで平らに切れる → 平らな先が伸びて硬く感じる（太さは同じ）
    k.cut = ease(ramp(t, 3.0, 4.6)); k.grow = ease(ramp(t, 5.0, 8.5)); k.razor = ramp(t, 2.8, 4.8);
    nb.pos = [-1.05, 0, 0.5]; nb.rotY = 0.6;
    sh = shots(t, [[0, (q) => mix({pos: [0.5, 0.75, 1.9], target: [0.1, 0.55, 0], fov: 36}, {pos: [0.35, 0.7, 1.7], target: [0.1, 0.55, 0], fov: 36}, q)], [2.8, (q) => mix(fr([0, 0.45, 0], 1.4, 0.6, 0.25), fr([0, 0.45, 0], 1.3, 0.2, 0.25), q)], [5.5, (q) => mix({pos: [0.25, 0.42, 1.15], target: [0.1, 0.32, 0], fov: 38}, {pos: [0.15, 0.4, 1.0], target: [0.1, 0.32, 0], fov: 38}, q)], [8.6, (q) => mix(fr([-0.4, 0.45, 0.2], 1.4, 0.35, 0.18), fr([-0.4, 0.45, 0.2], 1.3, 0.5, 0.18), q)]], dur);
    if (sh.i === 3) { walkTo([-1.05, 0, 0.5], [-0.42, 0, 0.32], 8.6, 9.6); nb.rotY = 0.9; nb.armR = armBlend(1, null, aim(nb.pos, 0.9, [-0.05, 0.22, 0.05], S, 1), ease(ramp(t, 9.6, 10.1))); nb.face = t > 10 ? 'surprise' : 'normal'; }
    labels.push({p: [0.12, 0.95, 0], text: '自然な毛：先が細い', color: '#7B5234', a: sh.i === 0 ? ease(ramp(t, 0.4, 1)) : 0});
    labels.push({p: [0.1, 0.62, 0], text: '剃ると：先が平ら', color: '#C47F00', a: sh.i === 2 ? 1 : 0});
    labels.push({p: [0.1, 0.62, 0], text: '太さ・色・速さは変わらない', color: '#1F6FEB', a: sh.i === 3 ? ease(ramp(t, 9.0, 9.6)) : 0, dy: -40});
    focus = [0.1, 0.4, 0];
  } else if (kind === 'drop') {
    // 4つ目：落ちた瞬間（1秒未満）でも菌が移ることがある。水分が多いほど移りやすい
    const fall = ease(ramp(t, 0.4, 1.3)); k.fall = fall; k.transfer = ease(ramp(t, 1.35, 2.6)); k.dry = ease(ramp(t, 6.2, 7.2)); k.drytransfer = ease(ramp(t, 7.25, 8.6));
    nb.pos = [-0.85, 0, 0.55]; nb.rotY = 0.7;
    nb.face = t > 1.3 ? 'surprise' : 'normal'; if (t > 2.6) point([0, 0.1, 0], 2.8, 1);
    sh = shots(t, [[0, (q) => mix({pos: [0.6, 0.55, 1.6], target: [0, 0.25, 0], fov: 38}, {pos: [0.45, 0.4, 1.4], target: [0, 0.15, 0], fov: 38}, q)], [2.4, (q) => mix({pos: [0.25, 0.22, 0.75], target: [0, 0.05, 0], fov: 40}, {pos: [-0.15, 0.2, 0.7], target: [0, 0.05, 0], fov: 40}, q)], [5.0, (q) => mix(fr([-0.2, 0.3, 0.2], 1.3, 0.4, 0.3), fr([0.2, 0.25, 0.1], 1.3, 0.1, 0.3), q)], [8.8, (q) => mix(fr([0.2, 0.25, 0], 1.25, -0.2, 0.35), fr([0.2, 0.25, 0], 1.15, 0.1, 0.35), q)]], dur);
    labels.push({p: [0, 0.55, 0], text: '1秒未満でも移ることがある', color: '#D3263A', a: sh.i === 1 ? ease(ramp(t, 2.6, 3.1)) : 0});
    labels.push({p: [0, 0.45, 0], text: '水分が多い', color: '#1F6FEB', a: sh.i >= 2 ? 1 : 0, dx: -40});
    labels.push({p: [0.7, 0.45, 0], text: '水分が少ない', color: '#C47F00', a: sh.i >= 2 ? k.dry : 0, dx: 40});
    focus = [0, 0.1, 0];
  } else if (kind === 'carrot') {
    // 5つ目：ニンジン → ビタミンA → 暗い場所で見る働きを支える。でも食べるほど見える、ではない
    k.eat = ease(ramp(t, 0.6, 2.2)); k.meter = ease(ramp(t, 2.6, 4.2)); k.more = ease(ramp(t, 5.4, 8.0));
    nb.pos = [-0.55, 0, 0.35]; nb.rotY = 0.45; nb.face = t < 2.2 ? 'joy' : t < 5.4 ? 'normal' : 'think';
    nb.armR = armBlend(1, null, new THREE.Vector3(-0.35, 0.85, 0.9), ease(ramp(t, 0.5, 0.9)) * (1 - ease(ramp(t, 2.0, 2.4)))); nb.talk = t > 0.9 && t < 2.0 ? chat(t, 1) : 0;
    if (t > 5.4) point([0.75, 0.8, 0], 5.5, 1);
    sh = shots(t, [[0, (q) => mix({pos: [0.1, 0.62, 1.55], target: [-0.45, 0.45, 0.3], fov: 36}, {pos: [0.0, 0.6, 1.4], target: [-0.45, 0.45, 0.3], fov: 36}, q)], [2.5, (q) => mix(fr([0.2, 0.75, 0], 1.7, 0.2, 0.15), fr([0.2, 0.75, 0], 1.6, -0.1, 0.15), q)], [5.3, (q) => mix({pos: [1.9, 1.1, 1.6], target: [0.6, 0.85, 0], fov: 36}, {pos: [1.5, 1.05, 1.9], target: [0.6, 0.85, 0], fov: 36}, q)], [7.9, (q) => mix(fr([0.15, 0.7, 0], 1.8, -0.25, 0.15), fr([0.15, 0.7, 0], 1.7, 0.15, 0.15), q)]], dur);
    labels.push({p: [0.75, 1.25, 0], text: '暗い所で見る働きを支える', color: '#C47F00', a: sh.i === 1 ? 1 : 0});
    labels.push({p: [0.75, 1.25, 0], text: '食べるほど見える、ではない', color: '#D3263A', a: sh.i >= 2 ? ease(ramp(t, 5.6, 6.2)) : 0});
    focus = sh.i === 0 ? add(nb.pos, [0, 0.4, 0]) : [0.6, 0.8, 0];
  } else if (kind === 'nose') {
    // 6つ目：鼻の中の温度が下がると、防御が弱まる可能性（マウスの気道の細胞の実験）
    k.cool = ease(ramp(t, 2.8, 5.0)); k.virus = ease(ramp(t, 0.3, 2.0)); k.weak = ease(ramp(t, 5.0, 8.0));
    nb.pos = [-1.25, 0, 0.75]; nb.rotY = 0.5; nb.face = t < 5 ? 'normal' : 'trouble';
    if (t > 1.0) point([-0.3, 0.7, 0], 1.2, 1, 4.5);
    sh = shots(t, [[0, (q) => mix(fr([-0.2, 0.6, 0], 1.6, 0.35, 0.25), fr([-0.2, 0.6, 0], 1.5, 0.15, 0.25), q)], [2.7, (q) => mix({pos: [1.6, 0.9, 1.7], target: [1.3, 0.5, 0], fov: 36}, {pos: [1.5, 0.85, 1.5], target: [1.3, 0.5, 0], fov: 36}, q)], [5.2, (q) => mix({pos: [0.3, 0.55, 1.2], target: [0, 0.45, 0], fov: 40}, {pos: [-0.25, 0.5, 1.1], target: [0, 0.45, 0], fov: 40}, q)], [8.4, (q) => mix(fr([-0.2, 0.6, 0.1], 1.8, -0.2, 0.25), fr([-0.2, 0.6, 0.1], 1.7, 0.2, 0.25), q)]], dur);
    labels.push({p: [-0.1, 1.2, 0], text: '鼻の中の細胞とウイルス', color: '#5E3FC8', a: sh.i === 0 ? ease(ramp(t, 0.6, 1.2)) : 0});
    labels.push({p: [1.45, 1.25, 0.1], text: '鼻の中が冷えると', color: '#1F6FEB', a: sh.i === 1 ? 1 : 0});
    labels.push({p: [0, 1.05, 0], text: '防御が弱まる可能性', color: '#D3263A', a: sh.i >= 2 ? ease(ramp(t, 5.6, 6.2)) : 0});
    labels.push({p: [0, 1.05, 0], text: '（マウスの気道の細胞の実験）', color: '#7B5234', a: sh.i === 3 ? 1 : 0, dy: 95});
    focus = [0, 0.6, 0];
  } else if (kind === 'water') {
    // 7つ目：1945年の勧告は、食事から取る水分も含めていた（8杯の一部は食べ物から）
    k.glasses = ease(ramp(t, 0.2, 1.6)); k.food = ease(ramp(t, 4.0, 6.5));
    nb.pos = [-1.45, 0, 0.6]; nb.rotY = 0.7; nb.face = t < 4 ? 'normal' : 'surprise';
    if (t > 6.5) { walkTo([-1.45, 0, 0.6], [-1.0, 0, 0.75], 6.6, 7.8); point([-0.2, 0.62, 0], 7.9, 1); }
    sh = shots(t, [[0, (q) => mix(fr([-0.4, 0.6, 0.2], 1.5, 0.45, 0.3), fr([-0.4, 0.6, 0.2], 1.4, 0.15, 0.3), q)], [3.0, (q) => mix({pos: [-0.9, 0.85, 1.1], target: [0.2, 0.6, 0], fov: 40}, {pos: [-0.5, 0.8, 1.0], target: [0.3, 0.6, 0], fov: 40}, q)], [6.4, (q) => mix(fr([-0.3, 0.6, 0.2], 1.4, -0.3, 0.3), fr([-0.3, 0.6, 0.2], 1.3, 0.2, 0.3), q)], [9.4, (q) => mix(fr([0, 0.6, 0], 1.3, 0.1, 0.55), fr([0, 0.6, 0], 1.25, -0.1, 0.6), q)]], dur);
    labels.push({p: [0, 1.15, 0], text: '「1日8杯」', color: '#1F6FEB', a: sh.i === 0 ? ease(ramp(t, 0.6, 1.1)) : 0});
    labels.push({p: [0, 1.15, 0], text: '1945年の勧告：食事の水分も含む', color: '#C47F00', a: sh.i >= 1 ? ease(ramp(t, 3.2, 3.8)) : 0});
    focus = [0, 0.6, 0];
  } else if (kind === 'nail') {
    // 8つ目：爪は伸びていない。周りの皮膚が乾いて縮み、爪が長く見える
    k.shrink = ease(ramp(t, 2.6, 7.5));
    nb.pos = [-1.15, 0, 0.7]; nb.rotY = 0.6; nb.face = t < 2.6 ? 'normal' : 'surprise';
    if (t > 1.0) point([0.25, 0.75, 0.1], 1.2, 1, 7.6);
    if (t > 8.2) { nb.face = 'joy'; }
    sh = shots(t, [[0, (q) => mix(fr([0, 0.65, 0], 1.4, 0.45, 0.28), fr([0, 0.65, 0], 1.3, 0.2, 0.28), q)], [2.6, (q) => mix({pos: [0.7, 0.95, 1.35], target: [0.3, 0.7, 0.05], fov: 34}, {pos: [0.55, 0.9, 1.2], target: [0.3, 0.7, 0.05], fov: 34}, q)], [5.3, (q) => mix({pos: [0.3, 1.9, 0.9], target: [0.3, 0.68, 0.0], fov: 36}, {pos: [0.1, 1.8, 1.1], target: [0.3, 0.68, 0.0], fov: 36}, q)], [8.0, (q) => mix(fr([-0.3, 0.6, 0.2], 1.5, -0.25, 0.25), fr([-0.3, 0.6, 0.2], 1.4, 0.2, 0.25), q)]], dur);
    labels.push({p: [0.3, 1.05, 0.05], text: '爪の先は動かない', color: '#1F6FEB', a: sh.i === 1 || sh.i === 2 ? ease(ramp(t, 3.0, 3.6)) : 0});
    labels.push({p: [0.05, 1.05, 0.05], text: '周りの皮膚が縮む', color: '#D3263A', a: sh.i >= 2 ? ease(ramp(t, 5.5, 6.1)) : 0, dy: -10});
    focus = [0.3, 0.7, 0.05];
  } else if (kind === 'lr') {
    // 9つ目：1,011人の脳を調べても、人を右脳型・左脳型の2タイプに分ける根拠はない
    k.crowd = ease(ramp(t, 0.3, 2.0)); k.split = ease(ramp(t, 3.0, 6.5)); k.glow = ease(ramp(t, 6.5, 8.5));
    nb.pos = [1.3, 0, 0.75]; nb.rotY = -0.6; nb.face = t < 6.5 ? 'think' : 'joy';
    if (t > 6.6) point([0, 1.45, -0.6], 6.8, -1);
    sh = shots(t, [[0, (q) => mix(fr([0, 0.6, 0], 2.4, 0.3, 0.35), fr([0, 0.6, 0], 2.3, 0.05, 0.35), q)], [3.0, (q) => mix({pos: [0, 2.6, 2.4], target: [0, 0.1, 0.2], fov: 40}, {pos: [0.4, 2.4, 2.2], target: [0, 0.1, 0.2], fov: 40}, q)], [6.3, (q) => mix(fr([0, 1.35, -0.6], 1.4, -0.4, 0.15), fr([0, 1.35, -0.6], 1.3, 0.35, 0.15), q)], [9.2, (q) => mix(fr([0.3, 0.8, 0], 2.3, 0.35, 0.25), fr([0.3, 0.8, 0], 2.2, 0.1, 0.25), q)]], dur);
    labels.push({p: [0, 1.55, 0.6], text: '1,011人の脳を調べた', color: '#5E3FC8', a: sh.i === 0 ? ease(ramp(t, 0.5, 1.1)) : 0});
    labels.push({p: [-0.9, 0.45, 0.6], text: '右脳型？', color: '#D3263A', a: sh.i === 1 ? 1 : 0, dx: -20});
    labels.push({p: [0.9, 0.45, 0.6], text: '左脳型？', color: '#1F6FEB', a: sh.i === 1 ? 1 : 0, dx: 20});
    labels.push({p: [0, 2.05, -0.6], text: '2タイプに分ける根拠はない', dy: -60, color: '#C47F00', a: sh.i >= 2 ? ease(ramp(t, 6.8, 7.4)) : 0});
    focus = sh.i === 2 ? [0, 1.35, -0.6] : [0, 0.6, 0];
  }
  return {cam: sh.cam, focus, nabe: nb, k, labels, shot: sh.i};
};

/* ---------- 部品 ---------- */
const phys = (color: string, o: Partial<THREE.MeshPhysicalMaterialParameters> = {}) => new THREE.MeshPhysicalMaterial({color, roughness: 0.45, ...o});
/** 脳：左右の半球（だ円体）の表面を、しわ（脳回）の形に凹凸させたもの。lit 関数で場所ごとに光らせる（頂点の色） */
const Brain: React.FC<{pos: V3; scale?: number; lit: (p: THREE.Vector3) => number; split?: number; opacity?: number}> = ({pos, scale = 1, lit, split = 0, opacity = 1}) => {
  const geos = useMemo(() => [-1, 1].map((sd) => {
    const g = new THREE.SphereGeometry(1, 96, 64); const p = g.attributes.position as THREE.BufferAttribute; const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const fold = 0.045 * Math.sin(v.x * 17 + Math.sin(v.y * 9) * 2.2) * Math.sin(v.z * 15 + Math.cos(v.x * 7) * 2) + 0.03 * Math.sin(v.y * 23 + v.z * 11);
      const r = 1 + fold; v.multiplyScalar(r);
      v.set(v.x * 0.34, v.y * 0.42 * (v.y < 0 ? 0.75 : 1), v.z * 0.78);
      if (sd < 0 ? v.x > -0.02 : v.x < 0.02) v.x = sd * 0.02 + (v.x - sd * 0.02) * 0.25; // 真ん中のみぞ（縦の裂け目）
      p.setXYZ(i, v.x + sd * 0.025, v.y, v.z);
    }
    g.computeVertexNormals(); fixNormals(g); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.count * 3), 3)); return g;
  }), []);
  const m = useMemo(() => new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 0.6, sheenColor: new THREE.Color('#ffe0e0')}), []);
  const tr = opacity < 0.999; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = opacity; m.depthWrite = !tr; m.side = tr ? THREE.DoubleSide : THREE.FrontSide;
  const base = new THREE.Color('#eeb2b0'), hot = new THREE.Color('#ffd76a'); const c = new THREE.Color(); const v = new THREE.Vector3();
  for (const g of geos) { const p = g.attributes.position as THREE.BufferAttribute, col = g.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const L = clamp01(lit(v)); c.copy(base).lerp(hot, L); col.setXYZ(i, c.r * (1 + L * 0.6), c.g * (1 + L * 0.5), c.b); } col.needsUpdate = true; }
  const stem = useMemo(() => phys('#e3a3a0', {roughness: 0.4}), []);
  return (
    <group position={pos} scale={scale}>
      {geos.map((g, i) => <mesh key={i} geometry={g} material={m} position={[(i ? 1 : -1) * split * 0.12, 0, 0]} castShadow receiveShadow />)}
      <mesh position={[0, -0.36, -0.15]} rotation={[0.35, 0, 0]} material={stem}><cylinderGeometry args={[0.08, 0.1, 0.32, 20]} /></mesh>
    </group>
  );
};
/** 脳の中のネットワーク：左右の半球の中に点（神経細胞の集まりの見立て）と線。光る場所（領域）が時間とともに移る。全体も常にうっすら光る（＝使っていない場所はない） */
const BrainNet: React.FC<{pos: V3; scale: number; t: number; a: number; cam?: V3}> = ({pos, scale, t, a, cam}) => {
  const cv = cam ? new THREE.Vector3(...cam) : null; const near = (p: THREE.Vector3) => cv ? Math.min(1, Math.max(0.15, new THREE.Vector3(pos[0] + p.x * scale, pos[1] + p.y * scale, pos[2] + p.z * scale).distanceTo(cv) / 0.32)) : 1;
  const net = useMemo(() => {
    const r = rnd(31); const P: THREE.Vector3[] = [];
    while (P.length < 260) { const u = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); if (u.length() > 1) continue; const sd = u.x < 0 ? -1 : 1;
      P.push(new THREE.Vector3(sd * (0.06 + Math.abs(u.x) * 0.24), u.y * (u.y < 0 ? 0.27 : 0.36), u.z * 0.7)); }
    const E: [number, number][] = []; P.forEach((p, i) => { const d = P.map((q, j) => [p.distanceToSquared(q), j] as [number, number]).sort((x, y) => x[0] - y[0]); for (let n = 1; n <= 3; n++) { const j = d[n][1]; if (j > i) E.push([i, j]); } });
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(E.flatMap(([i, j]) => [P[i].x, P[i].y, P[i].z, P[j].x, P[j].y, P[j].z]), 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(E.length * 6), 3));
    return {P, E, lg};
  }, []);
  const lm = useMemo(() => new THREE.LineBasicMaterial({vertexColors: true, transparent: true, toneMapped: false}), []);
  const nm = useMemo(() => new THREE.MeshBasicMaterial({toneMapped: false}), []);
  const pm = useMemo(() => new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 2.0, 1.4), toneMapped: false}), []);
  const C = [new THREE.Vector3(-0.2, 0.15, 0.4), new THREE.Vector3(0.2, 0.2, -0.2), new THREE.Vector3(-0.18, -0.05, -0.45), new THREE.Vector3(0.22, -0.05, 0.35), new THREE.Vector3(0, 0.25, 0.05)];
  const cols = ['#ffd76a', '#7fd6ff', '#ff8fb1', '#9dff9a', '#c9a6ff'].map((c) => new THREE.Color(c));
  const heat = (p: THREE.Vector3) => { let best = 0, ci = 0; C.forEach((c, i) => { const w = Math.max(0, Math.sin(t * 2.2 - i * 1.25)); const v = w * Math.exp(-p.distanceToSquared(c) / 0.05); if (v > best) { best = v; ci = i; } }); return {v: best, ci}; };
  const lc = net.lg.attributes.color as THREE.BufferAttribute; const tmp = new THREE.Color();
  net.E.forEach(([i, j], e) => { for (const [n, idx] of [[0, i], [1, j]] as [number, number][]) { const h = heat(net.P[idx]); tmp.setRGB(0.7, 0.6, 1.0).lerp(cols[h.ci], Math.min(1, h.v * 1.2)).multiplyScalar(0.5 + h.v * 1.6); lc.setXYZ(e * 2 + n, tmp.r, tmp.g, tmp.b); } });
  lc.needsUpdate = true; lm.opacity = a;
  if (a < 0.02) return null;
  return (
    <group position={pos} scale={scale}>
      <lineSegments geometry={net.lg} material={lm} />
      {net.P.map((p, i) => { const h = heat(p); const c = new THREE.Color(0.75, 0.62, 0.95).lerp(cols[h.ci], Math.min(1, h.v * 1.3)).multiplyScalar(0.8 + h.v * 1.8); const m = nm.clone(); m.color = c; m.transparent = true; m.opacity = a;
        return <mesh key={i} position={p} material={m} scale={(0.8 + h.v * 1.4) * a * near(p)}><sphereGeometry args={[0.008, 8, 6]} /></mesh>; })}
      {net.E.filter((_, e) => e % 9 === 0).map(([i, j], n) => { const f = (t * 1.3 + n * 0.37) % 1; const p = net.P[i].clone().lerp(net.P[j], f); return heat(p).v > 0.25 ? <mesh key={'pl' + n} position={p} material={pm} scale={a * near(p)}><sphereGeometry args={[0.016, 8, 6]} /></mesh> : null; })}
    </group>
  );
};
/** 9枚のカード（番号入り）。k=0→1 で 1 から順に現れる */
const Cards9: React.FC<{k: number; t: number}> = ({k, t}) => {
  const mats = useMemo(() => Array.from({length: 9}, (_, i) => {
    const col = ['#5E3FC8', '#D3263A', '#C47F00', '#1F6FEB', '#E36414', '#2A9D8F', '#3A86FF', '#8E1F2C', '#7B5234'][i];
    const tex = texCanvas('card9_' + i, 256, 320, (c) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 256, 320); c.fillStyle = col; c.fillRect(14, 14, 228, 292); c.fillStyle = '#ffffff'; c.font = '900 190px "Noto Sans CJK JP", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), 128, 150); c.font = '900 56px "Noto Sans CJK JP", sans-serif'; c.fillText('？', 128, 268); });
    return new THREE.MeshPhysicalMaterial({map: tex, roughness: 0.35, clearcoat: 0.6});
  }), []);
  const edge = useMemo(() => phys('#ffffff', {roughness: 0.4}), []);
  return <>{mats.map((m, i) => { const a = -0.95 + i * (1.9 / 8); const s = ease(clamp01(k * 9 - i)); if (s <= 0) return null;
    const x = Math.sin(a) * 0.95, z = 0.5 - Math.cos(a) * 0.5; const y = 0.95 + 0.025 * Math.sin(t * 2 + i) + (1 - s) * 0.4;
    return <group key={i} position={[x, y, z]} rotation={[0, -a * 0.8 + (1 - s) * 2.5, 0]} scale={s * 0.78}><mesh material={edge} castShadow><boxGeometry args={[0.34, 0.42, 0.02]} /></mesh><mesh position={[0, 0, 0.011]} material={m}><planeGeometry args={[0.32, 0.4]} /></mesh></group>; })}</>;
};
/** ストップウォッチ（0〜5秒の目盛り）。v = 針の位置（秒） */
const Watch: React.FC<{pos: V3; v: number}> = ({pos, v}) => {
  const face = useMemo(() => new THREE.MeshPhysicalMaterial({map: texCanvas('watch5', 512, 512, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(256, 256, 250, 0, 7); c.fill();
    c.fillStyle = '#ffe1e1'; c.beginPath(); c.moveTo(256, 256); c.arc(256, 256, 230, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 / 5); c.fill();
    c.fillStyle = '#222'; c.font = '900 64px "Noto Sans CJK JP", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; c.fillText(String(i === 0 ? 5 : i), 256 + Math.cos(a) * 180, 256 + Math.sin(a) * 180); c.fillRect(256 + Math.cos(a) * 222 - 4, 256 + Math.sin(a) * 222 - 4, 8, 8); }
    c.font = '900 44px "Noto Sans CJK JP", sans-serif'; c.fillText('秒', 256, 340); }), roughness: 0.3, clearcoat: 0.8}), []);
  const rim = useMemo(() => phys('#3a3f4b', {roughness: 0.25, metalness: 0.6, clearcoat: 1}), []); const hand = useMemo(() => phys('#D3263A', {roughness: 0.3}), []);
  const a = -v / 5 * Math.PI * 2;
  return <group position={pos} rotation={[0, -0.35, 0]} scale={0.55}>
    <mesh rotation={[Math.PI / 2, 0, 0]} material={rim} castShadow><cylinderGeometry args={[0.36, 0.36, 0.07, 48]} /></mesh>
    <mesh position={[0, 0, 0.037]} material={face}><circleGeometry args={[0.33, 48]} /></mesh>
    <mesh position={[0, 0.42, 0]} material={rim}><cylinderGeometry args={[0.05, 0.05, 0.1, 20]} /></mesh>
    <group position={[0, 0, 0.045]} rotation={[0, 0, a]}><mesh position={[0, 0.13, 0]} material={hand}><boxGeometry args={[0.025, 0.27, 0.01]} /></mesh></group>
    <mesh position={[0, 0, 0.05]} material={hand}><circleGeometry args={[0.03, 20]} /></mesh>
  </group>;
};
/** 舌（tongue3d の形を流用）＋受容体の色の粒／誤りの地図のタイル */
const Tongue: React.FC<{pos: V3; scale: number; rec?: number; map?: number}> = ({pos, scale, rec = 0, map = 0}) => {
  const geo = useMemo(() => fixNormals(makeTongueGeo(-0.22), new THREE.Vector3(0, 1, 0)), []); // 縁の重なった点の法線を直す（黒フレーム対策）
  const m = useMemo(() => phys('#e88f94', {roughness: 0.32, clearcoat: 0.85, clearcoatRoughness: 0.2, sheen: 0.5, sheenColor: new THREE.Color('#ffd0d4')}), []);
  const pts = useMemo(() => { const r = rnd(77); const out: {p: [number, number, number]; c: number}[] = []; for (let i = 0; i < 420; i++) { const u = r() * 1.8 - 0.9, v = 0.06 + r() * 0.9; if (halfW(v) < 0.05) continue; out.push({p: surf(u, v), c: i % 4}); } return out; }, []);
  const rm = useMemo(() => TASTES.map((x) => phys(x.col, {roughness: 0.25, clearcoat: 1, emissive: new THREE.Color(x.col), emissiveIntensity: 0.25})), []);
  const tm = useMemo(() => TASTES.map((x) => phys(x.col, {roughness: 0.4, transparent: true, opacity: 0.85})), []);
  return (
    <group position={pos} scale={scale}>
      <mesh geometry={geo} material={m} castShadow receiveShadow />
      {rec > 0 ? pts.map((q, i) => { const s = clamp01(rec * 3 - (i / pts.length) * 2); return s > 0 ? <mesh key={i} position={[q.p[0], q.p[1] + 0.02, q.p[2]]} material={rm[q.c]} scale={s}><sphereGeometry args={[0.017, 10, 8]} /></mesh> : null; }) : null}
      {map > 0 ? ZONES.map(([c, u, v, wu, wv], i) => { const p = surf(u, v); return <mesh key={'z' + i} position={[p[0], p[1] + 0.03, p[2]]} rotation={[-Math.PI / 2, 0, 0]} material={tm[c]} scale={map}><planeGeometry args={[wu * 2 * halfW(v), wv * 3.4]} /></mesh>; }) : null}
    </group>
  );
};
/** 肌の板（髪・爪のカットの土台）：表面のきめのテクスチャ */
const skinTex = () => texCanvas('bm_skin', 512, 512, (c) => { c.fillStyle = '#e9b9a0'; c.fillRect(0, 0, 512, 512); const r = rnd(5); c.strokeStyle = 'rgba(200,140,120,0.16)'; c.lineWidth = 1.5;
  for (let i = 0; i < 70; i++) { const x = r() * 512, y = r() * 512, a = r() * 6.28; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 50, y + Math.sin(a) * 50); c.stroke(); } }, {repeat: [2, 2]});

const Stage: React.FC<{color?: string}> = ({color = '#efe4dc'}) => {
  const m = useMemo(() => new THREE.MeshStandardMaterial({color, roughness: 0.85}), [color]);
  return <mesh rotation={[-Math.PI / 2, 0, 0]} material={m} receiveShadow><circleGeometry args={[12, 64]} /></mesh>;
};
const Hair: React.FC<{x: number; z: number; cut: number; grow: number; tilt?: number}> = ({x, z, cut, grow, tilt = 0}) => {
  // 自然な毛：先が細い円すい（長さ0.55）。cut=1 で高さ0.08で平らに切れる → grow で平らな先のまま伸びる
  const m = useMemo(() => phys('#3a2a22', {roughness: 0.3, clearcoat: 0.8}), []);
  const tip = useMemo(() => lathe([[0.022, 0], [0.021, 0.3], [0.014, 0.45], [0.002, 0.55]], 16), []);
  const L = cut < 0.5 ? 1 : 0; const h = 0.08 + grow * 0.22;
  return (
    <group position={[x, 0.2, z]} rotation={[0, 0, tilt]}>
      {L ? <mesh geometry={tip} material={m} castShadow /> : <mesh position={[0, h / 2, 0]} material={m} castShadow><cylinderGeometry args={[0.022, 0.022, h, 16]} /></mesh>}
    </group>
  );
};

/** 場面ごとの色（背景, 床）。章ごとに色で場面の変化が分かるように */
const PAL: Record<string, [string, string]> = {dropans: ['#e2ecfa', '#d3e0f2'], thumbA: ['#ffd84a', '#f2c230'], thumbB: ['#8fd6ff', '#6cc1f2'], thumbC: ['#c4b2ff', '#ad97f7'], hook: ['#f4e6dc', '#ead8cc'], promise: ['#fbefd2', '#f1dfb4'], teaser: ['#e2ecfa', '#d3e0f2'], brainq: ['#ece4fb', '#ddd1f3'], brainin: ['#ece4fb', '#ddd1f3'], brainall: ['#ece4fb', '#ddd1f3']};
export const ClipScene: React.FC<{kind: string; t: number; dur: number}> = ({kind, t, dur}) => {
  const s = clipState(kind, t, dur); const k = s.k; const nb = s.nabe;
  const formers: Former[] = useMemo(() => [
    {pos: [0, 6, 2], size: [8, 8], color: '#fff6f0', k: 1.5, lookAt: [0, 0, 0]}, {pos: [-5, 2.5, 3], size: [3, 4], color: '#ffe8d6', k: 3.2, lookAt: [0, 0.5, 0]},
    {pos: [5, 2, -1], size: [2, 5], color: '#dbe8ff', k: 1.8, lookAt: [0, 0.5, 0]}, {pos: [0, 1, 8], size: [6, 3], color: '#ffffff', k: 1.0, lookAt: [0, 0.5, 0]}], []);
  const dark = kind === 'carrot' ? 0.55 : 1;
  const mats = useMemo(() => ({
    tile: new THREE.MeshPhysicalMaterial({color: '#d9dde3', roughness: 0.3, clearcoat: 0.6}), germ: phys('#57b86a', {roughness: 0.3, clearcoat: 1, emissive: new THREE.Color('#2f8a45'), emissiveIntensity: 0.2}),
    melon: phys('#f0465a', {roughness: 0.3, clearcoat: 0.9, sheen: 0.4}), rind: phys('#2f7d3a', {roughness: 0.45, side: THREE.DoubleSide}), rindIn: phys('#e9f2c8', {roughness: 0.5, side: THREE.DoubleSide}), seed: phys('#1d1a18', {roughness: 0.2, clearcoat: 1}), gummy: phys('#f2c14e', {roughness: 0.2, clearcoat: 1, transparent: true, opacity: 0.92}),
    carrot: phys('#f08a24', {roughness: 0.45, clearcoat: 0.3}), leaf: phys('#4f9a3e', {roughness: 0.6}), glass: new THREE.MeshPhysicalMaterial({color: '#ffffff', roughness: 0.04, transparent: true, opacity: 0.25, clearcoat: 1, depthWrite: false}),
    water: phys('#7fc3ff', {roughness: 0.1, transparent: true, opacity: 0.75, clearcoat: 1}), wood: phys('#9a6a44', {roughness: 0.45, clearcoat: 0.4}),
    soup: phys('#f3d6a0', {roughness: 0.25, clearcoat: 1}), bowl: phys('#f7f3ec', {roughness: 0.2, clearcoat: 1}), apple: phys('#d8434a', {roughness: 0.3, clearcoat: 0.8}), rice: phys('#fbfaf5', {roughness: 0.6}),
    skin: new THREE.MeshPhysicalMaterial({map: skinTex(), roughness: 0.45, sheen: 0.7, sheenColor: new THREE.Color('#ffdccc'), clearcoat: 0.3}),
    nail: phys('#f3c9c4', {roughness: 0.12, clearcoat: 1, sheen: 0.4}), nailTip: phys('#fbf4ee', {roughness: 0.2, clearcoat: 1}), cell: phys('#f2b3a5', {roughness: 0.35, clearcoat: 0.6, sheen: 0.6}), virus: phys('#7f6ad0', {roughness: 0.3, clearcoat: 0.8}),
    shield: new THREE.MeshPhysicalMaterial({color: '#8fd3ff', roughness: 0.1, transparent: true, opacity: 0.35, clearcoat: 1, depthWrite: false}),
    therm: phys('#ffffff', {roughness: 0.15, clearcoat: 1}), red: phys('#e0413a', {roughness: 0.3}), blue: phys('#3a7be0', {roughness: 0.3}),
    person: phys('#9fa8b8', {roughness: 0.5}), meterBg: phys('#2b2f3a', {roughness: 0.4}), meterFill: phys('#ffb43c', {roughness: 0.3, emissive: new THREE.Color('#ffb43c'), emissiveIntensity: 0.4}),
    flash: new THREE.MeshBasicMaterial({color: new THREE.Color(2, 1.6, 0.6), transparent: true, opacity: 0.8, toneMapped: false, side: THREE.DoubleSide}),
    line: phys('#ffffff', {roughness: 0.3, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.4}), ruler: phys('#f5f1e6', {roughness: 0.5}), tick: phys('#333333', {roughness: 0.5}),
  }), []);
  const fingerGeo = useMemo(() => lathe([[0.0, -0.75], [0.16, -0.72], [0.175, -0.4], [0.165, -0.1], [0.172, 0.05], [0.16, 0.2], [0.13, 0.3], [0.07, 0.36], [0.0, 0.375]], 48), []);
  const rr = useMemo(() => { const r = rnd(9); return Array.from({length: 1100}, () => r()); }, []);
  const obj: JSX.Element[] = [];
  const dropProps = (off: V3, key: string) => { const out: JSX.Element[] = [];
    out.push(<mesh key={key + 'tl'} position={[off[0] + 0.3, 0.01, off[2]]} material={mats.tile} receiveShadow><boxGeometry args={[2.4, 0.02, 1.4]} /></mesh>);
    for (let i = 0; i < 90; i++) { const x = rr[i] * 2.2 - 0.8, z = rr[i + 90] * 1.2 - 0.6; const onMelon = Math.abs(x) < 0.22 && Math.abs(z) < 0.12; const onDry = Math.abs(x - 0.7) < 0.12 && Math.abs(z) < 0.1;
      let y = 0.03; if (onMelon) y = 0.03 + (k.transfer ?? 0) * (rr[i + 180] < 0.85 ? 0.1 : 0); if (onDry) y = 0.03 + (k.drytransfer ?? 0) * (rr[i + 180] < 0.35 ? 0.1 : 0);
      out.push(<mesh key={key + 'g' + i} position={[off[0] + x, y, off[2] + z]} material={mats.germ}><sphereGeometry args={[0.014, 8, 6]} /></mesh>); }
    const fy = lerp(1.1, 0.06, k.fall ?? 0); out.push(<group key={key + 'ml'} position={[off[0], fy, off[2]]} rotation={[0, 0, (1 - (k.fall ?? 0)) * 0.6]}><group position={[-0.2, 0, 0]} rotation={[0, -0.55, 0]}>
      <mesh material={mats.melon} castShadow><cylinderGeometry args={[0.36, 0.36, 0.09, 32, 1, false, 0, 1.1]} /></mesh>
      <mesh material={mats.rindIn}><cylinderGeometry args={[0.375, 0.375, 0.092, 32, 1, true, 0, 1.1]} /></mesh>
      <mesh material={mats.rind}><cylinderGeometry args={[0.395, 0.395, 0.094, 32, 1, true, 0, 1.1]} /></mesh>
      {[[0.2, 0.3], [0.26, 0.6], [0.18, 0.8], [0.29, 0.25], [0.13, 0.55], [0.24, 0.95]].map(([r, a], i) => <mesh key={i} position={[Math.sin(a) * r, 0.046, Math.cos(a) * r]} rotation={[0, a, 0]} scale={[1, 0.4, 1.7]} material={mats.seed}><sphereGeometry args={[0.012, 10, 8]} /></mesh>)}
    </group></group>);
    if ((k.dry ?? 0) > 0) out.push(<mesh key={key + 'gm'} position={[off[0] + 0.7, lerp(0.9, 0.06, k.dry), off[2]]} material={mats.gummy} castShadow><boxGeometry args={[0.22, 0.1, 0.18]} /></mesh>);
    return out; };
  const nailProps = (off: V3, key: string) => { const sh = k.shrink ?? 0; return [
    <mesh key={key + 'cush'} position={[off[0] + 0.15, 0.25, off[2] + 0.05]} material={mats.wood} castShadow receiveShadow><boxGeometry args={[1.4, 0.5, 0.8]} /></mesh>,
    <group key={key + 'fg'} position={[off[0] + 0.2, 0.7, off[2]]}>
      <mesh geometry={fingerGeo} position={[-0.05 - sh * 0.05, 0, 0]} rotation={[0, 0, -Math.PI / 2]} material={mats.skin} castShadow receiveShadow scale={[1 - sh * 0.07, 1, 1 - sh * 0.07]} />
      <mesh position={[0.14, 0.135, 0]} rotation={[0, 0, -0.1]} scale={[1, 0.18, 0.72]} material={mats.nail} castShadow><sphereGeometry args={[0.15, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh position={[0.275, 0.12, 0]} rotation={[0, 0, -0.35]} scale={[0.35, 0.12, 0.7]} material={mats.nailTip} castShadow><sphereGeometry args={[0.14, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh position={[-0.02 - sh * 0.1, 0.145, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 1]} material={mats.skin} castShadow><capsuleGeometry args={[0.025, 0.17, 8, 16]} /></mesh>
    </group>]; };
  if (kind === 'hook') {
    obj.push(<Brain key="b" pos={[-1.7, 0.95, -0.3]} scale={0.9} lit={(p) => (p.x < -0.05 && p.y > 0.02 && p.z > 0.25 ? 1 : 0) * (0.75 + 0.25 * Math.sin(t * 8))} />);
    obj.push(<mesh key="ped" position={[-1.7, 0.2, -0.3]} material={mats.wood} castShadow receiveShadow><cylinderGeometry args={[0.3, 0.36, 0.4, 32]} /></mesh>);
    obj.push(<Tongue key="t" pos={[0.1, 0.05, -0.75]} scale={0.65} map={1} />);
    obj.push(...dropProps([1.9, 0, 0.1], 'd'));
  }
  if (kind.startsWith('thumb')) {
    if (kind !== 'thumbC') { obj.push(<Brain key="b" pos={[-0.75, 0.72, -0.05]} scale={0.9} lit={(p) => (p.x > 0.05 && p.y > 0.02 && p.z > 0.25 ? 1 : 0)} />); obj.push(<mesh key="ped" position={[-0.75, 0.15, -0.05]} material={mats.wood} castShadow receiveShadow><cylinderGeometry args={[0.26, 0.31, 0.3, 32]} /></mesh>); }
    if (kind !== 'thumbB') obj.push(<Tongue key="t" pos={kind === 'thumbC' ? [-0.85, 0.03, 0.0] : [0.1, 0.03, 0.3]} scale={kind === 'thumbC' ? 0.5 : 0.4} map={1} />);
    if (kind !== 'thumbA') obj.push(...dropProps(kind === 'thumbC' ? [0.15, 0, 0.45] : [0.05, 0, 0.45], 'd'));
  }
  if (kind === 'dropans') {
    obj.push(...dropProps([0, 0, 0], 'd'));
    if ((k.flash ?? 0) > 0) obj.push(<mesh key="fl" position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={0.3 + (1 - (k.flash ?? 0)) * 1.2} material={mats.flash}><ringGeometry args={[0.28, 0.34, 48]} /></mesh>);
    obj.push(<Watch key="sw" pos={[0.78, 0.5, -0.25]} v={k.watch ?? 0} />);
  }
  if (kind === 'promise') obj.push(<Cards9 key="c9" k={k.cards ?? 0} t={t} />);
  if (kind === 'teaser') { obj.push(...dropProps([-1.8, 0, 0], 'd')); obj.push(...nailProps([1.8, 0, 0], 'n')); }
  if (kind === 'brainq' || kind === 'brainin' || kind === 'brainall') {
    const B: V3 = [0, 0.78, 0]; const spread = k.spread ?? 0, b10 = k.brain10 ?? 0;
    if ((k.bg ?? 0) < 0.85) obj.push(<Brain key="b" pos={B} scale={0.85} opacity={(k.shell ?? 1) * (1 - clamp01(((k.bg ?? 0) - 0.5) / 0.35))} lit={(p) => Math.max(b10 * (p.x < -0.05 && p.y > 0.02 && p.z > 0.25 ? 1 : 0) * (0.8 + 0.2 * Math.sin(t * 5)), clamp01(spread * 2.2 - (Math.atan2(p.z, p.x) + Math.PI) / (2 * Math.PI) * 1.6) * (0.6 + 0.4 * Math.sin(t * 4 + p.x * 9 + p.z * 7)))} />);
    if ((k.bg ?? 0) < 0.5) obj.push(<mesh key="ped" position={[0, 0.17, 0]} material={mats.wood} castShadow receiveShadow><cylinderGeometry args={[0.26, 0.31, 0.34, 32]} /></mesh>);
    if ((k.net ?? 0) > 0) obj.push(<BrainNet key="net" pos={B} scale={0.85} t={t} a={k.net ?? 0} cam={s.cam.pos} />);
  }
  if (kind === 'opening' || kind === 'brain') {
    const B: V3 = kind === 'opening' ? [-1.15, 0.85, -0.2] : [0, 1.0, 0];
    const spread = k.spread ?? 0, b10 = k.brain10 ?? 0;
    obj.push(<Brain key="b" pos={B} scale={kind === 'opening' ? 0.95 : 1.1} lit={(p) => Math.max(b10 * (p.x > 0.3 && p.y > 0.05 && p.z > 0.3 ? 1 : 0), clamp01(spread * 2.2 - (Math.atan2(p.z, p.x) + Math.PI) / (2 * Math.PI) * 1.6) * (0.6 + 0.4 * Math.sin(t * 4 + p.x * 9 + p.z * 7)))} />);
    obj.push(<mesh key="ped" position={[B[0], 0.2, B[2]]} material={mats.wood} castShadow receiveShadow><cylinderGeometry args={[0.32, 0.38, 0.4, 32]} /></mesh>);
    if (kind === 'opening') obj.push(<Tongue key="t" pos={[1.25, 0.05, -0.3]} scale={0.55} map={k.map} />);
  }
  if (kind === 'tongue') obj.push(<Tongue key="t" pos={[0, 0, 0]} scale={1} rec={k.rec} />);
  if (kind === 'hair') {
    obj.push(<mesh key="sk" position={[0, 0.1, 0]} material={mats.skin} castShadow receiveShadow><boxGeometry args={[2.2, 0.2, 1.4]} /></mesh>);
    [[-0.25, -0.15], [0.0, 0.05], [0.22, -0.1], [0.4, 0.12], [0.08, 0.3], [-0.12, 0.25]].forEach(([x, z], i) => obj.push(<Hair key={i} x={x} z={z} cut={k.cut} grow={k.grow} tilt={(i - 2.5) * 0.06} />));
    if (k.razor > 0 && k.razor < 1) { const x = lerp(-0.9, 0.9, k.razor); obj.push(<group key="rz" position={[x, 0.3, 0.05]}><mesh material={mats.therm} castShadow><boxGeometry args={[0.08, 0.05, 0.9]} /></mesh><mesh position={[-0.25, 0.08, 0]} rotation={[0, 0, 0.9]} material={mats.blue}><boxGeometry args={[0.5, 0.05, 0.1]} /></mesh></group>); }
  }
  if (kind === 'drop') obj.push(...dropProps([0, 0, 0], ''));
  if (kind === 'carrot') {
    obj.push(<mesh key="tb" position={[0.0, 0.25, 0.25]} material={mats.wood} castShadow receiveShadow><boxGeometry args={[0.6, 0.5, 0.4]} /></mesh>);
    const n = 1 + Math.round((k.more ?? 0) * 5);
    for (let i = 0; i < n; i++) obj.push(<group key={'c' + i} position={[-0.15 + (i % 3) * 0.15, 0.53 + Math.floor(i / 3) * 0.06, 0.2 + (i % 2) * 0.1]} rotation={[0, i, Math.PI / 2]}><mesh material={mats.carrot} castShadow><coneGeometry args={[0.04, 0.26, 16]} /></mesh><mesh position={[0, 0.15, 0]} material={mats.leaf}><coneGeometry args={[0.03, 0.08, 8]} /></mesh></group>);
    // 見る働きのメーター：不足 → ふつう（線）まで。もっと食べても線を超えない
    const lvl = 0.25 + 0.5 * (k.meter ?? 0); obj.push(<group key="mt" position={[0.75, 0.0, 0]}><mesh position={[0, 0.5, 0]} material={mats.meterBg} castShadow><boxGeometry args={[0.24, 1.0, 0.12]} /></mesh>
      <mesh position={[0, 0.02 + lvl * 0.96 / 2 + 0.02, 0.065]} material={mats.meterFill}><boxGeometry args={[0.18, lvl * 0.96, 0.02]} /></mesh>
      <mesh position={[0, 0.04 + 0.75 * 0.96, 0.08]} material={mats.line}><boxGeometry args={[0.32, 0.02, 0.02]} /></mesh></group>);
  }
  if (kind === 'nose') {
    for (let i = 0; i < 11; i++) obj.push(<mesh key={'cl' + i} position={[-1.0 + i * 0.2, 0.3, 0]} material={mats.cell} castShadow><capsuleGeometry args={[0.085, 0.36, 8, 16]} /></mesh>);
    for (let i = 0; i < 11; i++) { const sc = 1 - 0.55 * (k.weak ?? 0) * (i % 2 ? 1 : 0.6); obj.push(<mesh key={'sh' + i} position={[-1.0 + i * 0.2, 0.62, 0]} material={mats.shield} scale={sc}><sphereGeometry args={[0.11, 16, 12]} /></mesh>); }
    const nv = Math.round((k.virus ?? 0) * 12); for (let i = 0; i < nv; i++) { const x = -1.0 + rr[i] * 2.0, y = 0.95 + rr[i + 20] * 0.35 - (k.weak ?? 0) * 0.18 * (i % 2); obj.push(<group key={'v' + i} position={[x, y, rr[i + 40] * 0.2 - 0.1]} rotation={[t + i, t * 0.7, 0]}><mesh material={mats.virus}><icosahedronGeometry args={[0.05, 1]} /></mesh></group>); }
    const tlev = 1 - 0.55 * (k.cool ?? 0); obj.push(<group key="th" position={[1.45, 0.1, 0.1]}><mesh position={[0, 0.45, 0]} material={mats.therm} castShadow><cylinderGeometry args={[0.06, 0.06, 0.9, 24]} /></mesh><mesh position={[0, 0, 0]} material={mats.red}><sphereGeometry args={[0.1, 20, 14]} /></mesh>
      <mesh position={[0, 0.05 + tlev * 0.4, 0.035]} material={(k.cool ?? 0) > 0.5 ? mats.blue : mats.red}><boxGeometry args={[0.04, tlev * 0.8, 0.02]} /></mesh></group>);
  }
  if (kind === 'water') {
    obj.push(<mesh key="tb" position={[0, 0.25, 0]} material={mats.wood} castShadow receiveShadow><boxGeometry args={[2.0, 0.5, 0.6]} /></mesh>);
    for (let i = 0; i < 8; i++) { const x = -0.84 + i * 0.24; const food = (k.food ?? 0) > 0 && i >= 5; const g = k.glasses ?? 0; const fd = food ? ease(clamp01((k.food ?? 0) * 3 - (i - 5))) : 0;
      if (fd < 0.5) obj.push(<group key={'w' + i} position={[x, 0.5, 0]} scale={g * (1 - fd * 2 > 0 ? 1 - fd * 2 : 0.01)}><mesh position={[0, 0.12, 0]} material={mats.glass}><cylinderGeometry args={[0.07, 0.06, 0.24, 24, 1, true]} /></mesh><mesh position={[0, 0.09, 0]} material={mats.water}><cylinderGeometry args={[0.064, 0.056, 0.17, 24]} /></mesh></group>);
      else { const s = (fd - 0.5) * 2; const it = i === 5 ? <><mesh material={mats.bowl} castShadow><sphereGeometry args={[0.09, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /></mesh><mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.soup}><circleGeometry args={[0.085, 24]} /></mesh></>
        : i === 6 ? <mesh position={[0, 0.06, 0]} material={mats.apple} castShadow><sphereGeometry args={[0.07, 20, 14]} /></mesh> : <><mesh material={mats.bowl} castShadow><sphereGeometry args={[0.08, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /></mesh><mesh position={[0, 0.0, 0]} material={mats.rice}><sphereGeometry args={[0.07, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh></>;
        obj.push(<group key={'f' + i} position={[x, 0.5 + (i === 6 ? 0 : 0.09), 0]} scale={s}>{it}<mesh position={[0, 0.2 + 0.03 * Math.sin(t * 3 + i), 0]} material={mats.water}><sphereGeometry args={[0.025, 12, 10]} /></mesh></group>); }
    }
  }
  if (kind === 'nail') {
    obj.push(...nailProps([0, 0, 0], ''));
    obj.push(<group key="rl" position={[0.2, 0.51, 0.3]}><mesh material={mats.ruler} castShadow><boxGeometry args={[1.0, 0.02, 0.12]} /></mesh>{Array.from({length: 11}, (_, i) => <mesh key={i} position={[-0.5 + i * 0.1, 0.015, -0.03]} material={mats.tick}><boxGeometry args={[0.006, 0.006, i % 5 ? 0.04 : 0.07]} /></mesh>)}
      <mesh position={[0.22, 0.03, 0]} material={mats.blue}><boxGeometry args={[0.01, 0.04, 0.12]} /></mesh></group>);
  }
  if (kind === 'lr') {
    obj.push(<Brain key="lrb" pos={[0, 1.35, -0.6]} scale={0.95} split={0.6} lit={(p) => (k.glow ?? 0) * (0.55 + 0.45 * Math.sin(t * 4 + p.x * 9 + p.z * 7))} />);
    obj.push(<mesh key="ped" position={[0, 0.4, -0.6]} material={mats.wood} castShadow receiveShadow><cylinderGeometry args={[0.32, 0.38, 0.8, 32]} /></mesh>);
    // 人の粒（1,011人の代わりの小さな人形。人数を数える意味はない）：左右の門に分かれず、真ん中に集まったまま
    for (let i = 0; i < 120; i++) { const gx = (i % 15) / 14 * 1.6 - 0.8, gz = Math.floor(i / 15) / 7 * 0.7 + 0.25; const side = rr[i] < 0.5 ? -1 : 1; const sp = (k.split ?? 0) * (0.5 + 0.5 * Math.sin(i)) * 0.25 * side;
      obj.push(<group key={'p' + i} position={[gx + sp * (1 - (k.split ?? 0) * 0.6), 0, gz]} scale={k.crowd}><mesh position={[0, 0.06, 0]} material={mats.person}><capsuleGeometry args={[0.02, 0.06, 4, 8]} /></mesh><mesh position={[0, 0.13, 0]} material={mats.person}><sphereGeometry args={[0.022, 10, 8]} /></mesh></group>); }
    for (const sd of [-1, 1]) obj.push(<group key={'gate' + sd} position={[sd * 1.15, 0, 0.6]}><mesh position={[0, 0.3, 0]} material={sd < 0 ? mats.red : mats.blue} castShadow><boxGeometry args={[0.06, 0.6, 0.06]} /></mesh><mesh position={[0, 0.3, 0.4]} material={sd < 0 ? mats.red : mats.blue} castShadow><boxGeometry args={[0.06, 0.6, 0.06]} /></mesh><mesh position={[0, 0.6, 0.2]} material={sd < 0 ? mats.red : mats.blue}><boxGeometry args={[0.06, 0.06, 0.46]} /></mesh></group>);
  }
  return (
    <>
      <CamH pose={s.cam} />
      <color attach="background" args={[new THREE.Color(kind.startsWith('pose_') ? '#00ff00' : PAL[kind]?.[0] ?? (kind === 'carrot' ? '#cfc6d6' : '#f3ebe6')).lerp(new THREE.Color('#1d1630'), (k.bg ?? 0) * 0.9)]} />
      <Lightformers formers={formers} base="#5a4a50" intensity={0.8 * dark} />
      <hemisphereLight args={['#fff7f2', '#b89aa0', 0.45 * dark]} />
      <directionalLight position={[-3, 5, 4.5]} intensity={2.4 * dark} color="#fff2e6" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-3.5} shadow-camera-right={3.5} shadow-camera-top={3.5} shadow-camera-bottom={-3.5} shadow-camera-near={0.5} shadow-camera-far={20} shadow-bias={-0.0003} shadow-normalBias={0.02} shadow-radius={4} />
      <directionalLight position={[3, 2, -3]} intensity={0.8} color="#ffd8e8" />
      <directionalLight position={[0.5, 1, 6]} intensity={0.7} color="#ffffff" />
      {(k.bg ?? 0) < 0.5 && !kind.startsWith('pose_') ? <Stage color={PAL[kind]?.[1] ?? (kind === 'drop' ? '#e9e4de' : '#efe4dc')} /> : null}
      {obj}
      {kind.startsWith('thumb') ? null : <NabeHQ look="nabe" position={nb.pos} rotY={nb.rotY} scale={nb.scale ?? S} face={nb.face} talk={nb.talk ?? 0} armL={nb.armL ?? null} armR={nb.armR ?? null}
        headYaw={nb.headYaw ?? 0} headPitch={nb.headPitch ?? 0} walk={nb.walk ?? 0} walkPhase={nb.walkPhase ?? 0} jump={nb.jump ?? 0} t={t} />}
      <PostFX focus={s.focus} bokeh={(k.bg ?? 0) > 0.3 ? 0 : 2} focusRange={(k.bg ?? 0) > 0.3 ? 3 : 0.8} bloom={(k.bg ?? 0) > 0.3 ? 0.45 : 0.3} ao={1.6} />
    </>
  );
};

/** ラベル（横画面用）：内容の帯 y 170〜820、x 120〜1800 に収める */
export const ClipOverlay: React.FC<{kind: string; t: number; dur: number}> = ({kind, t, dur}) => {
  const s = clipState(kind, t, dur);
  return <>{s.labels.filter((l) => (l.a ?? 1) > 0.01).map((l, i) => {
    const q = projH(s.cam, l.p); if (!q) return null;
    const fs = Math.min(84, Math.floor(1500 / Math.max(1, [...l.text].length)));
    const w = [...l.text].length * fs + 70; const x = Math.min(1800 - w / 2, Math.max(120 + w / 2, q.x + (l.dx ?? 0))); const y = Math.min(800, Math.max(190, q.y + (l.dy ?? 0)));
    return <div key={i} style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%,-50%)', opacity: l.a ?? 1, background: l.color, color: '#fff', fontFamily: FONT, fontWeight: 900, fontSize: fs, padding: '10px 34px', borderRadius: 60, border: '6px solid #fff', boxShadow: '0 8px 20px rgba(0,0,0,.35)', whiteSpace: 'nowrap'}}>{l.text}</div>;
  })}</>;
};
