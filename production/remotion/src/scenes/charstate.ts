/**
 * 3Dキャラの状態（React を使わない共通部品）。各場面の <scene>_state.ts から使い、tools/framecheck.mjs でも読む。
 *  - Char: 1人ぶんのポーズ（位置・向き・表情・腕・首・歩き）
 *  - armBlend: 腕の向きを補間（null＝自然に下ろした腕）。腕が跳ばないように必ずこれで切りかえる
 *  - keyPoints: 枠のチェックに使う点（顔・頭の上・両手・足・ひざ）
 */
import * as THREE from 'three';
import type {Expr} from './nabeHQ';

export type V3 = [number, number, number];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export type Char = {id: 'nabe' | 'friend' | 'observer'; pos: V3; rotY: number; face: Expr; talk: number; armL: THREE.Vector3 | null; armR: THREE.Vector3 | null;
  headYaw: number; headPitch: number; walk: number; walkPhase: number; jump: number; scale: number; lean: number};
export const mk = (id: Char['id'], pos: V3, rotY: number, face: Expr = 'normal', scale = 1): Char =>
  ({id, pos, rotY, face, talk: 0, armL: null, armR: null, headYaw: 0, headPitch: 0, walk: 0, walkPhase: 0, jump: 0, scale, lean: 0});
export const NAT = (side: number) => new THREE.Vector3(side * 0.26, -1, 0.06);
export const armBlend = (side: number, a: THREE.Vector3 | null, b: THREE.Vector3 | null, k: number) => {
  // 球面で補間する（下ろした腕→上げた腕のように逆向きに近いときも、途中でひっくり返らない）
  const A = (a ?? NAT(side)).clone().normalize(), B = (b ?? NAT(side)).clone().normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(A, B);
  return A.applyQuaternion(new THREE.Quaternion().slerp(q, Math.max(0, Math.min(1, k)))).normalize();
};
/** 世界座標の target を指す腕の向き（キャラの向き rotY と大きさ scale を考える） */
export const aim = (from: V3, rotY: number, target: V3, scale = 1, side: 1 | -1 = 1) => {
  const d = new THREE.Vector3(target[0] - from[0], target[1] - (from[1] + 0.52 * scale), target[2] - from[2]);
  d.applyAxisAngle(new THREE.Vector3(0, 1, 0), -rotY); d.x -= side * 0.13 * scale; return d.normalize();
};
export const chat = (t: number, ph: number) => Math.max(0, Math.sin(t * 11 + ph) * 0.5 + Math.sin(t * 7.3 + ph * 2) * 0.4);
export const keyPoints = (ch: Char) => {
  const R = (v: V3): V3 => { const q = new THREE.Vector3(...v).applyAxisAngle(new THREE.Vector3(0, 1, 0), ch.rotY).multiplyScalar(ch.scale); return [ch.pos[0] + q.x, ch.pos[1] + q.y + ch.jump, ch.pos[2] + q.z]; };
  const hand = (side: 1 | -1, d: THREE.Vector3 | null) => { const v = (d ?? NAT(side)).clone().normalize().multiplyScalar(0.2); return R([side * 0.132 + v.x, 0.52 + v.y, v.z]); };
  return {face: R([0, 0.74, 0.12]), top: R([0, ch.id === 'nabe' ? 1.02 : 0.93, 0]), handL: hand(-1, ch.armL), handR: hand(1, ch.armR), feet: R([0, 0.0, 0.03]), knee: R([0, 0.14, 0.03])};
};
