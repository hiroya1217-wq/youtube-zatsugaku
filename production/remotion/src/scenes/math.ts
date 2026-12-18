/** 3D場面の計算だけの部品（React を使わない）。node のチェック（tools/framecheck）からも使う */
import * as THREE from 'three';

export type Pose = {pos: [number, number, number]; target: [number, number, number]; fov: number};
export const W = 1080, H = 1920;
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const easeIO = (x: number) => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const ramp = (t: number, t0: number, t1: number) => clamp01((t - t0) / Math.max(1e-6, t1 - t0));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: number[], b: number[], k: number) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)] as [number, number, number];
export const mix = (a: Pose, b: Pose, k: number): Pose => ({pos: lerp3(a.pos, b.pos, k), target: lerp3(a.target, b.target, k), fov: lerp(a.fov, b.fov, k)});

/** 3D場面と2Dの重ねで同じカメラを使うためのもの */
export const makeCamera = (p: Pose) => {
  const c = new THREE.PerspectiveCamera(p.fov, W / H, 0.05, 40000);
  c.position.set(...p.pos); c.lookAt(new THREE.Vector3(...p.target)); c.updateProjectionMatrix(); c.updateMatrixWorld();
  return c;
};
/** 3D座標 → 画面のピクセル座標（x, y）。カメラの後ろなら null */
export const project = (p: Pose, v: [number, number, number]) => {
  const c = makeCamera(p); const q = new THREE.Vector3(...v).project(c);
  if (q.z > 1) return null;
  return {x: (q.x + 1) / 2 * W, y: (1 - q.y) / 2 * H};
};

