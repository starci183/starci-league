// Builds the Cocos client for the web without opening the editor: syncs shared code and art, then runs Cocos Creator's
// command-line build (web-desktop) into cocos/build/web-desktop. Set COCOS_CREATOR to the editor's exe when it is not in
// the default Dashboard location. Creator exits with 36 when the build succeeded.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const creator = process.env.COCOS_CREATOR ?? 'C:/ProgramData/cocos/editors/Creator/3.8.8/CocosCreator.exe';
if (!existsSync(creator)) {
  console.error(`build-cocos: Cocos Creator not found at ${creator} (set COCOS_CREATOR)`);
  process.exit(1);
}
execFileSync(process.execPath, [join(ROOT, 'scripts/sync-cocos.mjs')], { stdio: 'inherit' });
const debug = process.argv.includes('--debug');
// CDN clients may cache scripts across releases. Let Creator version the bundle,
// settings and resources together so the page never selects an older scene.
const run = spawnSync(creator, ['--project', join(ROOT, 'cocos'), '--build', `platform=web-desktop;md5Cache=true;debug=${debug}`], { stdio: process.env.CI ? 'inherit' : 'ignore' });
if (run.status !== 36 && run.status !== 0) {
  console.error(`build-cocos: Cocos Creator exited with ${run.status}`);
  process.exit(1);
}
// The default web-desktop page frames a 1280×960 canvas between a title and a footer: make the game fill the window.
const page = join(ROOT, 'cocos/build/web-desktop/index.html');
const html = readFileSync(page, 'utf8')
  .replace(/<h1 class="header">[^<]*<\/h1>/, '')
  .replace(/<p class="footer">[\s\S]*?<\/p>/, '')
  .replace(/<div id="GameDiv"[^>]*>/, '<div id="GameDiv" cc_exact_fit_screen="true" style="width: 100vw; height: 100vh;">')
  .replace('</head>', '<style>html,body{margin:0;padding:0;background:#0e1220;overflow:hidden}#GameDiv{border:0;border-radius:0;box-shadow:none}</style></head>');
writeFileSync(page, html);
console.log('build-cocos: cocos/build/web-desktop ready (serve it, e.g. npx http-server cocos/build/web-desktop -p 7457)');
