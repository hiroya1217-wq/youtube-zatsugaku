// 長尺に差し込む 3D カット（横 1920×1080、字幕なし）。props: {kind, duration}
import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {ClipScene, ClipOverlay} from './scenes/bodymyth3d';

export type Clip3DProps = {kind: string; duration: number; composition?: string};
export const Clip3D: React.FC<Clip3DProps> = ({kind, duration}) => {
  const frame = useCurrentFrame(); const {fps, width, height} = useVideoConfig(); const t = frame / fps;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ThreeCanvas width={width} height={height} linear={false} shadows gl={{antialias: true, preserveDrawingBuffer: true}} dpr={1}>
        <ClipScene kind={kind} t={t} dur={duration} />
      </ThreeCanvas>
      <ClipOverlay kind={kind} t={t} dur={duration} />
    </AbsoluteFill>
  );
};
