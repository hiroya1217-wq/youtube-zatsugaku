/**
 * なべちゃんこ（3D強化版）。nabe3d.tsx の形をもとに、次を作り直した。
 *  - 顔：目・まゆ・ほお・口を canvas で描いたテクスチャを頭の前面に貼る（2Dのなべちゃんこに近いアニメ調の目。瞬きあり）
 *  - 口パク：声の大きさ（amp）で口の形を3段階に切りかえる
 *  - 服：ろくろの形（LatheGeometry）で、すそが波打って広がるワンピース。布のつや（sheen）
 *  - 手：ミトン形＋親指
 *  - look: 'nabe'（なべちゃんこ）/ 'friend'（話し相手）/ 'observer'（見ている第三者）
 * 高さは約1（足元 y=0）、正面は +z。画像ファイルは使わない（assets/mascot の PNG も使わない）。
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {texCanvas, lathe} from './hq';

export type Expr = 'normal' | 'surprise' | 'joy' | 'think' | 'trouble' | 'down';
export type Look = 'nabe' | 'friend' | 'observer';
export type NabeHQProps = {
  look?: Look; position?: [number, number, number]; rotY?: number; scale?: number;
  walkPhase?: number; walk?: number; armL?: THREE.Vector3 | null; armR?: THREE.Vector3 | null;
  face?: Expr; talk?: number; lean?: number; headYaw?: number; headPitch?: number; headRoll?: number; jump?: number; steam?: number; t?: number; blinkSeed?: number;
};

const PAL: Record<Look, {skin: string; hair: string; dress: string; trim: string; shoe: string; sock: string; iris: [string, string, string]; hat: boolean; steam: boolean}> = {
  nabe: {skin: '#f9d9c6', hair: '#ffffff', dress: '#a65d2b', trim: '#f4dcb4', shoe: '#7a4622', sock: '#f6ecdc', iris: ['#2a140a', '#6e3b1d', '#d39657'], hat: true, steam: true},
  friend: {skin: '#f3d0b8', hair: '#5a3826', dress: '#3c8f99', trim: '#eaf6f4', shoe: '#3d3d46', sock: '#ffffff', iris: ['#1d1a2a', '#3f3a5c', '#8a86b8'], hat: false, steam: false},
  observer: {skin: '#efcdb5', hair: '#2f2c30', dress: '#6f8f5c', trim: '#f2efe4', shoe: '#4a3a30', sock: '#e9e4d8', iris: ['#1a1410', '#3b2b20', '#7a5a40'], hat: false, steam: false},
};

/** 顔のテクスチャ。頭の中心から ±0.13 の正方形を 512px に描く（x 右・y 上） */
const S = 512 / 0.26; const px = (x: number) => 256 + x * S; const py = (y: number) => 256 - y * S;
type EyeK = 'open' | 'surprise' | 'joy' | 'closed' | 'trouble' | 'think' | 'down';
const faceTex = (look: Look, eye: EyeK, mouth: number, expr: Expr) => texCanvas(`face:${look}:${eye}:${mouth}:${expr}`, 512, 512, (c) => {
  const P = PAL[look]; const line = look === 'nabe' ? '#3b1c0e' : '#1f1a1a';
  // ほお
  for (const s of [-1, 1]) {
    const g = c.createRadialGradient(px(s * 0.098), py(-0.048), 2, px(s * 0.098), py(-0.048), 34);
    g.addColorStop(0, 'rgba(255,140,140,0.55)'); g.addColorStop(1, 'rgba(255,140,140,0)'); c.fillStyle = g;
    c.beginPath(); c.ellipse(px(s * 0.098), py(-0.048), 36, 22, 0, 0, Math.PI * 2); c.fill();
  }
  const ex = 0.06, ey = -0.004;
  for (const s of [-1, 1]) {
    const cx = px(s * ex), cy = py(ey);
    c.lineCap = 'round'; c.strokeStyle = line;
    // まゆ
    const bt = eye === 'trouble' ? 0.35 : eye === 'surprise' ? -0.1 : eye === 'think' ? (s > 0 ? 0.25 : -0.15) : 0;
    const by = cy - (eye === 'surprise' ? 92 : 80);
    c.lineWidth = 7; c.beginPath(); c.moveTo(cx - 24, by + s * bt * 22 * (s > 0 ? -1 : 1)); c.quadraticCurveTo(cx, by - 8, cx + 24, by - s * bt * 22 * (s > 0 ? -1 : 1)); c.stroke();
    if (eye === 'joy') { c.lineWidth = 11; c.beginPath(); c.arc(cx, cy + 14, 30, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); continue; }
    if (eye === 'closed' || eye === 'down') { c.lineWidth = 9; c.beginPath(); c.arc(cx, cy - 6, 30, Math.PI * 0.15, Math.PI * 0.85); c.stroke(); continue; }
    const k = eye === 'surprise' ? 1.12 : eye === 'trouble' ? 0.94 : 1; const rw = 44 * k, rh = 58 * k;
    // 白目（細く）
    c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(cx, cy + 2, rw + 4, rh + 2, 0, 0, Math.PI * 2); c.fill();
    // 虹彩：上が濃く下が明るいグラデーション
    const iw = eye === 'surprise' ? rw * 0.78 : rw * 0.92, ih = eye === 'surprise' ? rh * 0.8 : rh * 0.96;
    const g = c.createLinearGradient(0, cy - ih, 0, cy + ih); g.addColorStop(0, P.iris[0]); g.addColorStop(0.55, P.iris[1]); g.addColorStop(1, P.iris[2]);
    c.fillStyle = g; c.beginPath(); c.ellipse(cx, cy + 4, iw, ih, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.beginPath(); c.ellipse(cx, cy - 2, iw * 0.42, ih * 0.5, 0, 0, Math.PI * 2); c.fill();
    // ハイライト
    c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(cx - iw * 0.32, cy - ih * 0.38, iw * 0.3, ih * 0.26, -0.4, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(cx + iw * 0.36, cy + ih * 0.42, iw * 0.13, 0, Math.PI * 2); c.fill();
    // 上まつげ（太い線＋目じりのはね）
    c.lineWidth = 12; c.beginPath(); c.ellipse(cx, cy + 6, rw + 6, rh + 6, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
    c.lineWidth = 8; c.beginPath(); c.moveTo(cx + s * (rw + 2), cy - rh * 0.55); c.lineTo(cx + s * (rw + 16), cy - rh * 0.8); c.stroke();
  }
  // 口
  const mx = px(0), my = py(-0.068);
  c.lineCap = 'round'; c.strokeStyle = '#6b2a22'; c.lineWidth = 6;
  if (expr === 'surprise') { c.fillStyle = '#8c2f35'; c.beginPath(); c.ellipse(mx, my + 4, 13, 17, 0, 0, Math.PI * 2); c.fill(); return; }
  if (mouth === 0) {
    if (expr === 'trouble' || expr === 'down') { c.beginPath(); c.arc(mx, my + 16, 16, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); }
    else { c.beginPath(); c.arc(mx, my - 8, 16, Math.PI * 0.2, Math.PI * 0.8); c.stroke(); }
    return;
  }
  const w = mouth === 1 ? 17 : 23, h = mouth === 1 ? 12 : 22;
  c.fillStyle = '#8c2f35'; c.beginPath(); c.moveTo(mx - w, my - 4); c.quadraticCurveTo(mx, my - 8, mx + w, my - 4); c.quadraticCurveTo(mx + w * 0.9, my + h, mx, my + h + 2); c.quadraticCurveTo(mx - w * 0.9, my + h, mx - w, my - 4); c.fill();
  c.fillStyle = '#f08a8a'; c.beginPath(); c.ellipse(mx, my + h * 0.72, w * 0.55, h * 0.32, 0, 0, Math.PI * 2); c.fill();
});

/** 頭の前面に貼る殻（球の一部。UV は正面からの投影） */
const useFaceGeo = (r: number) => useMemo(() => {
  const g = new THREE.SphereGeometry(r, 64, 48, Math.PI / 2 - 0.95, 1.9, Math.PI / 2 - 0.95, 1.9);
  const p = g.attributes.position as THREE.BufferAttribute; const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.26 + 0.5, p.getY(i) / 0.26 + 0.5);
  uv.needsUpdate = true; return g;
}, [r]);

const pm = (color: string, o: Partial<THREE.MeshPhysicalMaterialParameters> = {}) => new THREE.MeshPhysicalMaterial({color, roughness: 0.55, ...o});

const Arm: React.FC<{side: 1 | -1; dir: THREE.Vector3; m: Record<string, THREE.Material>}> = ({side, dir, m}) => {
  const q = useMemo(() => new THREE.Quaternion(), []);
  q.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
  return (
    <group position={[side * 0.132, 0.52, 0]} quaternion={q}>
      <mesh position={[0, -0.028, 0]} material={m.dress} castShadow><sphereGeometry args={[0.052, 24, 16]} /></mesh>
      <mesh position={[0, -0.072, 0]} material={m.trim} castShadow><torusGeometry args={[0.04, 0.012, 10, 24]} /></mesh>
      <mesh position={[0, -0.125, 0]} material={m.skin} castShadow><capsuleGeometry args={[0.027, 0.075, 8, 16]} /></mesh>
      <group position={[0, -0.198, 0]}>
        <mesh scale={[1, 1.12, 0.8]} material={m.skin} castShadow><sphereGeometry args={[0.035, 20, 14]} /></mesh>
        <mesh position={[side * -0.026, 0.012, 0.012]} scale={[0.7, 1, 0.7]} material={m.skin}><sphereGeometry args={[0.016, 12, 10]} /></mesh>
      </group>
    </group>
  );
};

const Wisp: React.FC<{pts: [number, number, number][]; r0: number; m: THREE.Material; sway: number}> = ({pts, r0, m, sway}) => {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const TS = 48, RS = 16; const g = new THREE.TubeGeometry(curve, TS, r0, RS, false); const pos = g.attributes.position as THREE.BufferAttribute; const v = new THREE.Vector3();
    for (let i = 0; i <= TS; i++) {
      const u = i / TS; const cc = curve.getPoint(u); const f = Math.max(0.03, Math.sin(Math.min(1, u * 4 + 0.15) * Math.PI / 2) * (1 - u) ** 0.8);
      for (let j = 0; j <= RS; j++) { const k = i * (RS + 1) + j; v.fromBufferAttribute(pos, k).sub(cc).multiplyScalar(f).add(cc); pos.setXYZ(k, v.x, v.y, v.z); }
    }
    g.computeVertexNormals(); return g;
  }, [pts, r0]);
  return <mesh geometry={geo} material={m} rotation={[0, 0, sway]} castShadow />;
};

/** 瞬き：決まった周期で 0.12 秒だけ目を閉じる */
const blinking = (t: number, seed: number) => { const P = 3.3 + (seed % 3) * 0.4; const x = (t + seed * 1.7) % P; return x < 0.12; };

export const NabeHQ: React.FC<NabeHQProps> = ({look = 'nabe', position = [0, 0, 0], rotY = 0, scale = 1, walkPhase = 0, walk = 0, armL = null, armR = null,
  face = 'normal', talk = 0, lean = 0, headYaw = 0, headPitch = 0, headRoll = 0, jump = 0, steam = 1, t = 0, blinkSeed = 0}) => {
  const P = PAL[look];
  const m = useMemo(() => ({
    skin: pm(P.skin, {roughness: 0.62, sheen: 0.35, sheenColor: new THREE.Color('#ffd2c0'), sheenRoughness: 0.6}),
    hair: pm(P.hair, look === 'nabe' ? {roughness: 0.42, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color('#ffffff'), emissive: new THREE.Color('#eef4ff'), emissiveIntensity: 0.08}
      : {roughness: 0.4, sheen: 0.8, sheenRoughness: 0.3, sheenColor: new THREE.Color('#c08060'), clearcoat: 0.25}),
    dress: pm(P.dress, {roughness: 0.78, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffe0bc')}),
    trim: pm(P.trim, {roughness: 0.7, sheen: 0.6, sheenColor: new THREE.Color('#ffffff')}),
    shoe: pm(P.shoe, {roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25}), sock: pm(P.sock, {roughness: 0.8, sheen: 0.5}),
    hat: pm('#efd29f', {roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3}), hatDark: pm('#d4a96f', {roughness: 0.42, clearcoat: 0.4}),
    pouch: pm('#9e5f34', {roughness: 0.35, clearcoat: 0.6}), glass: pm('#2a2a2a', {roughness: 0.3, metalness: 0.6}),
  }), [look]);
  const dressGeo = useMemo(() => {
    const g = lathe([[0.2, 0.205], [0.185, 0.26], [0.15, 0.33], [0.112, 0.4], [0.104, 0.44], [0.108, 0.49], [0.092, 0.53], [0.05, 0.56], [0.0, 0.565]], 72, 80);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(z, x); const k = Math.max(0, 1 - (y - 0.205) / 0.12) * 0.012 * Math.sin(a * 9);
      const r = Math.hypot(x, z); if (r > 1e-4) p.setXYZ(i, x * (1 + k / r), y, z * (1 + k / r)); }
    g.computeVertexNormals(); return g;
  }, []);
  const faceGeo = useFaceGeo(0.1662);
  const sw = Math.sin(walkPhase), bob = walk * 0.018 * Math.abs(Math.cos(walkPhase));
  const legA = walk * 0.55 * sw; const breath = 1 + 0.012 * Math.sin(t * 2.4 + blinkSeed);
  const nat = (side: number) => new THREE.Vector3(side * 0.26, -1, 0.06 - side * walk * 0.5 * sw * (side > 0 ? 1 : -1));
  const aL = armL ?? nat(-1), aR = armR ?? nat(1);
  const blink = blinking(t, blinkSeed);
  const eye: EyeK = face === 'joy' ? 'joy' : face === 'down' ? 'down' : blink ? 'closed' : face === 'surprise' ? 'surprise' : face === 'trouble' ? 'trouble' : face === 'think' ? 'think' : 'open';
  const mouth = talk > 0.5 ? 2 : talk > 0.14 ? 1 : (face === 'joy' ? 1 : 0);
  const faceMat = useMemo(() => new THREE.MeshPhysicalMaterial({transparent: true, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2}), []);
  faceMat.map = faceTex(look, eye, mouth, face); faceMat.needsUpdate = true;
  const steamK = steam * (face === 'surprise' ? 1.22 : 1) * (1 + 0.035 * Math.sin(t * 3));
  const wisps = useMemo(() => {
    const out: {pts: [number, number, number][]; r: number}[] = [];
    [[-0.17, -1], [-0.06, -1], [0.06, 1], [0.17, 1]].forEach(([x, s], i) => {
      const h = i === 1 || i === 2 ? 0.07 : 0;
      out.push({pts: [[x, 0.9, -0.1], [x + s * 0.03, 1.0 + h, -0.12], [x - s * 0.04, 1.1 + h, -0.12], [x + s * 0.07, 1.17 + h, -0.1]], r: 0.095});
    });
    for (const s of [-1, 1]) {
      out.push({pts: [[s * 0.18, 0.86, -0.06], [s * 0.3, 0.88, -0.07], [s * 0.34, 0.97, -0.06], [s * 0.4, 1.02, -0.04]], r: 0.085});
      out.push({pts: [[s * 0.2, 0.74, -0.06], [s * 0.32, 0.7, -0.06], [s * 0.36, 0.78, -0.05], [s * 0.44, 0.8, -0.03]], r: 0.075});
      out.push({pts: [[s * 0.16, 0.8, 0.02], [s * 0.21, 0.66, 0.03], [s * 0.19, 0.55, 0.03], [s * 0.25, 0.46, 0.04]], r: 0.07});
    }
    return out;
  }, []);
  const puffs = useMemo(() => {
    const out: [number, number, number, number][] = [];
    for (let i = 0; i < 11; i++) { const a = -1.5 + (i / 10) * 3.0; out.push([Math.sin(a) * 0.2, 0.86 + 0.06 * Math.cos(a * 2), -0.08 - Math.cos(a) * 0.08, 0.1 + 0.02 * (i % 3)]); }
    for (let i = 0; i < 6; i++) { const a = -1.2 + (i / 5) * 2.4; out.push([Math.sin(a) * 0.12, 0.98, -0.12, 0.1]); }
    return out;
  }, []);
  return (
    <group position={[position[0], position[1] + bob + jump, position[2]]} rotation={[0, rotY, 0]} scale={scale}>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.062, 0.22, 0]} rotation={[s * legA, 0, 0]}>
          <mesh position={[0, -0.06, 0]} material={m.skin} castShadow><capsuleGeometry args={[0.032, 0.06, 8, 14]} /></mesh>
          <mesh position={[0, -0.135, 0]} material={m.sock} castShadow><cylinderGeometry args={[0.035, 0.033, 0.07, 20]} /></mesh>
          <mesh position={[0, -0.19, 0.022]} scale={[1, 0.6, 1.45]} material={m.shoe} castShadow><sphereGeometry args={[0.05, 24, 16]} /></mesh>
        </group>
      ))}
      <group rotation={[lean, 0, 0]} position={[0, 0.22, 0]}>
        <group position={[0, -0.22, 0]}>
          <group scale={[1, breath, 1]}>
            <mesh geometry={dressGeo} material={m.dress} castShadow receiveShadow />
            <mesh position={[0, 0.212, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.trim} castShadow><torusGeometry args={[0.2, 0.011, 10, 72]} /></mesh>
            <mesh position={[0, 0.41, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.trim}><torusGeometry args={[0.108, 0.008, 8, 48]} /></mesh>
            {look === 'nabe' ? (
              <group position={[0, 0.468, 0.104]}>
                <mesh scale={[1, 0.6, 0.35]} material={m.trim}><sphereGeometry args={[0.03, 18, 12]} /></mesh>
                <mesh position={[0, 0.019, 0]} scale={[1, 0.5, 0.35]} material={m.trim}><sphereGeometry args={[0.018, 14, 10]} /></mesh>
              </group>
            ) : look === 'friend' ? (
              <mesh position={[0, 0.465, 0.1]} rotation={[0.1, 0, 0]} material={m.trim}><boxGeometry args={[0.07, 0.04, 0.01]} /></mesh>
            ) : (
              [-1, 1].map((s) => <mesh key={s} position={[s * 0.02, 0.45 - 0.0, 0.106]} material={m.trim}><sphereGeometry args={[0.008, 10, 8]} /></mesh>)
            )}
            {[-1, 1].map((s) => <mesh key={s} position={[s * 0.036, 0.535, 0.068]} rotation={[0.9, 0, s * 0.5]} scale={[1, 0.32, 1]} material={m.trim} castShadow><sphereGeometry args={[0.046, 18, 12]} /></mesh>)}
            {look === 'nabe' ? (<>
              <mesh position={[0, 0.43, 0]} rotation={[0, 0, 0.75]} material={m.pouch}><torusGeometry args={[0.122, 0.006, 8, 48]} /></mesh>
              <group position={[0.15, 0.3, 0.06]}>
                <mesh scale={[1, 0.8, 1]} material={m.pouch} castShadow><sphereGeometry args={[0.042, 20, 14]} /></mesh>
                <mesh position={[0, 0.03, 0]} scale={[1, 0.4, 1]} material={m.hat}><sphereGeometry args={[0.038, 18, 12]} /></mesh>
              </group>
            </>) : null}
          </group>
          <Arm side={-1} dir={aL} m={m} />
          <Arm side={1} dir={aR} m={m} />
          {/* 頭 */}
          <group position={[0, 0.74, 0]} rotation={[headPitch, headYaw, headRoll]}>
            <mesh material={m.skin} castShadow><sphereGeometry args={[0.165, 48, 36]} /></mesh>
            <mesh geometry={faceGeo} material={faceMat} />
            {[-1, 1].map((s) => <mesh key={'ear' + s} position={[s * 0.16, -0.02, 0]} scale={[0.45, 0.7, 0.55]} material={m.skin}><sphereGeometry args={[0.04, 14, 10]} /></mesh>)}
            <mesh position={[0, 0.005, -0.055]} scale={[1.12, 1.08, 1]} material={m.hair} castShadow><sphereGeometry args={[0.172, 40, 30]} /></mesh>
            {[-1, 1].map((s) => <mesh key={'sh' + s} position={[s * 0.152, -0.03, 0.055]} scale={look === 'friend' ? [0.6, 1.5, 0.75] : [0.55, 1.25, 0.7]} material={m.hair} castShadow><sphereGeometry args={[0.07, 20, 16]} /></mesh>)}
            {[-0.09, -0.03, 0.03, 0.09].map((x, i) => <mesh key={i} position={[x, 0.103 - Math.abs(x) * 0.15, 0.118]} rotation={[0.5, 0, x * 2]} scale={[1, 0.72, 0.55]} material={m.hair} castShadow><sphereGeometry args={[0.05, 18, 12]} /></mesh>)}
            {look === 'observer' ? [-1, 1].map((s) => (
              <mesh key={'gl' + s} position={[s * 0.06, -0.004, 0.172]} material={m.glass}><torusGeometry args={[0.042, 0.005, 8, 32]} /></mesh>
            )) : null}
            {P.hat ? (
              <group position={[0, 0.085, -0.005]} rotation={[-0.12, 0, face === 'trouble' || face === 'down' ? 0.16 : 0.05]} scale={1.1}>
                <mesh scale={[1, 0.62, 1]} material={m.hat} castShadow><sphereGeometry args={[0.205, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]} material={m.hatDark} castShadow><torusGeometry args={[0.2, 0.022, 16, 64]} /></mesh>
                <mesh position={[0, 0.135, 0]} material={m.hat} castShadow><cylinderGeometry args={[0.022, 0.03, 0.03, 20]} /></mesh>
                <mesh position={[0, 0.16, 0]} scale={[1, 0.6, 1]} material={m.hatDark} castShadow><sphereGeometry args={[0.04, 20, 14]} /></mesh>
              </group>
            ) : look === 'friend' ? (
              <mesh position={[0, 0.12, -0.12]} material={m.hair} castShadow><sphereGeometry args={[0.07, 20, 16]} /></mesh>
            ) : null}
          </group>
          {P.steam ? (
            <group position={[0, 0.86, 0]}>
              <group scale={[steamK * 0.88, steamK * 0.88, steamK * 0.88]}>
                <group position={[0, -0.86, 0]}>
                  {puffs.map(([x, y, z, r], i) => <mesh key={'p' + i} position={[x, y, z]} material={m.hair} castShadow><sphereGeometry args={[r, 22, 18]} /></mesh>)}
                  {wisps.map((w, i) => <Wisp key={i} pts={w.pts} r0={w.r} m={m.hair} sway={0.035 * Math.sin(t * 2.2 + i * 0.9)} />)}
                </group>
              </group>
            </group>
          ) : null}
        </group>
      </group>
    </group>
  );
};

export const aimArmHQ = (from: [number, number, number], rotY: number, target: [number, number, number], scale = 1, side: 1 | -1 = 1) => {
  const d = new THREE.Vector3(target[0] - from[0], target[1] - (from[1] + 0.52 * scale), target[2] - from[2]);
  d.applyAxisAngle(new THREE.Vector3(0, 1, 0), -rotY); d.x -= side * 0.13 * scale; return d.normalize();
};
