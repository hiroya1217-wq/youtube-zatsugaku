// 1回のバンドルで、複数の Clip3D の静止画を書き出す（確認用）。
// node stills_multi.mjs <出力フォルダ> kind:dur:t1,t2,... [kind:dur:t...]
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
const here = path.dirname(fileURLToPath(import.meta.url));
const [out, ...specs] = process.argv.slice(2);
const chrome = process.env.REMOTION_CHROME || '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const common = {browserExecutable: chrome, chromiumOptions: {gl: 'swangle'}, timeoutInMilliseconds: 120000, logLevel: 'warn'};
const serveUrl = await bundle({entryPoint: path.join(here, 'src/index.ts'), publicDir: path.join(here, 'public')});
fs.mkdirSync(out, {recursive: true});
for (const sp of specs) {
  const [kind, dur, ts] = sp.split(':'); const extra = process.env.PROPS ? JSON.parse(process.env.PROPS) : {};
  const inputProps = {composition: process.env.COMP || 'Clip3D', kind, duration: parseFloat(dur), ...extra};
  const composition = await selectComposition({serveUrl, id: inputProps.composition, inputProps, ...common});
  for (const s of ts.split(',')) {
    const frame = Math.min(composition.durationInFrames - 1, Math.round(parseFloat(s) * composition.fps));
    await renderStill({composition, serveUrl, inputProps, frame, output: path.join(out, `${kind}_${s}.jpg`), imageFormat: 'jpeg', jpegQuality: 85, ...common});
    console.log('still', kind, s);
  }
}
