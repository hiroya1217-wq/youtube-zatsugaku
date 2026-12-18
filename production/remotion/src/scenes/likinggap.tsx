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
import {CameraRig, ease, ramp, lerp, lerp3, project, clamp01} from './common';
import {SceneProps} from './index';
import {NabeHQ} from './nabeHQ';
import {Lightformers, PostFX, woodTex, plasterTex, textTex, texCanvas, useHeartGeo, lathe, rnd, Former} from './hq';
import {BigLabel, Bubble2D, SetDip, inContent} from './overlay2d';

import {state, State, Char, V3, N, F, LAB, HEAD, DORM, MBASE, ACT, PER, TRIPOD, add, chat} from './likinggap_state';
export {state};
// 色分け：予想＝青、実際＝ピンク（ラベル・液体・吹き出しの枠で同じ色を使う）
export const C_PER = '#1F6FEB', C_ACT = '#E5306F';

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
      {s.chars.some((c) => c.id === 'observer') ? (
        <group position={TRIPOD} rotation={[0, Math.atan2(-TRIPOD[0], -TRIPOD[2]) + Math.PI, 0]}>
          {[0, 1, 2].map((i) => { const a = i * 2.1; return <mesh key={i} position={[Math.sin(a) * 0.12, 0.4, Math.cos(a) * 0.12]} rotation={[Math.cos(a) * 0.28, 0, -Math.sin(a) * 0.28]} material={iron} castShadow><cylinderGeometry args={[0.008, 0.008, 0.85, 8]} /></mesh>; })}
          <mesh position={[0, 0.88, 0]} material={iron} castShadow><boxGeometry args={[0.16, 0.11, 0.12]} /></mesh>
          <mesh position={[0, 0.88, -0.09]} rotation={[Math.PI / 2, 0, 0]} material={iron}><cylinderGeometry args={[0.04, 0.045, 0.08, 24]} /></mesh>
          <mesh position={[0.05, 0.92, 0.065]} material={bulb}><sphereGeometry args={[0.008, 8, 6]} /></mesh>
        </group>
      ) : null}
      {s.meters > 0 ? (
        <group scale={[1, s.meters, 1]} position={[0, 0, 0]}>
          <Meter pos={[-0.17, 1.08, -0.05]} value={PER} color="#4C8DF6" h={0.52} r={0.06} fill={1} />
          <Meter pos={[0.17, 1.08, -0.05]} value={ACT} color="#F2558A" h={0.52} r={0.06} fill={1} />
        </group>
      ) : null}
    </group>
  );
};

// 席の角度（0 がカメラ側。カメラ側 ±40° は空ける）。埋まる順は左右に広がるように
const SEATS = [0, 1, -1, 2, -2, 3, -3, 4].map((k) => Math.PI + k * 0.62);
const HeadRoom: React.FC<{s: State; t: number}> = ({s, t}) => {
  const floor = useMemo(() => new THREE.MeshPhysicalMaterial({map: woodTex('hfloor', [150, 96, 70], 7, [3, 3]), roughness: 0.55, clearcoat: 0.25}), []);
  const dome = useMemo(() => new THREE.MeshStandardMaterial({color: '#f6e2bd', roughness: 0.85, side: THREE.BackSide}), []);
  const top = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#8a5a3a', roughness: 0.4, clearcoat: 0.7}), []);
  const paper = useMemo(() => new THREE.MeshStandardMaterial({color: '#fbf7ee', roughness: 0.9}), []);
  const lamp = useMemo(() => new THREE.MeshBasicMaterial({color: new THREE.Color('#ffd79a').multiplyScalar(3), toneMapped: false}), []);
  const eyeWin = useMemo(() => new THREE.MeshBasicMaterial({color: new THREE.Color('#bfe0ff').multiplyScalar(1.6), toneMapped: false}), []);
  // 小さななべちゃんこ：1→2→4→8（0.55秒ごとに倍）
  const n = s.minis < 0.25 ? 1 : s.minis < 0.8 ? 2 : s.minis < 1.35 ? 4 : 8;
  return (
    <group position={HEAD}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={floor} receiveShadow><circleGeometry args={[3.2, 64]} /></mesh>
      <mesh position={[0, 0, 0]} material={dome}><sphereGeometry args={[3.3, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      {/* 目の窓（外の光） */}
      {[-1, 1].map((sd) => <mesh key={sd} position={[sd * 0.9, 1.4, 3.05]} rotation={[0, Math.PI, 0]} material={eyeWin}><circleGeometry args={[0.5, 40]} /></mesh>)}
      <mesh position={[0, 2.6, 0]} material={lamp}><sphereGeometry args={[0.12, 20, 14]} /></mesh>
      <pointLight position={[0, 2.4, 0]} intensity={4.5} distance={8} decay={1.2} color="#ffe0b0" />
      <mesh position={[0, 0.3, 0]} material={top} castShadow receiveShadow><cylinderGeometry args={[0.72, 0.64, 0.06, 64]} /></mesh>
      <mesh position={[0, 0.14, 0]} material={top} castShadow><cylinderGeometry args={[0.06, 0.12, 0.28, 24]} /></mesh>
      {Array.from({length: 7}, (_, i) => <mesh key={i} position={[Math.sin(i * 1.3) * 0.25, 0.335 + i * 0.004, Math.cos(i * 1.3) * 0.25]} rotation={[-Math.PI / 2, 0, i * 0.7]} material={paper}><planeGeometry args={[0.16, 0.22]} /></mesh>)}
      {Array.from({length: n}, (_, i) => {
        const born = i === 0 ? 0 : i < 2 ? 0.25 : i < 4 ? 0.8 : 1.35; const pk = ease(ramp(s.minis, born, born + 0.3));
        // 席は8つで固定（増えても、いる子の位置は動かない）。前（カメラ側）の席は空けて、全員の顔が見えるようにする
        const a = SEATS[i]; const R = 1.05; const p: V3 = [Math.sin(a) * R, 0, Math.cos(a) * R];
        return (
          <group key={i}>
            <NabeHQ position={p} rotY={a + Math.PI} scale={0.72 * pk} face={i % 3 === 0 ? 'trouble' : 'down'} headPitch={0.3} talk={chat(t, i) * 0.6} t={t} blinkSeed={i}
              armR={new THREE.Vector3(-0.3, 0.5 + 0.2 * Math.sin(t * 5 + i), 1)} />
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
  const face = useMemo(() => new THREE.MeshBasicMaterial({map: texCanvas('clockface2', 512, 512, (c) => {
    c.fillStyle = '#fffdf6'; c.beginPath(); c.arc(256, 256, 256, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#2a2a2a'; c.lineCap = 'round';
    for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, L = i % 5 ? 18 : 42; c.lineWidth = i % 5 ? 5 : 12; c.beginPath(); c.moveTo(256 + Math.sin(a) * 236, 256 - Math.cos(a) * 236); c.lineTo(256 + Math.sin(a) * (236 - L), 256 - Math.cos(a) * (236 - L)); c.stroke(); }
  }), toneMapped: false}), []);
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
      </>) : (<>
        <Meter pos={add(base, [-0.75, 0, 0])} value={PER} color="#4C8DF6" h={3.6} r={0.42} fill={s.fill} />
        <Meter pos={add(base, [0.75, 0, 0])} value={ACT} color="#F2558A" h={3.6} r={0.42} fill={s.fill} />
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
      <Meter pos={[-0.25, 0.0, -1.3]} value={PER} color="#4C8DF6" h={1.05} r={0.1} fill={1} />
      <Meter pos={[0.25, 0.0, -1.3]} value={ACT} color="#F2558A" h={1.05} r={0.1} fill={1} />
    </group>
  );
};

const FORMERS: Former[] = [
  {pos: [0, 6, 0], size: [8, 8], color: '#fff3e6', k: 1.4, lookAt: [0, 0, 0]},
  {pos: [-5, 2.2, -3], size: [3, 3.5], color: '#ffe0b0', k: 4.5, lookAt: [0, 1, 0]},
  {pos: [6, 2, 1], size: [2, 5], color: '#d4e4ff', k: 1.8, lookAt: [0, 1, 0]},
  {pos: [0, 1.4, 7], size: [6, 2], color: '#ffffff', k: 0.7, lookAt: [0, 1, 0]},
];

// 場所ごとの明るさ（静止画の平均の明るさがそろうように合わせた）
const LIGHT: Record<State['set'], {key: number; hemi: number; env: number; bg: string; base: string}> = {
  cafe: {key: 2.6, hemi: 0.35, env: 0.7, bg: '#efe2d4', base: '#4a3d36'},
  head: {key: 1.9, hemi: 0.55, env: 0.8, bg: '#5a4030', base: '#4a3a30'},
  lab: {key: 2.9, hemi: 0.5, env: 0.85, bg: '#eef2f5', base: '#55555a'},
  meter: {key: 3.2, hemi: 0.6, env: 0.95, bg: '#eef2f5', base: '#55555a'},
  months: {key: 3.6, hemi: 0.75, env: 1.15, bg: '#eef3f6', base: '#555250'},
};
export const Scene: React.FC<SceneProps> = ({t, cues, amp}) => {
  const s = state(t, cues, amp);
  const L = LIGHT[s.set];
  const keyTarget: V3 = s.set === 'cafe' ? [0, 0.5, 0] : s.set === 'head' ? HEAD : s.set === 'months' ? DORM : s.set === 'meter' ? add(MBASE, [0, 1.5, 0]) : LAB;
  const keyPos: V3 = add(keyTarget, s.set === 'meter' ? [-4, 7, 5] : [-3.2, 4.5, 3.2]);
  const shadowBox = s.set === 'meter' ? 4.5 : 2.8;
  const ch = (id: Char['id']) => s.chars.find((c) => c.id === id);
  const draw = (c: Char | undefined, seed: number) => c ? <NabeHQ key={c.id} look={c.id} position={c.pos} rotY={c.rotY} face={c.face} talk={c.talk} armL={c.armL} armR={c.armR}
    headYaw={c.headYaw} headPitch={c.headPitch} walk={c.walk} walkPhase={c.walkPhase} jump={c.jump} scale={c.scale} t={t} blinkSeed={seed} /> : null;
  return (
    <>
      <CameraRig pose={s.cam} />
      <color attach="background" args={[L.bg]} />
      <Lightformers formers={FORMERS} base={L.base} intensity={L.env} />
      <hemisphereLight args={['#fff5ec', '#8a6b5a', L.hemi]} />
      <directionalLight position={keyPos} intensity={L.key} color="#fff0de" castShadow
        shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-shadowBox} shadow-camera-right={shadowBox} shadow-camera-top={shadowBox} shadow-camera-bottom={-shadowBox}
        shadow-camera-near={0.5} shadow-camera-far={30} shadow-bias={-0.0003} shadow-normalBias={0.02} shadow-radius={4}>
        <object3D attach="target" position={keyTarget} />
      </directionalLight>
      <directionalLight position={add(keyTarget, [3, 2.5, -3])} intensity={0.9} color="#ffd6e6" />
      <directionalLight position={add(keyTarget, [0.5, 2, 6])} intensity={0.45} color="#ffffff" />
      {s.set === 'cafe' ? (<>
        <Cafe s={s} t={t} />
        <Cloud pos={add(N, [0.05, 1.32, 0])} k={s.cloud} pop={s.pop} t={t} />
        <Hearts tt={s.hearts} glow={s.heartsGlow} reach={s.heartReach} />
        {draw(ch('nabe'), 0)}{draw(ch('friend'), 2)}{draw(ch('observer'), 4)}
      </>) : null}
      {s.set === 'head' ? <HeadRoom s={s} t={t} /> : null}
      {s.set === 'lab' || s.set === 'meter' ? (<>
        <Lab s={s} t={t} meterSet={s.set === 'meter'} />
        {draw(ch('nabe'), 0)}{draw(ch('friend'), 2)}
      </>) : null}
      {s.set === 'months' ? (<>
        <Dorm s={s} t={t} />
        {draw(ch('nabe'), 0)}{draw(ch('friend'), 2)}
      </>) : null}
      <PostFX focus={s.focus} bokeh={s.bokeh} focusRange={s.set === 'meter' ? 2.5 : 0.7} bloom={s.set === 'head' ? 0.45 : 0.35} ao={1.8} />
    </>
  );
};

/* ---------------- 2Dの重ね（読ませる文字はすべてここ。内容の帯 y 460〜1100 に収める） ---------------- */
const WORRY = [['話しすぎた？'], ['変なこと', '言ったかも'], ['つまらな', 'かった？'], ['あの返し…'], ['笑い方', '変だった？'], ['しゃべり', 'すぎた…'], ['目、合わせ', 'すぎた？'], ['嫌われた', 'かも']];
const FONT = '"Noto Sans CJK JP", "Noto Sans JP", sans-serif';
export const Overlay: React.FC<SceneProps> = ({t, cues, amp}) => {
  const s = state(t, cues, amp); const out: JSX.Element[] = [];
  // 場所が変わる時刻（白のディップを入れる）
  const changes = useMemo(() => { const r: number[] = []; let prev = ''; const end = Math.max(...Object.values(cues).map((c) => c.t1));
    for (let f = 0; f < end * 30; f++) { const x = state(f / 30, cues, amp).set; if (prev && x !== prev && !(prev === 'cafe' && x === 'head')) r.push(f / 30); prev = x; } return r; }, [cues]);
  const P = (v: V3) => project(s.cam, v);
  if (s.set === 'cafe' && s.meters > 0.6) {
    const k = clamp01((s.meters - 0.6) / 0.4) * (t < 0.3 ? clamp01(t / 0.3) : 1);
    const a = P([-0.17, 1.34, -0.05]), b = P([0.17, 1.34, -0.05]);
    if (a && b) { out.push(<BigLabel key="lp" x={a.x - 150} y={a.y} text="予想" color={C_PER} a={k} />); out.push(<BigLabel key="la" x={b.x + 150} y={b.y} text="実際" color={C_ACT} a={k} />); }
  }
  if (s.set === 'cafe' && s.cloud > 0.6 && s.hearts <= 0) { const q = P(add(N, [0.05, 1.32, 0])); if (q) out.push(<Bubble2D key="cb" x={q.x + 120} y={q.y} lines={['話しすぎた？']} k={ease(ramp(s.cloud, 0.6, 1))} tail="left" />); }
  if (s.set === 'head') {
    // 4つの枠に、増えるたびに新しい心配ごとを出す
    const n = s.minis < 0.25 ? 1 : s.minis < 0.8 ? 2 : s.minis < 1.35 ? 4 : 8; const slots = [[300, 560], [780, 560], [300, 820], [780, 820]];
    for (let i = 0; i < Math.min(4, n); i++) {
      const born = i === 0 ? 0.1 : i < 2 ? 0.35 : 0.9; const w = n === 8 ? WORRY[4 + i] : WORRY[i];
      out.push(<Bubble2D key={'w' + i + n} x={slots[i][0]} y={slots[i][1]} lines={w} k={ease(ramp(s.minis, n === 8 ? 1.45 + i * 0.08 : born, (n === 8 ? 1.45 + i * 0.08 : born) + 0.25))} tail="down" dark={n === 8} color={n === 8 ? '#14213D' : '#3a3f5a'} />);
    }
  }
  if (s.set === 'lab' && s.cards > 0) {
    const a = P(add(LAB, [-0.5, 1.15, 0])), b = P(add(LAB, [0.5, 1.15, 0]));
    if (a) out.push(<Bubble2D key="c1" x={Math.min(a.x, 400)} y={a.y - 120} lines={['相手を', 'どれくらい好き？']} k={s.cards} color={C_ACT} />);
    if (b) out.push(<Bubble2D key="c2" x={Math.max(b.x, 680)} y={b.y - 120} lines={['どれくらい', '好かれたと思う？']} k={ease(ramp(s.cards, 0.3, 1))} color={C_PER} />);
  }
  if (s.set === 'lab' && s.shot === 'clock') { const q = P(add(LAB, [0, 2.0, -1.85])); if (q) out.push(<BigLabel key="clk" x={q.x} y={q.y + 330} text="約5分の会話" color="#14213D" />); }
  if (s.set === 'meter') {
    const k = clamp01((s.fill - 0.8) / 0.2);
    const a = P(add(MBASE, [-0.75, (PER / 7) * 3.6, 0])), b = P(add(MBASE, [0.75, (ACT / 7) * 3.6, 0]));
    if (a && b && s.shot !== 'mlow') {
      out.push(<BigLabel key="mp" x={a.x - 40} y={a.y - 150} text="本人の予想" value={k > 0 ? `平均${PER.toFixed(1)}` : undefined} color={C_PER} a={Math.max(0.0001, k)} />);
      out.push(<BigLabel key="ma" x={b.x + 40} y={b.y - 150} text="相手の実際の好意" value={k > 0 ? `平均${ACT.toFixed(1)}` : undefined} color={C_ACT} a={Math.max(0.0001, k)} />);
    }
    if (s.shot !== 'mlow') for (const v of [1, 7]) { const q = P(add(MBASE, [1.4, (v / 7) * 3.6, 0])); if (q && q.y > 480 && q.y < 1090) out.push(<div key={'tk' + v} style={{position: 'absolute', left: Math.min(980, q.x), top: q.y - 30, fontFamily: FONT, fontWeight: 900, fontSize: 52, color: '#2b3340', textShadow: '0 0 6px #fff, 0 0 12px #fff'}}>{v}</div>); }
  }
  if (s.set === 'months') { const a = P(add(DORM, [-0.25, 0.75, -1.3])), b = P(add(DORM, [0.25, 0.75, -1.3]));
    if (a && b && s.shot === 'dorm') { out.push(<BigLabel key="dp" x={a.x - 140} y={a.y} text="予想" color={C_PER} />); out.push(<BigLabel key="da" x={b.x + 140} y={b.y} text="実際" color={C_ACT} />); } }
  if (s.vf > 0) {
    const C = '#ffffff'; const B = (st: React.CSSProperties) => <div style={{position: 'absolute', width: 90, height: 90, ...st}} />;
    out.push(<div key="vf" style={{position: 'absolute', inset: 0}}>
      {B({left: 70, top: 460, borderLeft: `8px solid ${C}`, borderTop: `8px solid ${C}`})}{B({right: 70, top: 460, borderRight: `8px solid ${C}`, borderTop: `8px solid ${C}`})}
      {B({left: 70, top: 1010, borderLeft: `8px solid ${C}`, borderBottom: `8px solid ${C}`})}{B({right: 70, top: 1010, borderRight: `8px solid ${C}`, borderBottom: `8px solid ${C}`})}
      <div style={{position: 'absolute', left: 110, top: 495, fontFamily: FONT, fontWeight: 900, fontSize: 44, color: '#fff', display: 'flex', alignItems: 'center', gap: 12, textShadow: '0 2px 6px rgba(0,0,0,.7)'}}>
        <span style={{width: 28, height: 28, borderRadius: 14, background: '#ff3b3b', opacity: Math.floor(t * 2) % 2 ? 1 : 0.3}} />第三者の目</div>
    </div>);
  }
  out.push(<SetDip key="dip" t={t} changes={changes} />);
  if (s.flash > 0) out.push(<div key="fl" style={{position: 'absolute', inset: 0, background: '#fff8ee', opacity: s.flash}} />);
  return <>{out}</>;
};
