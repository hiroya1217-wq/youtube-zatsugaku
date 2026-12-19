/**
 * 3D強化版の共通部品（2026-12-18〜）
 *  - Lightformers: 大きな光る板（窓・ソフトボックス）を並べた環境光。つやのある物に窓の映り込みが出る
 *  - PostFX: 画面全体の仕上げ（物の接するところの陰 N8AO → ピンぼけ → 光のにじみ → AgX の色 → 周辺減光 → SMAA）
 *  - texCanvas / textSprite / woodTex / plasterTex: 手続きで描くテクスチャ（写真や他人の素材は使わない）
 * どの部品も時間の関数で決まるので、どのフレームも同じ絵になる。
 */
import React, {useMemo, useLayoutEffect, useRef} from 'react';
import * as THREE from 'three';
import {useThree, useFrame} from '@react-three/fiber';
import {EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect, SMAAEffect, ToneMappingEffect, ToneMappingMode, DepthOfFieldEffect} from 'postprocessing';
// @ts-ignore 型定義なし
import {N8AOPostPass} from 'n8ao';
import {W, H} from './common';

/** 環境光：光る板の配置。color は HDR（1より大きい明るさ）で渡す */
export type Former = {pos: [number, number, number]; size: [number, number]; color: string; k: number; lookAt?: [number, number, number]; round?: boolean};
export const DEFAULT_FORMERS: Former[] = [
  {pos: [0, 6, 0], size: [8, 8], color: '#fff6ec', k: 1.6, lookAt: [0, 0, 0]},          // 天井のソフトボックス
  {pos: [-6, 2.5, 1], size: [3, 4], color: '#ffe2bd', k: 4.0, lookAt: [0, 1, 0]},       // 窓（暖色）
  {pos: [6, 2, -2], size: [2, 5], color: '#d6e6ff', k: 2.0, lookAt: [0, 1, 0]},         // 縁取り（寒色）
  {pos: [0, 1.5, 7], size: [6, 2], color: '#ffffff', k: 0.8, lookAt: [0, 1, 0]},        // 正面のうすい板
];
export const Lightformers: React.FC<{formers?: Former[]; base?: string; intensity?: number}> = ({formers = DEFAULT_FORMERS, base = '#3a302c', intensity = 0.8}) => {
  const {gl, scene} = useThree();
  const env = useMemo(() => {
    const s = new THREE.Scene(); s.background = new THREE.Color(base);
    for (const f of formers) {
      const g = f.round ? new THREE.CircleGeometry(f.size[0] / 2, 32) : new THREE.PlaneGeometry(f.size[0], f.size[1]);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color: new THREE.Color(f.color).multiplyScalar(f.k), side: THREE.DoubleSide, toneMapped: false}));
      m.position.set(...f.pos); m.lookAt(new THREE.Vector3(...(f.lookAt ?? [0, 0, 0]))); s.add(m);
    }
    const pm = new THREE.PMREMGenerator(gl); const rt = pm.fromScene(s, 0.02); pm.dispose(); return rt.texture;
  }, [gl, formers, base]);
  useLayoutEffect(() => {
    scene.environment = env; (scene as any).environmentIntensity = intensity;
    gl.toneMapping = THREE.NoToneMapping; // 色の仕上げは PostFX の AgX で行う
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  }, [env, scene, gl, intensity]);
  return null;
};

/** 画面の仕上げ。focus は ピントを合わせる3D座標（キャラの顔など）、bokeh はぼけの強さ */
export const PostFX: React.FC<{focus: [number, number, number]; bokeh?: number; focusRange?: number; bloom?: number; ao?: number; exposure?: number; debug?: Record<string, boolean>}> = ({focus, bokeh = 3, focusRange = 0.6, bloom = 0.35, ao = 2.2, exposure = 1, debug = {}}) => {
  const {gl, scene, camera, size} = useThree();  // 縦（Shorts）でも横（長尺の3Dカット）でも、キャンバスの大きさに合わせる
  const fx = useMemo(() => {
    const composer = new EffectComposer(gl, {frameBufferType: THREE.HalfFloatType});
    composer.setSize(size.width, size.height, false);
    composer.addPass(new RenderPass(scene, camera));
    const n8 = new N8AOPostPass(scene, camera, size.width, size.height);
    n8.configuration.aoRadius = 0.18; n8.configuration.distanceFalloff = 0.6; n8.configuration.intensity = ao;
    n8.configuration.halfRes = true; n8.configuration.depthAwareUpsampling = true; n8.setQualityMode('Medium');
    if (!debug.noAO) composer.addPass(n8);
    const dof = new DepthOfFieldEffect(camera, {worldFocusDistance: 2, worldFocusRange: focusRange, bokehScale: bokeh, resolutionScale: 0.5});
    dof.target = new THREE.Vector3(...focus);
    const bl = new BloomEffect({intensity: bloom, luminanceThreshold: 0.82, luminanceSmoothing: 0.2, mipmapBlur: true, radius: 0.7});
    const tm = new ToneMappingEffect({mode: ToneMappingMode.NEUTRAL});
    const vg = new VignetteEffect({offset: 0.32, darkness: 0.42});
    composer.addPass(new EffectPass(camera, ...(debug.noDOF ? [] : [dof]), ...(debug.noBloom ? [] : [bl]), tm, vg));
    composer.addPass(new EffectPass(camera, new SMAAEffect()));
    return {composer, dof, n8, bl};
  }, [gl, scene, camera]);
  fx.dof.target!.set(...focus); fx.dof.bokehScale = bokeh; (fx.dof.cocMaterial as any).worldFocusRange = focusRange;
  fx.bl.intensity = bloom; fx.n8.configuration.intensity = ao;
  gl.toneMappingExposure = exposure;
  // 描き終わるまで待つ（gl.finish）。待たないと、重い場面で描きかけの画面（上だけ描けて下が黒い）が書き出されることがある
  useFrame(() => { fx.composer.render(); gl.getContext().finish(); }, 1);
  return null;
};

/** canvas に描いてテクスチャにする（同じ key は使い回す） */
const texCache = new Map<string, THREE.CanvasTexture>();
export const texCanvas = (key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, opts: {repeat?: [number, number]; srgb?: boolean} = {}) => {
  let t = texCache.get(key);
  if (!t) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d')!; draw(c);
    t = new THREE.CanvasTexture(cv); t.anisotropy = 8;
    if (opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
    if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...opts.repeat); }
    texCache.set(key, t);
  }
  return t;
};
export const rnd = (seed: number) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const FONT = '"Noto Sans CJK JP", "Noto Sans JP", sans-serif';

/** 木の床・天板（板の色むら＋木目） */
export const woodTex = (key = 'wood', base = [176, 120, 78], planks = 6, rep: [number, number] = [1, 1]) => texCanvas(key, 1024, 1024, (c) => {
  const r = rnd(7); const ph = 1024 / planks;
  for (let i = 0; i < planks; i++) {
    const k = 0.85 + r() * 0.25; c.fillStyle = `rgb(${base[0] * k},${base[1] * k},${base[2] * k})`; c.fillRect(0, i * ph, 1024, ph);
    for (let g = 0; g < 26; g++) {
      const y0 = i * ph + r() * ph; const a = 0.05 + r() * 0.08; c.strokeStyle = `rgba(70,40,20,${a})`; c.lineWidth = 1 + r() * 2.5; c.beginPath();
      for (let x = 0; x <= 1024; x += 16) c.lineTo(x, y0 + Math.sin(x * 0.006 + g) * 5 + Math.sin(x * 0.021 + i) * 2); c.stroke();
    }
    c.fillStyle = 'rgba(40,20,10,0.45)'; c.fillRect(0, i * ph, 1024, 3);
    const off = r() * 1024; c.fillRect(off, i * ph, 3, ph);
  }
}, {repeat: rep});
/** 漆喰の壁（ごく弱いむら） */
export const plasterTex = (key: string, base: [number, number, number], rep: [number, number] = [2, 2]) => texCanvas(key, 512, 512, (c) => {
  c.fillStyle = `rgb(${base.join(',')})`; c.fillRect(0, 0, 512, 512); const r = rnd(11);
  for (let i = 0; i < 2500; i++) { const a = r() * 0.05; c.fillStyle = r() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`; const s = 2 + r() * 10; c.fillRect(r() * 512, r() * 512, s, s); }
}, {repeat: rep});

/** 吹き出し・札：角丸の板に文字。surface はそのまま3Dの板（planeGeometry）に貼る */
export const textTex = (key: string, lines: string[], o: {w?: number; h?: number; bg?: string; fg?: string; size?: number; radius?: number; border?: string; tail?: boolean} = {}) => {
  const w = o.w ?? 1024, h = o.h ?? 512;
  return texCanvas('txt:' + key, w, h, (c) => {
    const R = o.radius ?? 90, pad = 18, th = o.tail ? 70 : 0;
    c.fillStyle = o.bg ?? '#ffffff';
    c.beginPath(); c.roundRect(pad, pad, w - pad * 2, h - pad * 2 - th, R); c.fill();
    if (o.tail) { c.beginPath(); c.moveTo(w * 0.42, h - pad - th - 2); c.lineTo(w * 0.36, h - pad); c.lineTo(w * 0.56, h - pad - th - 2); c.fill(); }
    if (o.border) { c.lineWidth = 12; c.strokeStyle = o.border; c.beginPath(); c.roundRect(pad, pad, w - pad * 2, h - pad * 2 - th, R); c.stroke(); }
    c.fillStyle = o.fg ?? '#2a2a2a'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const size = o.size ?? 120; c.font = `900 ${size}px ${FONT}`;
    lines.forEach((ln, i) => c.fillText(ln, w / 2, (h - th) / 2 + (i - (lines.length - 1) / 2) * size * 1.2));
  });
};
/** ハートの形（光るサイン用） */
export const heartShape = () => {
  const s = new THREE.Shape(); s.moveTo(0, -0.5);
  s.bezierCurveTo(-0.15, -0.35, -0.6, -0.1, -0.55, 0.22); s.bezierCurveTo(-0.5, 0.55, -0.1, 0.6, 0, 0.3);
  s.bezierCurveTo(0.1, 0.6, 0.5, 0.55, 0.55, 0.22); s.bezierCurveTo(0.6, -0.1, 0.15, -0.35, 0, -0.5); return s;
};
export const useHeartGeo = () => useMemo(() => { const g = new THREE.ExtrudeGeometry(heartShape(), {depth: 0.16, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 18}); g.center(); return g; }, []);
/** ろくろの形（カップ・植木鉢・テーブルの脚など）：[半径, 高さ] の点列をなめらかにつないで回す */
export const lathe = (pts: [number, number][], seg = 48, smooth = 64) => {
  const c = new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y)));
  return new THREE.LatheGeometry(c.getPoints(smooth).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), seg);
};

/** 法線が0や NaN の頂点（形の点が重なったところ）を直す。そのままだと光の計算で NaN が出て、光のにじみ（Bloom）のぼかしで広がり、
 *  画面の一部が真っ黒になる（2026-12-19 ニキビ回の黒フレームの原因）。ExtrudeGeometry・LatheGeometry を自作するときは必ず通す */
export const fixNormals = (g: THREE.BufferGeometry, fallback = new THREE.Vector3(0, 0, 1)) => {
  const n = g.attributes.normal as THREE.BufferAttribute; const v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i); const l = v.length(); if (!(l > 1e-6) || !isFinite(l)) n.setXYZ(i, fallback.x, fallback.y, fallback.z); else if (Math.abs(l - 1) > 1e-3) { v.divideScalar(l); n.setXYZ(i, v.x, v.y, v.z); } }
  n.needsUpdate = true; return g;
};
