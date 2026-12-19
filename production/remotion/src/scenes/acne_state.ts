/**
 * みんなの悩み解決 1「ニキビ、潰すと中で何が起きてる？」の「時間 → 場面の状態」（React なし。tools/framecheck.mjs からも読む）
 * 舞台：皮膚の断面ジオラマ（幅3m。表面 y=0、手前の切り口 z=0.4）。毛穴（毛包）は x=0 で、切り口に縦半分の断面が見える。
 * なべちゃんこは小さく（0.55倍）表面に立つ（スケールの変化）。カメラは毛穴の中へ入る・回り込む。
 * 変化の量（0〜1）：clog 詰まり / bact 菌 / red 赤み・腫れ / crack 壁のひび / leak 漏れ / rewind 巻き戻し中
 */
import * as THREE from 'three';
import {Pose, mix, ease, easeIO, ramp, lerp, clamp01} from './math';
import {V3, Char, mk, armBlend, aim, add, NAT, keyPoints} from './charstate';
export {NAT, keyPoints};
export type Cues = Record<string, {t0: number; t1: number}>;

export const FRONT = 0.4;              // 切り口の z
export const PORE: V3 = [0, 0, FRONT]; // 毛穴の口
export const S = 0.7;                  // なべちゃんこの大きさ（2026-12-19：表情が読めるよう 0.55→0.7）
export const NP: V3 = [-0.66, 0, 0.22], NP2: V3 = [-0.38, 0, 0.2], NP3: V3 = [-0.85, 0, 0.3];
const cue = (c: Cues, k: string) => c[k] ?? {t0: 0, t1: 0};
const ampAt = (amp: number[] | undefined, t: number) => (amp ? amp[Math.min(amp.length - 1, Math.max(0, Math.round(t * 30)))] ?? 0 : 0);

/** 見せたい中心 center を、高さ h[m] が内容の帯（約640px）に収まるように、方位 az・仰角 el から見るカメラ */
export const frame = (center: V3, h: number, az: number, el: number, fov = 40): Pose => {
  const d = (h / (2 * Math.tan((fov * Math.PI) / 360))) * (1920 / 640);
  const tgt: V3 = [center[0], center[1] - 0.28 * h, center[2]];
  return {pos: [tgt[0] + Math.sin(az) * Math.cos(el) * d, tgt[1] + Math.sin(el) * d, tgt[2] + Math.cos(az) * Math.cos(el) * d], target: tgt, fov};
};

export type State = {shot: string; cam: Pose; focus: V3; bokeh: number; chars: Char[]; clog: number; bact: number; red: number; crack: number; leak: number; rewind: number;
  fingers: number; stop: number; label90: number; chip: number; dive: number};

export const state = (t: number, c: Cues, amp?: number[]): State => {
  const h = cue(c, 'hook'), cl = cue(c, 'clog'), jp = cue(c, 'jp90'), inf = cue(c, 'inflame'), pr = cue(c, 'press'), wl = cue(c, 'wall'),
    cs = cue(c, 'close'), dm = cue(c, 'derm'), nx = cue(c, 'next');
  const a = ampAt(amp, t);
  const nabe = mk('nabe', NP, 0.3, 'normal', S);
  let shot = '', cam: Pose = frame([-0.15, -0.25, 0.35], 1.5, 0.25, 0.12), focus: V3 = add(NP, [0, 0.4, 0]), bokeh = 2.5;
  let clog = 0, bact = 0, red = 0, crack = 0, leak = 0, rewind = 0, fingers = 0, stop = 0, label90 = 0, chip = 0, dive = 0;
  const FULL = () => { clog = 1; bact = 1; red = 1; crack = 1; leak = 1; };
  const H1 = frame([-0.15, -0.25, 0.35], 1.5, 0.25, 0.12);

  if (t < cl.t0) {
    // 冒頭：炎症の到達点を先に見せる → 巻き戻して、ふつうの毛穴へ
    const rw0 = Math.min(3.1, h.t1 - 2.2);
    FULL();
    nabe.armR = armBlend(1, null, aim(NP, 0.3, [0, 0.12, FRONT], S, 1), ease(ramp(t, 0.1, 0.6))); nabe.face = 'surprise'; nabe.headYaw = 0.35;
    const c1 = Math.min(2.2, rw0 - 0.6);
    if (t < c1) { shot = 'hook'; cam = mix(frame([0.45, -0.18, FRONT], 0.95, 0.05, 0.22), frame([0.45, -0.18, FRONT], 0.9, 0.0, 0.2), easeIO(ramp(t, 0, c1))); }
    else if (t < rw0) { shot = 'react'; cam = mix(frame(add(NP, [0.3, 0.3, 0.05]), 0.85, 0.5, 0.2), frame(add(NP, [0.3, 0.3, 0.05]), 0.8, 0.45, 0.2), ramp(t, c1, rw0)); }
    else {
      shot = 'rewind'; const k = easeIO(ramp(t, rw0 + 0.15, h.t1 - 0.25)); rewind = t < h.t1 - 0.2 ? 1 : 0;
      clog = bact = red = crack = leak = 1 - k;
      nabe.armR = armBlend(1, aim(NP, 0.3, [0, 0.12, FRONT], S, 1), null, ease(ramp(t, rw0, rw0 + 0.5))); nabe.face = 'think'; nabe.headYaw = 0.35 * (1 - ease(ramp(t, rw0, rw0 + 0.6)));
      cam = mix(frame([0.4, -0.28, FRONT], 0.92, 0.0, 0.06), frame([0.4, -0.3, FRONT], 0.96, -0.06, 0.06), easeIO(ramp(t, rw0, h.t1)));
    }
    focus = [0, -0.1, FRONT];
  } else if (t < jp.t0) {
    // 詰まる：毛穴の中へ入り、皮脂と古い細胞が出口に集まって詰まる
    clog = ease(ramp(t, cl.t0 + 0.6, cl.t1 - 0.3));
    const c1 = cl.t0 + 1.4, c2 = cl.t0 + 2.9;
    if (t < c1) { shot = 'dive'; dive = 1; const k = easeIO(ramp(t, cl.t0, c1));
      cam = mix(frame([0.4, -0.3, FRONT], 0.96, -0.06, 0.06), {pos: [0.04, -0.22, FRONT + 0.75], target: [0, -0.38, FRONT - 0.1], fov: 46}, k); focus = [0, -0.3, FRONT]; bokeh = 1.5; }
    else if (t < c2) { shot = 'inside'; cam = mix({pos: [0.04, -0.22, FRONT + 0.75], target: [0, -0.38, FRONT - 0.1], fov: 46}, {pos: [0.12, -0.2, FRONT + 0.9], target: [0, -0.32, FRONT - 0.1], fov: 46}, ramp(t, c1, c2)); focus = [0, -0.3, FRONT]; bokeh = 1.5; }
    else { shot = 'poreedge'; const k = ramp(t, c2, jp.t0);
      cam = mix(frame(add(NP, [0.3, 0.26, 0.05]), 0.85, 0.55, 0.22), frame(add(NP, [0.3, 0.26, 0.05]), 0.8, 0.45, 0.22), k); focus = add(NP, [0.2, 0.25, 0.1]);
      nabe.armR = armBlend(1, null, aim(NP, 0.3, [0, 0.0, FRONT], S, 1), ease(ramp(t, c2, c2 + 0.5))); nabe.face = 'think'; }
  } else if (t < inf.t0) {
    // 日本で90%以上：全体を回り込んで見せる → なべちゃんこが毛穴の近くへ歩く
    clog = 1; const mid = jp.t0 + 3.0;
    if (t < mid) { shot = 'orbit'; label90 = ease(ramp(t, jp.t0 + 0.3, jp.t0 + 0.8)); cam = frame([0, -0.55, 0.1], 2.5, lerp(0.65, 0.25, easeIO(ramp(t, jp.t0, mid))), 0.25); focus = [0, -0.4, FRONT]; bokeh = 0.8;
      nabe.armR = armBlend(1, aim(NP, 0.3, [0, 0.0, FRONT], S, 1), null, ease(ramp(t, jp.t0, jp.t0 + 0.5))); }
    else { shot = 'walk'; const k = ease(ramp(t, mid + 0.2, inf.t0 - 0.4));
      nabe.pos = [lerp(NP[0], NP2[0], k), 0, lerp(NP[2], NP2[2], k)]; nabe.walk = Math.sin(Math.PI * k) > 0.05 ? 1 : 0; nabe.walk = Math.min(1, Math.sin(Math.PI * k) * 3); nabe.walkPhase = t * 10; nabe.rotY = lerp(0.3, 0.9, Math.sin(Math.PI * k));
      nabe.face = 'normal';
      cam = frame(add(nabe.pos, [0.2, 0.3, 0.05]), 0.9, lerp(0.3, 0.45, ramp(t, mid, inf.t0)), 0.18); focus = add(nabe.pos, [0, 0.4, 0]); }
  } else if (t < pr.t0) {
    // 炎症：中で菌が増え、まわりが赤く腫れる
    clog = 1; bact = ease(ramp(t, inf.t0 + 0.3, inf.t0 + 3.5)); red = ease(ramp(t, inf.t0 + 1.5, inf.t1)) * 0.75;
    const mid = inf.t0 + 3.1; nabe.pos = NP2; nabe.rotY = 0.3;
    if (t < mid) { shot = 'bact'; cam = mix({pos: [-0.1, -0.28, FRONT + 0.85], target: [0, -0.3, FRONT - 0.1], fov: 44}, {pos: [-0.02, -0.28, FRONT + 0.72], target: [0, -0.3, FRONT - 0.1], fov: 44}, ramp(t, inf.t0, mid)); focus = [0, -0.25, FRONT]; bokeh = 1.5; }
    else { shot = 'swell'; const k = ramp(t, mid, pr.t0); const back = ease(ramp(t, mid + 0.4, mid + 1.6));
      nabe.pos = [lerp(NP2[0], NP3[0], back), 0, lerp(NP2[2], NP3[2], back)]; nabe.walk = Math.min(1, Math.sin(Math.PI * back) * 3); nabe.walkPhase = -t * 10; nabe.face = 'surprise'; nabe.rotY = 0.35;
      cam = frame([-0.2, -0.15, 0.3], 1.35, lerp(0.7, 0.95, easeIO(k)), 0.2); focus = [-0.2, 0.1, 0.3]; }
  } else if (t < wl.t0) {
    // 潰すと：外から押す（模式）→ 赤みが強くなる
    clog = 1; bact = 1; red = 0.75 + 0.25 * ease(ramp(t, pr.t0 + 1.0, pr.t0 + 3.0)); nabe.pos = NP3; nabe.rotY = 0.35; nabe.face = 'trouble';
    fingers = ease(ramp(t, pr.t0 + 0.1, pr.t0 + 1.0));
    const mid = pr.t0 + 2.6;
    if (t < mid) { shot = 'press'; cam = mix(frame([-0.28, 0.2, 0.2], 1.45, 0.05, 0.3), frame([-0.28, 0.2, 0.2], 1.38, 0.1, 0.28), ramp(t, pr.t0, mid)); focus = [0, 0.12, FRONT]; }
    else { shot = 'redpulse'; cam = mix(frame([0.18, -0.4, FRONT], 0.8, 0.1, 0.0), frame([0.18, -0.4, FRONT], 0.75, 0.18, 0.0), ramp(t, mid, wl.t0)); focus = [0, -0.25, FRONT]; bokeh = 1.5; }
  } else if (t < cs.t0) {
    // 壁が壊れると：ひび → 中身が周りへ漏れる
    clog = 1; bact = 1; red = 1; fingers = 1 - ease(ramp(t, wl.t0, wl.t0 + 0.8)); nabe.pos = NP3; nabe.rotY = 0.35; nabe.face = 'trouble';
    crack = ease(ramp(t, wl.t0 + 0.4, wl.t0 + 2.2)); leak = ease(ramp(t, wl.t0 + 1.8, cs.t0 - 0.2));
    const mid = wl.t0 + 2.6;
    if (t < mid) { shot = 'crack'; cam = mix({pos: [0.12, -0.32, FRONT + 0.8], target: [0, -0.36, FRONT - 0.1], fov: 44}, {pos: [0.05, -0.32, FRONT + 0.72], target: [0, -0.36, FRONT - 0.1], fov: 44}, ramp(t, wl.t0, mid)); focus = [0, -0.35, FRONT]; bokeh = 1.5; }
    else { shot = 'leak'; cam = mix(frame([-0.25, -0.35, FRONT], 1.5, 0.1, 0.08), frame([-0.25, -0.35, FRONT], 1.55, -0.02, 0.08), ramp(t, mid, cs.t0)); focus = [0, -0.4, FRONT]; bokeh = 1; }
  } else if (t < dm.t0) {
    // 締め：触らないジェスチャー
    FULL(); shot = 'stop'; nabe.pos = NP3; const k = ease(ramp(t, cs.t0, cs.t0 + 0.6)); stop = k;
    nabe.rotY = lerp(0.35, 0.2, k); nabe.face = 'normal'; nabe.talk = 0;
    nabe.armL = armBlend(-1, null, new THREE.Vector3(-0.15, 0.25, 1), k); nabe.armR = armBlend(1, null, new THREE.Vector3(0.15, 0.25, 1), k);
    cam = mix(frame(add(NP3, [0.12, 0.34, 0]), 0.75, 0.35, 0.12), frame(add(NP3, [0.12, 0.34, 0]), 0.7, 0.2, 0.12), easeIO(ramp(t, cs.t0, dm.t0))); focus = add(NP3, [0, 0.4, 0]); bokeh = 3;
  } else if (t < nx.t0) {
    // 皮膚科に相談する選択肢も（言い切らない）
    FULL(); nabe.pos = NP3; chip = ease(ramp(t, dm.t0 + 0.8, dm.t0 + 1.3));
    const unstop = ease(ramp(t, dm.t0, dm.t0 + 0.5));
    nabe.armL = armBlend(-1, new THREE.Vector3(-0.15, 0.25, 1), null, unstop); nabe.armR = armBlend(1, new THREE.Vector3(0.15, 0.25, 1), null, unstop);
    nabe.rotY = 0.2; nabe.face = 'normal'; const mid = dm.t0 + 2.9;
    if (t < mid) { shot = 'derm1'; cam = frame([-0.25, -0.2, 0.3], 1.4, lerp(0.35, 0.05, easeIO(ramp(t, dm.t0, mid))), 0.18); focus = add(NP3, [0, 0.4, 0]); }
    else { shot = 'derm2'; nabe.headPitch = 0.15 * Math.max(0, Math.sin((t - mid) * 6)); nabe.face = 'joy';
      cam = mix(frame(add(NP3, [0.12, 0.34, 0]), 0.85, -0.2, 0.12), frame(add(NP3, [0.12, 0.34, 0]), 0.8, -0.1, 0.12), ramp(t, mid, nx.t0)); focus = add(NP3, [0, 0.4, 0]); bokeh = 2.5; }
  } else {
    // 長尺へ：手を振って、冒頭の絵に戻る（ループ）
    FULL(); nabe.pos = NP3; nabe.rotY = lerp(0.2, 0.3, ease(ramp(t, nx.t0, nx.t1))); nabe.face = 'joy'; nabe.talk = a;
    const w = ease(ramp(t, nx.t0, nx.t0 + 0.4)) * (1 - ease(ramp(t, nx.t1 - 1.8, nx.t1 - 1.2)));
    nabe.armL = armBlend(-1, null, new THREE.Vector3(-(0.35 + 0.25 * Math.sin(t * 9)), 1, 0.35), w);
    const mid = nx.t0 + 3.0;
    if (t < mid) { shot = 'wave'; cam = frame(add(NP3, [0.12, 0.34, 0]), 0.85, 0.15, 0.12); focus = add(NP3, [0, 0.4, 0]); bokeh = 2.5; }
    else if (t < mid + 2.0) { shot = 'back'; cam = mix(frame(add(NP3, [0.2, 0.2, 0.1]), 1.0, 0.45, 0.15), frame(add(NP3, [0.25, 0.15, 0.1]), 1.1, 0.35, 0.14), ramp(t, mid, mid + 2.0)); focus = add(NP3, [0, 0.4, 0]); }
    else { shot = 'loop'; cam = mix(frame([-0.12, -0.2, 0.3], 1.4, 0.1, 0.12), H1, easeIO(ramp(t, mid + 2.0, nx.t1))); focus = [0, -0.1, FRONT]; }
  }
  return {shot, cam, focus, bokeh, chars: [nabe], clog, bact, red, crack, leak, rewind, fingers, stop, label90, chip, dive};
};
