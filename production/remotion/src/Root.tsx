import React from 'react';
import {Composition} from 'remotion';
import {Short3D, Short3DProps} from './Short3D';
import {Clip3D, Clip3DProps} from './Clip3D';
import {LongV2, LongV2Props} from './LongV2';

const sample: Short3DProps = {
  scene: 'moon30', duration: 10, series: '3Dで見る宇宙のスケール', credit: '', lines: [], mascot: [], telops: [], notes: [],
};
export const Root: React.FC = () => (<>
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
  <Composition id="Clip3D" component={Clip3D as any} width={1920} height={1080} fps={30} durationInFrames={300} defaultProps={{kind: 'brain', duration: 8} as Clip3DProps}
    calculateMetadata={({props}) => ({durationInFrames: Math.ceil((props as Clip3DProps).duration * 30)})} />
  <Composition id="LongV2" component={LongV2 as any} width={1920} height={1080} fps={30} durationInFrames={300} defaultProps={{plan: {total: 10, bases: [], subs: [], cards: [], chapters: [], stamps: [], asks: [], marks: [], notes: [], teasers: []}, duration: 10} as LongV2Props}
    calculateMetadata={({props}) => ({durationInFrames: Math.ceil((props as LongV2Props).duration * 30)})} />
</>);
