import React from 'react';
import * as moon30 from './moon30';
import * as spotlight from './spotlight';
import * as truth from './truth';
import * as truth3d from './truth3d';
import * as exposure from './exposure';
import * as sun109 from './sun109';
import * as tongue3d from './tongue3d';
import * as nabetest from './nabetest';
import * as tongue3dv2 from './tongue3dv2';
import * as likinggap from './likinggap';
import * as acne from './acne';
/** 場面ごとの時間の目印：台本の行（vis）→ その行の開始・終了秒 */
export type Cues = Record<string, {t0: number; t1: number}>;
export type SceneProps = {t: number; cues: Cues; amp?: number[]; debug?: Record<string, boolean>};
export type SceneDef = {Scene: React.FC<SceneProps>; Overlay?: React.FC<SceneProps>};
/** 新しい3D場面はここに登録する（scene: "moon30" のように props で選ぶ） */
export const SCENES: Record<string, SceneDef> = {
  moon30: {Scene: moon30.Scene, Overlay: moon30.Overlay},
  spotlight: {Scene: spotlight.Scene, Overlay: spotlight.Overlay},
  truth: {Scene: truth.Scene, Overlay: truth.Overlay},
  truth3d: {Scene: truth3d.Scene, Overlay: truth3d.Overlay},
  exposure: {Scene: exposure.Scene, Overlay: exposure.Overlay},
  sun109: {Scene: sun109.Scene, Overlay: sun109.Overlay},
  tongue3d: {Scene: tongue3d.Scene, Overlay: tongue3d.Overlay},
  nabetest: {Scene: nabetest.Scene},
  tongue3dv2: {Scene: tongue3dv2.Scene, Overlay: tongue3dv2.Overlay},
  likinggap: {Scene: likinggap.Scene, Overlay: likinggap.Overlay},
  acne: {Scene: acne.Scene, Overlay: acne.Overlay},
};
