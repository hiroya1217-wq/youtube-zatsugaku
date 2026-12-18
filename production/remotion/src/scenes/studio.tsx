/** 明るいスタジオの照明（環境光の映り込み＋柔らかい影＋縁取りの光）。3Dキャラ版の場面で共通に使う */
import React, {useMemo, useLayoutEffect} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';

export const Studio: React.FC<{bg?: string; floor?: string; floorY?: number; shadowBox?: number; keyPos?: [number, number, number]}> = ({bg = '#f4e6e2', floor = '#efd9d3', floorY = 0, shadowBox = 4, keyPos = [3, 6, 4]}) => {
  const {gl, scene} = useThree();
  const env = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl); const rt = pm.fromScene(new RoomEnvironment(), 0.04); pm.dispose(); return rt.texture;
  }, [gl]);
  useLayoutEffect(() => {
    scene.environment = env; (scene as any).environmentIntensity = 0.25;
    gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0;
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.VSMShadowMap;
  }, [env, scene, gl]);
  return (
    <>
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[bg, 9, 22]} />
      <hemisphereLight args={['#fff6f0', '#c9a8a0', 0.35]} />
      <directionalLight position={keyPos} intensity={2.4} color="#fff4ea" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-shadowBox} shadow-camera-right={shadowBox} shadow-camera-top={shadowBox} shadow-camera-bottom={-shadowBox}
        shadow-radius={6} shadow-blurSamples={12} shadow-bias={-0.0004} />
      <directionalLight position={[-4, 3, -5]} intensity={1.2} color="#ffd6e6" />
      <directionalLight position={[-3, 2, 5]} intensity={0.5} color="#e8f0ff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floorY, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} /><meshStandardMaterial color={floor} roughness={0.9} />
      </mesh>
    </>
  );
};
