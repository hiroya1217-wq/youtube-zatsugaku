/**
 * みんなの悩み解決 1「ニキビ、潰すと中で何が起きてる？」（3D強化版）
 * 台本: scripts/2026-12-20_悩み解決_ニキビ.md ／ 出典: 日本皮膚科学会ガイドライン2023、NIAMS「Acne」
 * 舞台は皮膚の断面ジオラマ（模式図）。グロテスクにしないよう、明るい色と丸い形で作る。状態は acne_state.ts。
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {CameraRig, project, clamp01, ease, ramp, lerp} from './common';
import {SceneProps} from './index';
import {NabeHQ} from './nabeHQ';
import {Lightformers, PostFX, texCanvas, lathe, rnd, Former, fixNormals} from './hq';
import {BigLabel, Bubble2D, CONTENT} from './overlay2d';
import {state, FRONT, PORE, S, NP3} from './acne_state';
import {V3, add} from './charstate';
export {state};

const W0 = 1.5, BOT = -2.2, ZB = -1.6, SLAB = 0.25;
/** 毛包の半径（y の関数）：口は漏斗形、中ほどは細く、根元（毛球）で少しふくらむ */
const R = (y: number) => { const p: [number, number][] = [[0.02, 0.17], [0, 0.155], [-0.12, 0.11], [-0.3, 0.09], [-0.6, 0.085], [-0.85, 0.08], [-0.98, 0.11], [-1.08, 0.09], [-1.14, 0.0]];
  for (let i = 0; i < p.length - 1; i++) if (y <= p[i][0] && y >= p[i + 1][0]) { const k = (y - p[i][0]) / (p[i + 1][0] - p[i][0]); return p[i][1] + (p[i + 1][1] - p[i][1]) * k; } return 0; };
const YS = Array.from({length: 45}, (_, i) => -(i + 1) * 0.025).concat([-1.14]); // y=0 は含めない（形の点が重なると法線が壊れる）

/** 切り口の模様（表皮・真皮・皮下脂肪）。色の地図と凹凸の地図を同じ描き方で作る（UV は世界座標 x,y から）
 *  2026-12-19 v3：本物の皮膚の断面に近い色と層（角層／表皮の細胞と波打つ基底／真皮の乳頭層・毛細血管・太いコラーゲン束／脂肪の小葉）。
 *  ただし雑学として見やすいよう、色は明るめ・血の表現は控えめ */
const SW = 2048, SH = Math.round(2048 * (-BOT) / (2 * W0));
const drawSection = (c: CanvasRenderingContext2D, height: boolean) => {
  const X = (x: number) => ((x + W0) / (2 * W0)) * SW, Y = (y: number) => (-y / -BOT) * SH;
  const col = (rgb: string, h: number) => (height ? `rgb(${h},${h},${h})` : rgb);
  const r = rnd(4); c.lineCap = 'round'; c.lineJoin = 'round';
  const basal = (x: number) => -0.165 + 0.03 * Math.sin(x * 21) + 0.012 * Math.sin(x * 57 + 1);
  const fatTop = (x: number) => -1.6 + 0.05 * Math.sin(x * 4.3) + 0.03 * Math.sin(x * 11);
  // 真皮（網状層）：地の色
  c.fillStyle = col('#e6a999', 120); c.fillRect(0, 0, SW, SH);
  // 太いコラーゲン束（明るい帯）と、そのすき間（暗い線）
  for (let i = 0; i < 140; i++) {
    const y0 = Y(-0.36 - r() * 1.22), amp = 6 + r() * 10, ph = r() * 9, w = 6 + r() * 12;
    c.strokeStyle = height ? `rgba(200,200,200,${0.5 + r() * 0.4})` : `rgba(246,${205 + r() * 20},${192 + r() * 15},${0.35 + r() * 0.35})`;
    c.lineWidth = w; c.beginPath(); for (let x = -20; x <= SW + 20; x += 28) c.lineTo(x, y0 + Math.sin(x * 0.012 + ph) * amp + Math.sin(x * 0.041 + i) * 3); c.stroke();
    c.strokeStyle = height ? 'rgba(60,60,60,0.5)' : 'rgba(176,96,86,0.22)'; c.lineWidth = 2;
    c.beginPath(); for (let x = -20; x <= SW + 20; x += 28) c.lineTo(x, y0 + w * 0.6 + Math.sin(x * 0.012 + ph) * amp); c.stroke();
  }
  // 小さな血管の断面（控えめ）
  for (let i = 0; i < 26; i++) { const x = r() * SW, y = Y(-0.4 - r() * 1.1), rr = 4 + r() * 7;
    c.fillStyle = col('rgba(196,86,90,0.55)', 90); c.beginPath(); c.ellipse(x, y, rr * 1.4, rr, r() * 3, 0, Math.PI * 2); c.fill(); }
  // 乳頭層（表皮のすぐ下、少し明るく細かい線維）＋毛細血管のループ
  c.fillStyle = col('rgba(240,190,176,0.85)', 140); c.beginPath(); c.moveTo(0, Y(basal(-W0)));
  for (let x = -W0; x <= W0; x += 0.01) c.lineTo(X(x), Y(basal(x) - 0.06)); c.lineTo(SW, 0); c.lineTo(0, 0); c.fill();
  for (let i = 0; i < 260; i++) { const x = r() * SW, y = Y(-0.17 - r() * 0.2); c.strokeStyle = height ? 'rgba(190,190,190,0.5)' : 'rgba(250,222,212,0.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 30, y + (r() - 0.5) * 12); c.stroke(); }
  for (let x = -W0 + 0.05; x < W0; x += 0.29) { const tx = X(x), ty = Y(basal(x) - 0.005);
    c.strokeStyle = col('rgba(200,90,92,0.55)', 100); c.lineWidth = 3; c.beginPath(); c.moveTo(tx - 5, ty + 38); c.quadraticCurveTo(tx - 6, ty + 4, tx, ty + 2); c.quadraticCurveTo(tx + 6, ty + 4, tx + 5, ty + 38); c.stroke(); }
  // 表皮（基底は波打つ）。上ほど明るい
  const g = c.createLinearGradient(0, 0, 0, Y(-0.2));
  if (height) { g.addColorStop(0, 'rgb(170,170,170)'); g.addColorStop(1, 'rgb(150,150,150)'); } else { g.addColorStop(0, '#f0cdb6'); g.addColorStop(0.5, '#e5b59c'); g.addColorStop(1, '#d9a088'); }
  c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); for (let x = -W0; x <= W0; x += 0.008) c.lineTo(X(x), Y(basal(x))); c.lineTo(SW, 0); c.closePath(); c.fill();
  // 表皮の細胞（小さな丸い区切り）
  c.save(); c.beginPath(); c.moveTo(0, 0); for (let x = -W0; x <= W0; x += 0.008) c.lineTo(X(x), Y(basal(x))); c.lineTo(SW, 0); c.closePath(); c.clip();
  for (let i = 0; i < 2600; i++) { const x = r() * SW, y = r() * Y(-0.22), rr = 5 + r() * 4;
    c.strokeStyle = height ? 'rgba(90,90,90,0.55)' : 'rgba(170,110,92,0.28)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(x, y, rr * 1.3, rr, 0, 0, Math.PI * 2); c.stroke();
    if (!height && r() < 0.5) { c.fillStyle = 'rgba(150,90,80,0.25)'; c.beginPath(); c.arc(x, y, 1.6, 0, Math.PI * 2); c.fill(); } }
  c.restore();
  // 基底層の細胞（やや濃い点の列）
  for (let x = -W0; x <= W0; x += 0.012) { c.fillStyle = col('rgba(160,98,80,0.6)', 110); c.beginPath(); c.arc(X(x), Y(basal(x)) - 5, 5, 0, Math.PI * 2); c.fill(); }
  // 角層（いちばん上のうすい層。はがれかけの線）
  c.fillStyle = col('rgba(244,226,208,0.95)', 190); c.fillRect(0, 0, SW, Y(-0.022));
  for (let i = 0; i < 60; i++) { const y = r() * Y(-0.02); c.strokeStyle = height ? 'rgba(120,120,120,0.6)' : 'rgba(205,170,150,0.6)'; c.lineWidth = 1.5; c.beginPath(); const x0 = r() * SW; c.moveTo(x0, y); c.lineTo(x0 + 40 + r() * 120, y + (r() - 0.5) * 3); c.stroke(); }
  // 皮下脂肪（大きな丸い細胞の小葉＋うすい仕切り）
  c.fillStyle = col('#e8c08a', 110); c.beginPath(); c.moveTo(0, SH); for (let x = -W0; x <= W0; x += 0.01) c.lineTo(X(x), Y(fatTop(x))); c.lineTo(SW, SH); c.closePath(); c.fill();
  for (let i = 0; i < 520; i++) { const x = r() * SW; const yw = (x / SW) * 2 * W0 - W0; const y = Y(fatTop(yw) - 0.03 - r() * 0.6); if (y > SH + 30) continue; const rr = 16 + r() * 16;
    const gg = c.createRadialGradient(x - rr * 0.3, y - rr * 0.3, 2, x, y, rr);
    if (height) { gg.addColorStop(0, 'rgb(230,230,230)'); gg.addColorStop(1, 'rgb(130,130,130)'); } else { gg.addColorStop(0, '#fff1c8'); gg.addColorStop(1, '#f2d491'); }
    c.fillStyle = gg; c.strokeStyle = height ? 'rgba(60,60,60,0.8)' : 'rgba(208,160,104,0.9)'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, rr, 0, Math.PI * 2); c.fill(); c.stroke(); }
};
const sectionTex = () => texCanvas('acne_section3', SW, SH, (c) => drawSection(c, false));
const sectionBump = () => texCanvas('acne_section3_h', SW, SH, (c) => drawSection(c, true), {srgb: false});
/** 赤み（放射状。中心ほど濃く、ふちは肌になじむ） */
const redTex = () => texCanvas('acne_red3', 512, 512, (c) => {
  const g = c.createRadialGradient(256, 256, 8, 256, 256, 256); g.addColorStop(0, 'rgba(205,70,72,0.85)'); g.addColorStop(0.45, 'rgba(214,96,92,0.5)'); g.addColorStop(1, 'rgba(220,120,110,0)');
  c.fillStyle = g; c.fillRect(0, 0, 512, 512);
});
/** 表面の肌のきめ：皮溝（細い溝）の網目と、毛穴のくぼみ。色・凹凸・つやの3枚 */
const drawSkin = (c: CanvasRenderingContext2D, mode: 'color' | 'height' | 'rough') => {
  const N = 1024; const r = rnd(9);
  c.fillStyle = mode === 'color' ? '#ecc0a8' : mode === 'height' ? 'rgb(170,170,170)' : 'rgb(110,110,110)'; c.fillRect(0, 0, N, N);
  if (mode === 'color') for (let i = 0; i < 160; i++) { const g = c.createRadialGradient(r() * N, r() * N, 0, r() * N, r() * N, 60 + r() * 90); g.addColorStop(0, `rgba(${r() < 0.5 ? '232,160,140' : '246,214,196'},0.35)`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, N, N); }
  const pts = Array.from({length: 150}, () => [r() * N, r() * N]);
  c.lineCap = 'round';
  for (const [x, y] of pts) { for (let k = 0; k < 3; k++) { const a = r() * Math.PI * 2, L = 50 + r() * 70; const x2 = x + Math.cos(a) * L, y2 = y + Math.sin(a) * L;
    c.strokeStyle = mode === 'color' ? 'rgba(196,130,110,0.45)' : mode === 'height' ? 'rgba(40,40,40,0.85)' : 'rgba(200,200,200,0.8)'; c.lineWidth = 2.2 + r() * 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); } }
  for (const [x, y] of pts.slice(0, 50)) { c.fillStyle = mode === 'color' ? 'rgba(170,110,92,0.5)' : mode === 'height' ? 'rgb(30,30,30)' : 'rgb(220,220,220)'; c.beginPath(); c.arc(x, y, 3 + r() * 2.5, 0, Math.PI * 2); c.fill(); }
  if (mode === 'color') for (let i = 0; i < 1600; i++) { c.fillStyle = `rgba(255,240,230,${r() * 0.12})`; c.fillRect(r() * N, r() * N, 2, 2); }
};
const skinTopTex = () => texCanvas('acne_skin3', 1024, 1024, (c) => drawSkin(c, 'color'), {repeat: [3, 2]});
const skinTopBump = () => texCanvas('acne_skin3_h', 1024, 1024, (c) => drawSkin(c, 'height'), {repeat: [3, 2], srgb: false});
const skinTopRough = () => texCanvas('acne_skin3_r', 1024, 1024, (c) => drawSkin(c, 'rough'), {repeat: [3, 2], srgb: false});

const SkinBlock: React.FC<{red: number; crack: number}> = ({red, crack}) => {
  const slabGeo = useMemo(() => {
    const sh = new THREE.Shape(); sh.moveTo(-W0, 0); sh.lineTo(-R(0), 0);
    const inner = YS.slice(0, -1);  // 底の点（半径0）は1回だけ
    for (const y of inner) sh.lineTo(-R(y), y);
    sh.lineTo(0, YS[YS.length - 1]);
    for (const y of [...inner].reverse()) sh.lineTo(R(y), y);
    sh.lineTo(W0, 0); sh.lineTo(W0, BOT); sh.lineTo(-W0, BOT); sh.lineTo(-W0, 0);
    const g = new THREE.ExtrudeGeometry(sh, {depth: SLAB, bevelEnabled: false, curveSegments: 4});
    // 切り口の UV を世界座標から
    const p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
    const nn = g.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { if (nn.getY(i) > 0.5) uv.setXY(i, (p.getX(i) + W0) / (2 * W0), (p.getZ(i) + FRONT - SLAB - ZB) / (FRONT - ZB)); else uv.setXY(i, (p.getX(i) + W0) / (2 * W0), 1 + p.getY(i) / -BOT); }
    return fixNormals(g);
  }, []);
  const pipeGeo = useMemo(() => {
    const pts = [0, ...YS].map((y) => new THREE.Vector2(Math.max(0.01, R(y)), y)).reverse();
    return fixNormals(new THREE.LatheGeometry(pts, 48, Math.PI / 2, Math.PI), new THREE.Vector3(0, 0, 1));
  }, []);
  const sec = useMemo(() => new THREE.MeshPhysicalMaterial({map: sectionTex(), bumpMap: sectionBump(), bumpScale: 1.2, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.32, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffd8cc')}), []);
  const top = useMemo(() => new THREE.MeshPhysicalMaterial({map: skinTopTex(), bumpMap: skinTopBump(), bumpScale: 1.5, roughnessMap: skinTopRough(), roughness: 0.9, sheen: 0.7, sheenRoughness: 0.45, sheenColor: new THREE.Color('#ffd9c8'), clearcoat: 0.35, clearcoatRoughness: 0.35}), []);
  const wall = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#e7b39d', roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.2, sheen: 0.5, sheenColor: new THREE.Color('#ffd8c8'), side: THREE.DoubleSide}), []);
  wall.color.set('#e7b39d').lerp(new THREE.Color('#cf6f68'), red * 0.6);
  const redM = useMemo(() => new THREE.MeshBasicMaterial({map: redTex(), transparent: true, depthWrite: false}), []);
  redM.opacity = red * 0.7;
  const crackM = useMemo(() => new THREE.MeshBasicMaterial({color: '#8a2a2c'}), []);
  const back = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#e2a796', roughness: 0.6}), []);
  // ひび：毛包の右の壁に、ぎざぎざの線
  const cracks = useMemo(() => { const r = rnd(21); const out: {p: V3; a: number; l: number}[] = []; let x = 0.09, y = -0.22;
    for (let i = 0; i < 9; i++) { const a = -0.3 + (r() - 0.5) * 1.6; const l = 0.04 + r() * 0.03; out.push({p: [x, y, FRONT + 0.003], a, l}); x += Math.cos(a) * l * 0.9; y -= 0.025 + r() * 0.01; } return out; }, []);
  return (
    <group>
      <mesh geometry={slabGeo} position={[0, 0, FRONT - SLAB]} material={[sec, top]} castShadow receiveShadow />
      <mesh position={[0, BOT / 2, (ZB + FRONT - SLAB) / 2]} castShadow receiveShadow material={[back, back, top, back, back, back]}><boxGeometry args={[2 * W0, -BOT, FRONT - SLAB - ZB]} /></mesh>
      <mesh geometry={pipeGeo} position={[0, 0, FRONT]} material={wall} receiveShadow />
      {red > 0.01 ? <mesh position={[0, -0.32, FRONT + 0.004]} material={redM} scale={[0.9 + red * 0.5, 0.9 + red * 0.5, 1]}><planeGeometry args={[1.2, 1.3]} /></mesh> : null}
      {cracks.map((c, i) => { const k = clamp01(crack * 9 - i); return k > 0 ? <mesh key={i} position={c.p} rotation={[0, 0, c.a]} material={crackM}><planeGeometry args={[c.l * k, 0.012]} /></mesh> : null; })}
    </group>
  );
};

/** 皮脂腺（黄色いふくらみ）と毛 */
const Gland: React.FC = () => {
  const m = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#f4cf5e', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1, sheen: 0.5, sheenColor: new THREE.Color('#fff2b0')}), []);
  const hair = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#4a3226', roughness: 0.35, clearcoat: 0.6}), []);
  const hairGeo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, -1.05, FRONT - 0.04), new THREE.Vector3(0.005, -0.5, FRONT - 0.04), new THREE.Vector3(0.02, 0.0, FRONT - 0.04), new THREE.Vector3(0.09, 0.5, FRONT - 0.06)]), 40, 0.011, 8), []);
  return (
    <group>
      {[[0.2, -0.5, 0.075], [0.27, -0.58, 0.08], [0.19, -0.64, 0.065], [0.3, -0.47, 0.06]].map(([x, y, r], i) => <mesh key={i} position={[x, y, FRONT - 0.01]} material={m} castShadow><sphereGeometry args={[r, 28, 20]} /></mesh>)}
      <mesh position={[0.12, -0.5, FRONT - 0.01]} rotation={[0, 0, Math.PI / 2]} material={m}><cylinderGeometry args={[0.025, 0.03, 0.12, 16]} /></mesh>
      <mesh geometry={hairGeo} material={hair} castShadow />
    </group>
  );
};

/** 中身：皮脂の粒・古い皮膚細胞・角栓・菌・漏れ */
const Contents: React.FC<{t: number; s: ReturnType<typeof state>}> = ({t, s}) => {
  const sebum = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#f0d48a', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, sheen: 0.6, sheenColor: new THREE.Color('#fff4cc'), transparent: true, opacity: 0.9}), []);
  const flake = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#efe2cf', roughness: 0.65, sheen: 0.6, sheenColor: new THREE.Color('#ffffff'), side: THREE.DoubleSide, transparent: true, opacity: 0.88}), []);
  const plug = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#eadcbc', roughness: 0.45, clearcoat: 0.5, sheen: 0.5, sheenColor: new THREE.Color('#fff8e8')}), []);
  plug.color.set('#eadcbc').lerp(new THREE.Color('#f4ead0'), s.red * 0.7); // 炎症が進むと、膿のようなクリーム色に
  const bact = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#9a86d2', roughness: 0.3, clearcoat: 0.8, emissive: new THREE.Color('#5b47a0'), emissiveIntensity: 0.15}), []);
  const out: JSX.Element[] = [];
  const topY = lerp(0.06, -0.24, s.clog); // 詰まると、皮脂は出口まで行けない
  const rr = rnd(13); const rs = Array.from({length: 80}, () => rr());
  // 皮脂の粒：腺から出て、毛包を上る
  for (let i = 0; i < 22; i++) {
    const ph = ((t * 0.22 + i / 22) % 1); const stuck = s.clog > 0.4 && ph > 0.55;
    let x: number, y: number;
    if (ph < 0.25) { const k = ph / 0.25; x = lerp(0.13, 0.02, k); y = lerp(-0.5, -0.48, k); }
    else { const k = (ph - 0.25) / 0.75; y = lerp(-0.48, topY + 0.03, k); x = 0.035 * Math.sin(i * 1.7 + k * 4); }
    if (stuck) { y = topY - 0.03 - (i % 5) * 0.032; x = ((i % 3) - 1) * 0.04; }
    if (y > 0.1) continue;
    out.push(<mesh key={'s' + i} position={[x, y, FRONT - 0.035 + (i % 3) * 0.015]} material={sebum}><sphereGeometry args={[0.02 + (i % 3) * 0.004, 14, 10]} /></mesh>);
  }
  // 古い皮膚細胞（うすい板）：壁からはがれて出口に集まる
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1; const y0 = -0.04 - (i / 16) * 0.3; const k = clamp01(s.clog * 1.4 - (i / 16) * 0.4);
    const x = lerp(side * (R(y0) - 0.015), side * 0.03 * ((i % 4) / 3), k); const y = lerp(y0, -0.05 - (i % 6) * 0.03, k);
    out.push(<mesh key={'f' + i} position={[x, y, FRONT - 0.03 + (i % 3) * 0.012]} rotation={[0.3 + rs[i], rs[i + 20] * 3, rs[i + 40] * 2]} material={flake}><cylinderGeometry args={[0.032, 0.032, 0.006, 14]} /></mesh>);
  }
  // 角栓（出口をふさぐかたまり）
  if (s.clog > 0.05) for (let i = 0; i < 9; i++) {
    const a = i * 0.7; out.push(<mesh key={'p' + i} position={[Math.cos(a) * 0.05, -0.08 - (i % 3) * 0.04 + 0.02 * Math.sin(a), FRONT - 0.04 + (i % 2) * 0.02]} scale={s.clog * (0.85 + 0.3 * Math.sin(i))} material={plug}><sphereGeometry args={[0.055, 18, 14]} /></mesh>);
  }
  // 菌（増える）
  const nb = Math.round(s.bact * 34);
  for (let i = 0; i < nb; i++) {
    const y = -0.12 - rs[i] * 0.34, x = (rs[i + 34] - 0.5) * 2 * (R(y) - 0.03); const born = i / 34; const k = clamp01((s.bact - born) * 8);
    out.push(<mesh key={'b' + i} position={[x + 0.006 * Math.sin(t * 6 + i), y, FRONT - 0.02 + rs[i + 10] * 0.03]} rotation={[0, 0, rs[i + 5] * 6 + 0.3 * Math.sin(t * 3 + i)]} scale={k} material={bact}><capsuleGeometry args={[0.013, 0.03, 6, 12]} /></mesh>);
  }
  // 漏れ：右の壁から、皮脂・細胞・菌が周りへ広がる
  if (s.leak > 0) for (let i = 0; i < 26; i++) {
    const a = -0.9 + rs[i] * 1.6; const d = s.leak * (0.12 + rs[i + 26] * 0.38); const y0 = -0.24 - rs[i + 52] * 0.2;
    const p: V3 = [0.1 + Math.cos(a) * d, y0 + Math.sin(a) * d * 0.7, FRONT + 0.01];
    const m = i % 3 === 0 ? bact : i % 3 === 1 ? sebum : flake;
    out.push(<mesh key={'l' + i} position={p} material={m} scale={i % 3 === 0 ? 1 : 0.8}>{i % 3 === 0 ? <capsuleGeometry args={[0.013, 0.03, 6, 12]} /> : i % 3 === 1 ? <sphereGeometry args={[0.02, 12, 8]} /> : <cylinderGeometry args={[0.028, 0.028, 0.006, 12]} />}</mesh>);
  }
  return <>{out}</>;
};

/** 腫れ：表面の毛穴のまわりのふくらみ（奥半分のドーム＋切り口のふた） */
const bumpRedTex = () => texCanvas('acne_bumpred', 256, 256, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(204,92,88,0.9)'); g.addColorStop(0.4, 'rgba(214,118,106,0.45)'); g.addColorStop(0.75, 'rgba(226,150,132,0.1)'); g.addColorStop(1, 'rgba(226,150,132,0)');
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
});
const Bump: React.FC<{red: number}> = ({red}) => {
  const skin = useMemo(() => new THREE.MeshPhysicalMaterial({map: skinTopTex(), bumpMap: skinTopBump(), bumpScale: 1.2, roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.25, sheen: 0.6, sheenColor: new THREE.Color('#ffe0d4'), side: THREE.DoubleSide}), []);
  const redM = useMemo(() => new THREE.MeshPhysicalMaterial({map: bumpRedTex(), transparent: true, roughness: 0.4, clearcoat: 0.6, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2}), []);
  redM.opacity = Math.min(1, red * 1.1);
  const pus = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#f3e7c2', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1, sheen: 0.5, sheenColor: new THREE.Color('#fffaf0')}), []);
  const capM = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#edc8b2', roughness: 0.5, side: THREE.DoubleSide}), []); // 切り口のふくらみ＝表皮の色
  capM.color.set('#edc8b2').lerp(new THREE.Color('#e1a08f'), red * 0.35);
  // なだらかな腫れ：ガウス形の断面を回した形（奥半分）＋切り口の面。肌になじむように、ふちは高さ0
  const hgt = 0.17 * red;
  const BR = 0.36, bp = (u: number) => Math.pow(Math.max(0, 1 - u * u), 2.4); // ふちは肌に接するように平らに（段差・影のふちを作らない） // 上は丸く、ふちはなだらかに肌へ
  const prof = useMemo(() => Array.from({length: 33}, (_, i) => { const rr = (i / 32) * BR; return new THREE.Vector2(rr, bp(rr / BR)); }).reverse(), []);
  const domeGeo = useMemo(() => { const g = fixNormals(new THREE.LatheGeometry(prof.map((v) => new THREE.Vector2(Math.max(0.001, v.x), v.y)), 64, Math.PI / 2, Math.PI), new THREE.Vector3(0, 1, 0));
    const p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + W0) / (2 * W0), (p.getZ(i) + FRONT - ZB) / (FRONT - ZB)); return g; }, [prof]);
  const faceGeo = useMemo(() => { const sh = new THREE.Shape(); sh.moveTo(-BR, 0); for (let i = 1; i < 64; i++) { const x = -BR + (i / 64) * 2 * BR; sh.lineTo(x, bp(x / BR)); } sh.lineTo(BR, 0); return new THREE.ShapeGeometry(sh, 4); }, []);
  if (red < 0.02) return null;
  return (
    <group position={PORE}>
      <mesh scale={[1, hgt, 1]} geometry={domeGeo} material={skin} castShadow receiveShadow />
      <mesh scale={[1.003, hgt * 1.01, 1.003]} geometry={domeGeo} material={redM} />
      <mesh position={[0, 0, 0.002]} scale={[1, hgt, 1]} geometry={faceGeo} material={capM} />
      {red > 0.6 ? <mesh position={[0, hgt * 0.97, -0.04]} scale={[1, 0.5, 1]} material={pus}><sphereGeometry args={[0.055 * (red - 0.5) * 2, 24, 16]} /></mesh> : null}
    </group>
  );
};

/** 外から押す指（模式）。潰し方の説明にならないよう、近づいて止まるだけ */
const Fingers: React.FC<{k: number}> = ({k}) => {
  const skin = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#f0c3a8', roughness: 0.5, sheen: 0.6, sheenColor: new THREE.Color('#ffe2d0')}), []);
  const nail = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#fbe3dc', roughness: 0.15, clearcoat: 1}), []);
  if (k <= 0.01) return null;
  return (<>{[-1, 1].map((sd) => {
    const dir = new THREE.Vector3(-sd * 0.75, -0.35, 0.55).normalize(); const tip = new THREE.Vector3(sd * 0.36, 0.16, FRONT - 0.15);
    const base = tip.clone().addScaledVector(dir, -(0.35 + (1 - k) * 1.2)); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    return (
      <group key={sd} position={base.toArray()} quaternion={q}>
        <mesh position={[0, -0.2, 0]} material={skin} castShadow><capsuleGeometry args={[0.13, 0.7, 10, 24]} /></mesh>
        <mesh position={[0, 0.12, 0.1]} rotation={[0.25, 0, 0]} scale={[1, 1.3, 0.35]} material={nail}><sphereGeometry args={[0.085, 20, 14]} /></mesh>
      </group>
    );
  })}</>);
};

const FORMERS: Former[] = [
  {pos: [0, 6, 2], size: [8, 8], color: '#fff6f0', k: 1.5, lookAt: [0, 0, 0]},
  {pos: [-5, 2.5, 3], size: [3, 4], color: '#ffe8d6', k: 3.5, lookAt: [0, 0, 0]},
  {pos: [5, 2, -1], size: [2, 5], color: '#dbe8ff', k: 1.8, lookAt: [0, 0, 0]},
  {pos: [0, 0.5, 8], size: [6, 3], color: '#ffffff', k: 1.0, lookAt: [0, 0, 0]},
];

export const Scene: React.FC<SceneProps> = ({t, cues, amp, debug = {}}) => {
  const s = state(t, cues, amp);
  const nb = s.chars[0];
  const floor = useMemo(() => new THREE.MeshStandardMaterial({color: '#f3e4ea', roughness: 0.9}), []);
  return (
    <>
      <CameraRig pose={s.cam} />
      <color attach="background" args={['#f7e9ee']} />
      <Lightformers formers={FORMERS} base="#5a4a50" intensity={0.8} />
      <hemisphereLight args={['#fff7f2', '#b89aa0', 0.5]} />
      <directionalLight position={[-3, 5, 4.5]} intensity={2.6} color="#fff2e6" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} shadow-camera-near={0.5} shadow-camera-far={20} shadow-bias={-0.0003} shadow-normalBias={0.02} shadow-radius={4} />
      <directionalLight position={[3, 2, -3]} intensity={0.8} color="#ffd8e8" />
      <directionalLight position={[0.5, 0, 6]} intensity={0.9} color="#ffffff" />
      <mesh position={[0, BOT - 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} material={floor} receiveShadow><planeGeometry args={[30, 30]} /></mesh>
      {debug['noSkinBlock'] ? null : <SkinBlock red={s.red} crack={s.crack} />}
      {debug['noGland'] ? null : <Gland />}
      {debug['noContents'] ? null : <Contents t={t} s={s} />}
      {debug['noBump'] ? null : <Bump red={s.red} />}
      {debug['noFingers'] ? null : <Fingers k={s.fingers} />}
      {debug.noNabe ? null : <NabeHQ look="nabe" position={nb.pos} rotY={nb.rotY} scale={S} face={nb.face} talk={nb.talk} armL={nb.armL} armR={nb.armR} headYaw={nb.headYaw} headPitch={nb.headPitch}
        walk={nb.walk} walkPhase={nb.walkPhase} jump={nb.jump} t={t} />}
      {debug.noPost ? null : <PostFX focus={s.focus} bokeh={s.bokeh} focusRange={0.5} bloom={0.3} ao={1.6} debug={debug} />}
    </>
  );
};

const FONT = '"Noto Sans CJK JP", "Noto Sans JP", sans-serif';
export const Overlay: React.FC<SceneProps> = ({t, cues, amp}) => {
  const s = state(t, cues, amp); const out: JSX.Element[] = []; const P = (v: V3) => project(s.cam, v);
  const tag = (v: V3, text: string, color: string, dx = 0, dy = -90, key = text) => { const q = P(v); if (q && q.x > CONTENT.left && q.x < CONTENT.right && q.y > CONTENT.top && q.y < CONTENT.bottom) out.push(<BigLabel key={key} x={q.x + dx} y={q.y + dy} text={text} color={color} size={68} />); };
  // 色分け（意味ごと）：皮脂・詰まり＝黄土、皮膚の細胞＝茶、菌＝紫、炎症・漏れ＝赤、毛包の壁＝えんじ
  const C = {sebum: '#C47F00', cell: '#7B5234', bact: '#5E3FC8', red: '#D3263A', wall: '#8E1F2C'};
  if (s.shot === 'inside' || (s.shot === 'dive' && t > (cues['clog']?.t0 ?? 0) + 1.0)) { tag([0.25, -0.56, FRONT], '皮脂', C.sebum, 150, 40); tag([0, -0.08, FRONT], '古い皮膚細胞', C.cell, 0, -130); }
  if (s.shot === 'poreedge') tag([0, -0.02, FRONT], '詰まる', C.sebum, 130, -70);
  if (s.shot === 'bact') tag([0, -0.3, FRONT], '菌が増える', C.bact, 230, 60);
  if (s.shot === 'swell') tag([0, 0.2, FRONT - 0.1], '赤み・腫れ', C.red, 0, -150);
  if (s.shot === 'crack') tag([0.12, -0.3, FRONT], '毛包の壁', C.wall, 210, -40);
  if (s.shot === 'leak') tag([0.4, -0.45, FRONT], '周りへ漏れる', C.red, 120, 80);
  if (s.label90 > 0) out.push(<BigLabel key="90" x={540} y={560} text="日本で経験する人" value="90%以上" color="#D93A4A" a={s.label90} />);
  if (s.fingers > 0.3 && s.shot === 'press') {
    const a = clamp01((s.fingers - 0.3) / 0.3);
    out.push(<div key="x" style={{position: 'absolute', left: 540, top: 600, transform: 'translate(-50%,-50%)', fontFamily: FONT, fontWeight: 900, fontSize: 260, color: '#E8243A', opacity: a, textShadow: '0 0 0 #fff, -8px -8px 0 #fff, 8px -8px 0 #fff, -8px 8px 0 #fff, 8px 8px 0 #fff'}}>×</div>);
  }
  if (s.stop > 0.3) { const q = P(add(NP3, [0, 0.62, 0])); if (q) out.push(<Bubble2D key="st" x={q.x + 170} y={q.y - 40} lines={['触らない！']} k={ease(ramp(s.stop, 0.3, 1))} tail="left" color="#E8243A" size={60} />); }
  if (s.chip > 0) out.push(<Bubble2D key="ch" x={540} y={560} lines={['繰り返す・跡が心配なら', '皮膚科に相談する選択肢も']} k={s.chip} tail="none" dark color="#14213D" size={60} />);
  if (s.rewind > 0) {
    out.push(<div key="rw" style={{position: 'absolute', inset: 0, background: 'repeating-linear-gradient(0deg, rgba(255,255,255,0.08) 0 6px, rgba(0,0,0,0.05) 6px 12px)'}} />);
    out.push(<div key="rwt" style={{position: 'absolute', left: 540, top: 520, transform: 'translate(-50%,-50%)', background: '#14213D', color: '#fff', fontFamily: FONT, fontWeight: 900, fontSize: 54, padding: '10px 34px', borderRadius: 50, opacity: Math.floor(t * 3) % 2 ? 1 : 0.75}}>⏪ 巻き戻し</div>);
  }
  return <>{out}</>;
};
