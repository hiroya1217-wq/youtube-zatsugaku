/** 3D場面の共通部品：カメラ（時間の関数）、星空、3D座標→画面座標の変換、なめらかな補間 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';

export * from './math';
import {Pose, W, H} from './math';

export const CameraRig: React.FC<{pose: Pose}> = ({pose}) => {
  const {camera} = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  cam.fov = pose.fov; cam.near = 0.05; cam.far = 40000; cam.aspect = W / H;
  cam.position.set(...pose.pos); cam.lookAt(new THREE.Vector3(...pose.target)); cam.updateProjectionMatrix();
  return null;
};

/** 乱数の種を固定した星空（毎フレーム同じ並び） */
export const Stars: React.FC<{n?: number; opacity?: number; center?: [number, number, number]}> = ({n = 2500, opacity = 1, center = [0, 0, 0]}) => {
  const geo = useMemo(() => {
    let s = 12345; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = 900, q = Math.sqrt(1 - u * u);
      pos.set([r * q * Math.cos(a), r * u, r * q * Math.sin(a)], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); return g;
  }, [n]);
  return <points geometry={geo} position={center}><pointsMaterial color="#ffffff" size={2.2} sizeAttenuation={false} transparent opacity={opacity} depthWrite={false} /></points>;
};
