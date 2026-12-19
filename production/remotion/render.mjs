// 使い方: node render.mjs <props.json> <出力.mp4>            … 無音の動画を書き出す（音声は Python 側で重ねる）。環境変数 FRAMES=100-399 で一部のフレームだけ
//        node render.mjs <props.json> <出力フォルダ> --stills 1.0,5.5  … 指定秒の静止画（JPEG）だけ書き出して確認する
// ブラウザはサンドボックスに入っている Playwright の headless shell を使う（REMOTION_CHROME で変更可）。WebGL はソフトウェア描画（swangle）。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';

const here = path.dirname(fileURLToPath(import.meta.url));
const [propsPath, out, flag, list] = process.argv.slice(2);
const inputProps = JSON.parse(fs.readFileSync(propsPath, 'utf8'));
const chrome = process.env.REMOTION_CHROME || '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const common = {browserExecutable: chrome, chromiumOptions: {gl: 'swangle'}, timeoutInMilliseconds: 120000, logLevel: 'warn'};

const serveUrl = await bundle({entryPoint: path.join(here, 'src/index.ts'), publicDir: path.join(here, 'public')});
const composition = await selectComposition({serveUrl, id: inputProps.composition || 'Short3D', inputProps, ...common});

if (flag === '--stills') {
  fs.mkdirSync(out, {recursive: true});
  for (const s of list.split(',')) {
    const frame = Math.min(composition.durationInFrames - 1, Math.round(parseFloat(s) * composition.fps));
    await renderStill({composition, serveUrl, inputProps, frame, output: path.join(out, `still_${s}.jpg`), imageFormat: 'jpeg', jpegQuality: 85, ...common});
    console.log('still', s);
  }
} else {
  let last = -1;
  await renderMedia({
    composition, serveUrl, inputProps, codec: 'h264', outputLocation: out, muted: true, crf: 18,
    ...(process.env.FRAMES ? {frameRange: process.env.FRAMES.split('-').map(Number)} : {}),
    imageFormat: 'jpeg', jpegQuality: 90, concurrency: Number(process.env.REMOTION_CONCURRENCY || 2), ...common,
    offthreadVideoCacheSizeInBytes: 384 * 1024 * 1024, offthreadVideoThreads: 1,
    onProgress: ({progress}) => { const p = Math.floor(progress * 10); if (p !== last) { last = p; console.log(`render ${p * 10}%`); } },
  });
}
