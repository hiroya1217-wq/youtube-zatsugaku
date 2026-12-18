/** なべちゃんこ3Dの見た目確認用（静止画で表情・ポーズを並べる） */
import React from 'react';
import {Cues} from './index';
import {CameraRig} from './common';
import {Studio} from './studio';
import {Nabechanko, ARM} from './nabe3d';
export const Scene: React.FC<{t: number; cues: Cues}> = ({t}) => {
  const k = Math.floor(t);   // 1秒ごとにポーズを変える
  const poses: any[] = [
    {face: 'normal', armR: ARM.wave(1, t)}, {face: 'surprise', armL: ARM.up(-1, t), armR: ARM.up(1, t)}, {face: 'joy', armL: ARM.up(-1), armR: ARM.up(1)},
    {face: 'think', armR: ARM.chin()}, {face: 'normal', walk: 1, walkPhase: t * 8}, {face: 'trouble'},
  ];
  const p = poses[k % poses.length];
  const yaw = k >= 6 ? (t - 6) * 1.2 : 0.35;
  return (
    <>
      <Studio />
      <CameraRig pose={{pos: [0, 0.75, 2.6], target: [0, 0.6, 0], fov: 34}} />
      <Nabechanko rotY={yaw} t={t} {...p} />
    </>
  );
};
