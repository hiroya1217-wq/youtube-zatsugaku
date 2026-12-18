/**
 * なべちゃんこ（3D版）。channel/mascot.md と assets/mascot/*.png の見た目（土鍋の蓋の帽子・湯気の白い髪・土鍋色のワンピース・
 * クリーム色のえり／そで口／すそ・土鍋ポーチ・茶色のくつ）を、基本の形の組み合わせで作った人型キャラ。画像は使わない。
 * 高さは約1（足元 y=0）。正面は +z。
 *
 * 動きは props で渡す（時間の関数で決めるので、どのフレームも同じ絵になる）:
 *   walk: 歩きの位相（ラジアン）と強さ 0〜1 / armL・armR: 腕の向き（キャラから見た方向ベクトル、null で自然なポーズ）
 *   face: 表情 normal|surprise|joy|think|trouble / talk: 口の開き 0〜1 / lean: 前かがみ / headYaw・headPitch: 首の向き
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';

export type Expr = 'normal' | 'surprise' | 'joy' | 'think' | 'trouble';
export type NabeProps = {
  position?: [number, number, number]; rotY?: number; scale?: number;
  walkPhase?: number; walk?: number; armL?: THREE.Vector3 | null; armR?: THREE.Vector3 | null;
  face?: Expr; talk?: number; lean?: number; headYaw?: number; headPitch?: number; jump?: number; steam?: number; t?: number;
};

const C = {
  skin: '#f8d6c1', blush: '#f7b3a2', hat: '#efd29f', hatDark: '#d9b47a', hair: '#ffffff', dress: '#a8602c', trim: '#f3dab0',
  shoe: '#7e4a24', sock: '#f6ecdc', eye: '#3a1d10', iris: '#7a4a2a', mouth: '#c0444f', pouch: '#a8683a',
};
const mat = (color: string, o: Partial<THREE.MeshPhysicalMaterialParameters> = {}) => new THREE.MeshPhysicalMaterial({color, roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color('#ffffff'), ...o});

/** 腕：肩を原点に、(0,-1,0) から dir へ向ける */
const Arm: React.FC<{side: 1 | -1; dir: THREE.Vector3; m: Record<string, THREE.Material>}> = ({side, dir, m}) => {
  const q = useMemo(() => new THREE.Quaternion(), []);
  q.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
  return (
    <group position={[side * 0.135, 0.52, 0]} quaternion={q}>
      <mesh position={[0, -0.03, 0]} material={m.dress} castShadow><sphereGeometry args={[0.05, 20, 14]} /></mesh>
      <mesh position={[0, -0.075, 0]} material={m.trim} castShadow><cylinderGeometry args={[0.045, 0.045, 0.02, 18]} /></mesh>
      <mesh position={[0, -0.13, 0]} material={m.skin} castShadow><capsuleGeometry args={[0.028, 0.08, 6, 12]} /></mesh>
      <mesh position={[0, -0.2, 0]} material={m.skin} castShadow><sphereGeometry args={[0.036, 18, 12]} /></mesh>
    </group>
  );
};

/** 湯気の髪の房：曲線に沿った管を、根元は太く先は細くする（炎・湯気の形） */
const Wisp: React.FC<{pts: [number, number, number][]; r0: number; m: THREE.Material; wob: number}> = ({pts, r0, m, wob}) => {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const TS = 40, RS = 14; const g = new THREE.TubeGeometry(curve, TS, r0, RS, false); const pos = g.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i <= TS; i++) {
      const u = i / TS; const c = curve.getPoint(u); const f = Math.max(0.04, Math.sin(Math.min(1, u * 4 + 0.15) * Math.PI / 2) * (1 - u) ** 0.8);
      for (let j = 0; j <= RS; j++) { const k = i * (RS + 1) + j; v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(f).add(c); pos.setXYZ(k, v.x, v.y, v.z); }
    }
    g.computeVertexNormals(); return g;
  }, [pts, r0]);
  return <mesh geometry={geo} material={m} rotation={[0, 0, 0.03 * Math.sin(wob)]} castShadow />;
};

export const Nabechanko: React.FC<NabeProps> = ({position = [0, 0, 0], rotY = 0, scale = 1, walkPhase = 0, walk = 0, armL = null, armR = null,
  face = 'normal', talk = 0, lean = 0, headYaw = 0, headPitch = 0, jump = 0, steam = 1, t = 0}) => {
  const m = useMemo(() => ({
    skin: mat(C.skin, {roughness: 0.6, sheen: 0.2}), blush: new THREE.MeshBasicMaterial({color: C.blush, transparent: true, opacity: 0.55, depthWrite: false}),
    hat: mat(C.hat, {roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.4, sheen: 0}), hatDark: mat(C.hatDark, {roughness: 0.5, clearcoat: 0.3}),
    hair: mat(C.hair, {roughness: 0.35, sheen: 1, sheenRoughness: 0.4, emissive: new THREE.Color('#e9f2ff'), emissiveIntensity: 0.12}),
    dress: mat(C.dress, {roughness: 0.7, sheen: 0.8, sheenColor: new THREE.Color('#ffd9b0')}), trim: mat(C.trim, {roughness: 0.65, sheen: 0.5}),
    shoe: mat(C.shoe, {roughness: 0.4, clearcoat: 0.5}), sock: mat(C.sock, {roughness: 0.7}),
    eye: new THREE.MeshPhysicalMaterial({color: C.eye, roughness: 0.15, clearcoat: 1}), iris: new THREE.MeshPhysicalMaterial({color: C.iris, roughness: 0.2, clearcoat: 1}),
    white: new THREE.MeshBasicMaterial({color: '#ffffff'}), mouth: new THREE.MeshPhysicalMaterial({color: C.mouth, roughness: 0.4}), pouch: mat(C.pouch, {roughness: 0.4, clearcoat: 0.6}),
  }), []);
  const sw = Math.sin(walkPhase), bob = walk * 0.018 * Math.abs(Math.cos(walkPhase));
  const legA = walk * 0.55 * sw;
  const nat = (side: number) => new THREE.Vector3(side * 0.28, -1, 0.05 + -side * walk * 0.5 * sw * (side > 0 ? 1 : -1));
  const aL = armL ?? nat(-1), aR = armR ?? nat(1);
  // 表情
  const eyeH = face === 'surprise' ? 1.25 : face === 'joy' ? 0.28 : face === 'trouble' ? 0.8 : 1;
  const mouthOpen = Math.max(talk, face === 'surprise' ? 0.8 : face === 'joy' ? 0.5 : 0.15);
  const steamK = steam * (face === 'surprise' ? 1.25 : 1) * (1 + 0.04 * Math.sin(t * 3));
  const hatTilt = face === 'trouble' ? 0.18 : 0.05;
  // 髪（湯気）の房
  const wisps = useMemo(() => {
    const out: {pts: [number, number, number][]; r: number}[] = [];
    // 上へ立ちのぼる湯気：太く短く、先が外へくるっと
    [[-0.17, -1], [-0.06, -1], [0.06, 1], [0.17, 1]].forEach(([x, s], i) => {
      const h = i === 1 || i === 2 ? 0.07 : 0;
      out.push({pts: [[x, 0.9, -0.1], [x + s * 0.03, 1.0 + h, -0.12], [x - s * 0.04, 1.1 + h, -0.12], [x + s * 0.07, 1.17 + h, -0.1]], r: 0.095});
    });
    // 横へふくらむ湯気
    for (const s of [-1, 1]) {
      out.push({pts: [[s * 0.18, 0.86, -0.06], [s * 0.3, 0.88, -0.07], [s * 0.34, 0.97, -0.06], [s * 0.4, 1.02, -0.04]], r: 0.085});
      out.push({pts: [[s * 0.2, 0.74, -0.06], [s * 0.32, 0.7, -0.06], [s * 0.36, 0.78, -0.05], [s * 0.44, 0.8, -0.03]], r: 0.075});
      // 肩まで下りる房
      out.push({pts: [[s * 0.16, 0.8, 0.02], [s * 0.21, 0.66, 0.03], [s * 0.19, 0.55, 0.03], [s * 0.25, 0.46, 0.04]], r: 0.07});
    }
    return out;
  }, []);
  // 頭の後ろの雲のような髪のかたまり
  const puffs = useMemo(() => {
    const out: [number, number, number, number][] = [];
    for (let i = 0; i < 11; i++) { const a = -1.5 + (i / 10) * 3.0; out.push([Math.sin(a) * 0.2, 0.86 + 0.06 * Math.cos(a * 2), -0.08 - Math.cos(a) * 0.08, 0.1 + 0.02 * (i % 3)]); }
    for (let i = 0; i < 6; i++) { const a = -1.2 + (i / 5) * 2.4; out.push([Math.sin(a) * 0.12, 0.98, -0.12, 0.1]); }
    return out;
  }, []);
  return (
    <group position={[position[0], position[1] + bob + jump, position[2]]} rotation={[0, rotY, 0]} scale={scale}>
      {/* 脚とくつ */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.065, 0.22, 0]} rotation={[s * legA, 0, 0]}>
          <mesh position={[0, -0.06, 0]} material={m.skin} castShadow><capsuleGeometry args={[0.033, 0.06, 6, 12]} /></mesh>
          <mesh position={[0, -0.135, 0]} material={m.sock} castShadow><cylinderGeometry args={[0.036, 0.034, 0.07, 16]} /></mesh>
          <mesh position={[0, -0.19, 0.025]} scale={[1, 0.62, 1.45]} material={m.shoe} castShadow><sphereGeometry args={[0.05, 20, 14]} /></mesh>
          <mesh position={[0, -0.17, 0.045]} rotation={[0.3, 0, 0]} material={m.trim}><boxGeometry args={[0.075, 0.012, 0.025]} /></mesh>
        </group>
      ))}
      <group rotation={[lean, 0, 0]} position={[0, 0.22, 0]}>
        <group position={[0, -0.22, 0]}>
          {/* ワンピース：すそが広がる */}
          <mesh position={[0, 0.315, 0]} material={m.dress} castShadow><cylinderGeometry args={[0.105, 0.19, 0.2, 32]} /></mesh>
          <mesh position={[0, 0.215, 0]} material={m.trim} castShadow><cylinderGeometry args={[0.192, 0.196, 0.025, 32]} /></mesh>
          <mesh position={[0, 0.47, 0]} material={m.dress} castShadow><cylinderGeometry args={[0.1, 0.108, 0.13, 28]} /></mesh>
          <mesh position={[0, 0.41, 0]} material={m.trim}><cylinderGeometry args={[0.109, 0.109, 0.018, 28]} /></mesh>
          {/* 胸の土鍋マーク */}
          <group position={[0, 0.47, 0.104]}>
            <mesh scale={[1, 0.6, 0.3]} material={m.trim}><sphereGeometry args={[0.032, 16, 10]} /></mesh>
            <mesh position={[0, 0.02, 0]} scale={[1, 0.5, 0.3]} material={m.trim}><sphereGeometry args={[0.02, 12, 8]} /></mesh>
          </group>
          {/* えり */}
          {[-1, 1].map((s) => <mesh key={s} position={[s * 0.035, 0.535, 0.075]} rotation={[0.9, 0, s * 0.5]} scale={[1, 0.35, 1]} material={m.trim}><sphereGeometry args={[0.045, 16, 10]} /></mesh>)}
          {/* 土鍋ポーチとひも */}
          <mesh position={[0, 0.43, 0]} rotation={[0, 0, 0.75]} material={m.pouch}><torusGeometry args={[0.125, 0.006, 6, 40]} /></mesh>
          <group position={[0.15, 0.3, 0.06]}>
            <mesh scale={[1, 0.8, 1]} material={m.pouch} castShadow><sphereGeometry args={[0.042, 18, 12]} /></mesh>
            <mesh position={[0, 0.03, 0]} scale={[1, 0.4, 1]} material={m.trim}><sphereGeometry args={[0.038, 16, 10]} /></mesh>
          </group>
          <Arm side={-1} dir={aL} m={m} />
          <Arm side={1} dir={aR} m={m} />
          {/* 頭 */}
          <group position={[0, 0.74, 0]} rotation={[headPitch, headYaw, 0]}>
            <mesh material={m.skin} castShadow><sphereGeometry args={[0.165, 40, 30]} /></mesh>
            {/* 後ろ髪 */}
            <mesh position={[0, 0.0, -0.06]} scale={[1.12, 1.08, 1]} material={m.hair} castShadow><sphereGeometry args={[0.17, 32, 24]} /></mesh>
            {/* 顔の横の髪 */}
            {[-1, 1].map((s) => <mesh key={'sh' + s} position={[s * 0.15, -0.02, 0.06]} scale={[0.55, 1.25, 0.7]} material={m.hair} castShadow><sphereGeometry args={[0.07, 18, 14]} /></mesh>)}
            {/* 前髪 */}
            {[-0.08, 0, 0.08].map((x, i) => <mesh key={i} position={[x, 0.1, 0.12]} scale={[1, 0.7, 0.6]} material={m.hair}><sphereGeometry args={[0.055, 16, 12]} /></mesh>)}
            {/* 目 */}
            {[-1, 1].map((s) => (
              <group key={s} position={[s * 0.062, -0.005, 0.148]} rotation={[0, s * 0.32, 0]} scale={[1, eyeH, 1]}>
                <mesh scale={[0.85, 1.15, 0.35]} material={m.eye}><sphereGeometry args={[0.034, 20, 14]} /></mesh>
                <mesh position={[0, -0.01, 0.009]} scale={[0.6, 0.6, 0.2]} material={m.iris}><sphereGeometry args={[0.03, 16, 12]} /></mesh>
                <mesh position={[0.008, 0.014, 0.013]} material={m.white}><sphereGeometry args={[0.009, 10, 8]} /></mesh>
                <mesh position={[-0.009, -0.012, 0.012]} material={m.white}><sphereGeometry args={[0.004, 8, 6]} /></mesh>
              </group>
            ))}
            {face === 'think' ? <mesh position={[0.06, 0.055, 0.15]} rotation={[0, 0.3, 0.2]} material={m.eye}><boxGeometry args={[0.04, 0.006, 0.004]} /></mesh> : null}
            {/* ほお */}
            {[-1, 1].map((s) => <mesh key={s} position={[s * 0.1, -0.045, 0.13]} rotation={[0, s * 0.6, 0]} material={m.blush}><circleGeometry args={[0.024, 20]} /></mesh>)}
            {/* 口（話すと開く） */}
            <mesh position={[0, -0.07, 0.158]} rotation={[0.25, 0, 0]} scale={[1.0, 0.25 + 0.85 * mouthOpen, 0.4]} material={m.mouth}><sphereGeometry args={[0.022, 16, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65]} /></mesh>
            {/* 土鍋の蓋の帽子 */}
            <group position={[0, 0.085, -0.005]} rotation={[-0.12, 0, hatTilt]} scale={1.1}>
              <mesh scale={[1, 0.62, 1]} material={m.hat} castShadow><sphereGeometry args={[0.205, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]} material={m.hatDark} castShadow><torusGeometry args={[0.2, 0.022, 14, 48]} /></mesh>
              <mesh position={[0, 0.135, 0]} material={m.hat} castShadow><cylinderGeometry args={[0.022, 0.03, 0.03, 18]} /></mesh>
              <mesh position={[0, 0.16, 0]} scale={[1, 0.6, 1]} material={m.hatDark} castShadow><sphereGeometry args={[0.04, 18, 12]} /></mesh>
            </group>
          </group>
          {/* 湯気の髪（頭の中心を基準に大きさを変える） */}
          <group position={[0, 0.86, 0]}>
            <group scale={[steamK * 0.88, steamK * 0.88, steamK * 0.88]} position={[0, 0, 0]}>
              <group position={[0, -0.86, 0]}>
                {puffs.map(([x, y, z, r], i) => <mesh key={'p' + i} position={[x, y, z]} material={m.hair} castShadow><sphereGeometry args={[r, 20, 16]} /></mesh>)}
                {wisps.map((w, i) => <Wisp key={i} pts={w.pts} r0={w.r} m={m.hair} wob={t * 2 + i} />)}
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};

/** 腕の向きの便利関数（キャラの向き rotY を考えて、世界座標の目標 → キャラから見た方向） */
export const aimArm = (from: [number, number, number], rotY: number, target: [number, number, number], shoulderY = 0.52, scale = 1, side: 1 | -1 = 1) => {
  const d = new THREE.Vector3(target[0] - from[0], target[1] - (from[1] + shoulderY * scale), target[2] - from[2]);
  d.applyAxisAngle(new THREE.Vector3(0, 1, 0), -rotY);
  d.x -= side * 0.13 * scale;
  return d.normalize();
};
export const ARM = {
  up: (side: 1 | -1, t = 0) => new THREE.Vector3(side * 0.55, 1, 0.1 + 0.05 * Math.sin(t * 6)),
  wave: (side: 1 | -1, t = 0) => new THREE.Vector3(side * (0.45 + 0.35 * Math.sin(t * 9)), 1, 0.25),
  out: (side: 1 | -1) => new THREE.Vector3(side * 1, 0.25, 0.3),
  down: (side: 1 | -1) => new THREE.Vector3(side * 0.25, -1, 0.05),
  chin: () => new THREE.Vector3(-0.35, 0.6, 1),
};
