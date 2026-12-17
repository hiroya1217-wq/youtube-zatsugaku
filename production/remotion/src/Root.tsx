import React from 'react';
import {Composition} from 'remotion';
import {Short3D, Short3DProps} from './Short3D';

const sample: Short3DProps = {
  scene: 'moon30', duration: 10, series: '3Dで見る宇宙のスケール', credit: '', lines: [], mascot: [], telops: [], notes: [],
};
export const Root: React.FC = () => (
  <Composition
    id="Short3D"
    component={Short3D as any}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={300}
    defaultProps={sample}
    calculateMetadata={({props}) => ({durationInFrames: Math.ceil((props as Short3DProps).duration * 30)})}
  />
);
