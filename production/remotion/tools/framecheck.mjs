// 3D場面の自動チェック： node tools/framecheck.mjs <scene名> <props.json>
//  - 顔・帽子の上・手が画面の端やシリーズ名の帯で切れていないか（キャラが画面に入っているとき）
//  - 寄りで「すねで切れる」構図になっていないか（足が画面外なのに、ひざが画面内）
//  - 顔が字幕の帯（y 1130〜1320）に隠れていないか
//  - 1ショットが 3.6 秒より長くないか（約3秒ごとに画を変える）
//  - 同じショットの中で、キャラの位置・向き・首・腕が跳んでいないか
// 場面ファイル側に、React を使わない `<scene>_state.ts`（state(t, cues, amp) と keyPoints(char) を export）が必要。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {build} from 'esbuild';
const here = path.dirname(fileURLToPath(import.meta.url));
const [scene, propsPath] = process.argv.slice(2);
const out = path.join('/tmp', `framecheck_${scene}.mjs`);
await build({stdin: {contents: `export * from './src/scenes/${scene}_state'; export {project} from './src/scenes/math';`, resolveDir: path.join(here, '..'), loader: 'ts'},
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error'});
const M = await import(pathToFileURL(out).href + `?v=${Date.now()}`);
const p = JSON.parse(fs.readFileSync(propsPath, 'utf8'));
const cues = {}; for (const l of p.lines) if (!cues[l.vis]) cues[l.vis] = {t0: l.t0, t1: l.t1};
const FPS = 30, nf = Math.ceil(p.duration * FPS);
const issues = new Map(); const note = (k, t) => { const a = issues.get(k) ?? []; a.push(t); issues.set(k, a); };
let prev = null; let shotStart = 0; const shots = [];
for (let f = 0; f < nf; f++) {
  const t = f / FPS; const s = M.state(t, cues, p.amp);
  const key = (s.set ?? '') + ':' + s.shot;
  if (!prev || prev.key !== key) { if (prev) shots.push({key: prev.key, t0: shotStart, t1: t}); shotStart = t; }
  for (const ch of (s.shot === 'dive' ? [] : s.chars)) { // 頭の中へ入るショットは対象外
    const k = M.keyPoints(ch); const P = (v) => M.project(s.cam, v);
    const face = P(k.face); if (!face || face.x < 0 || face.x > 1080 || face.y < 0 || face.y > 1920) continue;
    for (const [nm, v] of [['顔', k.face], ['帽子・頭の上', k.top], ['左手', k.handL], ['右手', k.handR]]) {
      const q = P(v); if (!q) continue;
      if (q.x < 45 || q.x > 1035 || q.y < 200 || q.y > 1880) note(`${ch.id} の${nm}が画面の端で切れる`, t);
    }
    if (face.y > 1130 && face.y < 1320) note(`${ch.id} の顔が字幕の帯に重なる`, t);
    // 実演の場面でキャラが小さすぎないか（顔の大きさ＝顔の中心から頭の上までの高さで見る）
    const tp = P(k.top); if (tp && Math.abs(face.y - tp.y) < 90 && !/^(orbit|wide|mwide|mside|obs1|loop|leak)/.test(s.shot)) note(`${ch.id} が小さい（顔が読みにくい）`, t);
    const ft = P(k.feet), kn = P(k.knee);
    if (ft && kn && ft.y > 1920 && kn.y < 1900) note(`${ch.id} がすねのあたりで切れる（ひざは見えて足が画面外）`, t);
  }
  if (prev && prev.key === key) {
    for (const ch of s.chars) {
      const o = prev.s.chars.find((c) => c.id === ch.id); if (!o) continue;
      const d = Math.hypot(ch.pos[0] - o.pos[0], ch.pos[1] - o.pos[1], ch.pos[2] - o.pos[2]);
      if (d > 0.08) note(`${ch.id} の位置が跳ぶ`, t);
      if (Math.abs(ch.rotY - o.rotY) > 0.2) note(`${ch.id} の向きが跳ぶ`, t);
      if (Math.abs(ch.headPitch - o.headPitch) > 0.2 || Math.abs(ch.headYaw - o.headYaw) > 0.2) note(`${ch.id} の首が跳ぶ`, t);
      for (const side of ['armL', 'armR']) {
        const A = ch[side] ?? M.NAT(side === 'armL' ? -1 : 1), B = o[side] ?? M.NAT(side === 'armL' ? -1 : 1);
        if (A.clone().normalize().angleTo(B.clone().normalize()) > 0.6) note(`${ch.id} の${side === 'armL' ? '左腕' : '右腕'}が跳ぶ`, t);
      }
    }
  }
  prev = {key, s};
}
shots.push({key: prev.key, t0: shotStart, t1: p.duration});
const fmt = (x) => x.toFixed(2);
const ranges = (ts) => { const r = []; let a = ts[0], b = ts[0]; for (const x of ts.slice(1)) { if (x - b > 0.05) { r.push([a, b]); a = x; } b = x; } r.push([a, b]); return r.map(([u, v]) => u === v ? fmt(u) : `${fmt(u)}〜${fmt(v)}`).join(', '); };
console.log(`ショット ${shots.length} 本（平均 ${(p.duration / shots.length).toFixed(1)} 秒）`);
for (const sh of shots) if (sh.t1 - sh.t0 > 3.6) console.log(`  長いショット: ${sh.key} ${fmt(sh.t0)}〜${fmt(sh.t1)}（${(sh.t1 - sh.t0).toFixed(1)}秒）`);
if (!issues.size) console.log('枠・跳びの問題なし');
for (const [k, ts] of issues) console.log(`  ${k}: ${ranges(ts)}`);
