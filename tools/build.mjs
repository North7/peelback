#!/usr/bin/env node
// 把一台車（bus/、plane/…）打包成兩個檔案：
//   public/index.html         網站：網頁很小，程式拆成好幾個小檔放在旁邊的 assets/（首頁一份、每台車一份、three.js 一份），走到哪一頁才下載哪一份；
//                             檔名帶雜湊，內容沒變就用快取。另外留一份沒拆開的 full-雜湊.js，小檔抓不到時才用
//   dist/<name>.html          完整的離線網頁（three.js 包在裡面，直接用瀏覽器開）
//   dist/<name>.artifact.html 給 Claude 頁面發佈用（不含 <html>/<head>/<body>，外層由平台包）
// node tools/build.mjs            全部
// node tools/build.mjs plane      只打包飛機
// esbuild 和 three 借用 teardown 技能的 node_modules，這個專案本身不用 npm install。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEPS = process.env.TEARDOWN_DEPS || path.join(process.env.HOME, '.claude/skills/teardown/node_modules');
const require = createRequire(path.join(DEPS, 'x.js'));
const esbuild = require('esbuild');

const TITLES = {peelback: '剝剝看 Peelback'};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(TITLES);
// 三種打包：
//   chunks：給網站（public/），程式拆開
//   split：程式一整包、資料分開（dist/peelback.html，也是網站的備用整包）。車子的 3D 資料（.bin）和貼圖（.jpg）是網頁旁邊的獨立檔案（assets/名字-雜湊），點進哪台才下載哪台，內容沒變就一直用快取
//   inline：全部包在一個 html 裡，給 Claude 頁面發佈（artifact）和本機工具（hero.mjs 用 file:// 開）
const bundle = (split, chunks = false) =>
  esbuild.build({
    metafile: true,
    splitting: chunks,
    entryPoints: [path.join(ROOT, 'kit/entry.js')],
    bundle: true,
    nodePaths: [DEPS],
    format: 'esm',
    minify: !process.env.DEBUG,
    write: false,
    target: 'es2022',
    legalComments: 'eof', // three.js 的版權聲明要留著（MIT 授權的條件）
    logLevel: 'warning',
    outdir: path.join(ROOT, 'dist'),
    entryNames: 'assets/app-[hash]',
    chunkNames: 'assets/c-[name]-[hash]',
    assetNames: 'assets/[name]-[hash]',
    publicPath: chunks ? '/' : './', // 拆開的程式彼此用絕對路徑找：網站在網域最上層
    loader: split ? {'.bin': 'file', '.jpg': 'file', '.png': 'file', '.webp': 'file'} : {'.bin': 'binary', '.jpg': 'dataurl', '.png': 'dataurl', '.webp': 'dataurl'},
    // CAR_ASSET=asset_toy 之類：換汽車用的車身檔（比較不同版本用）
    plugins: process.env.CAR_ASSET ? [{name: 'car-asset', setup(b) {
      b.onResolve({filter: /^\.\/asset\//}, (a) => a.importer.includes('/car/') ? {path: path.join(ROOT, 'car', process.env.CAR_ASSET, a.path.slice(8))} : undefined);
    }}] : [],
  });
for (const name of names) {
const [resSplit, resInline, resSite] = await Promise.all([bundle(true), bundle(false), bundle(true, true)]);
const jsOf = (res) => res.outputFiles.find((f) => f.path.endsWith('.js')).text.replace(/<\/script/g, '<\\/script');
const js = jsOf(resSplit);
const jsInline = jsOf(resInline);
const isJs = (f) => f.path.endsWith('.js');
const assets = resSplit.outputFiles.filter((f) => !isJs(f));
const chunks = resSite.outputFiles.filter(isJs);

// ---- 每一頁一打開就要的檔案：網頁最上面先把它們一起抓下來（不然要等程式下載完、跑起來，才開始抓 3D 資料） ----
// [3D 資料, 貼圖]。貼圖只在展廳先準備時才抓：直接打開那一頁時，貼圖會和 3D 資料搶網路，反而更慢看到（量過企鵝：慢 0.6 秒）
const FIRST = {
  home: [[], ['kit/img/bus.webp']],
  intro: [['car/sk/model.bin', 'car/sk/inner.bin'], []], // 第一個鏡頭是 Model Y，其他三台等它下載完再抓（intro.js）
  bus: [['bus/sk/bus.bin'], []],
  plane: [['plane/sk/plane.bin'], []],
  car: [['car/sk/model.bin', 'car/sk/inner.bin'], []],
  train: [['train/sk/train.bin'], ['train/sk/tex/THSR_Color_blinn.jpg']],
  penguin: [['penguin/sk/penguin.bin'], ['feather.jpg', 'feather_n.jpg', 'skin.jpg', 'skin_n.jpg', 'card.png'].map((f) => 'penguin/sk/tex/' + f)],
  dino: [['dino/sk/trex.bin'], []],
  ...Object.fromEntries(['bear', 'capy', 'eleph', 'chimp'].map((k) => [k, [[`animal/sk/${k}.bin`], []]])),
};
const CODE = {home: [], intro: ['kit/intro.js', 'car/vehicle.js', 'bus/vehicle.js', 'plane/vehicle.js', 'train/vehicle.js']};
const outs = resSite.metafile.outputs;
const rel = (p) => path.relative(ROOT, path.resolve(p));
const OUT = Object.entries(outs).map(([file, o]) => ({file, o, url: '/' + path.relative(path.join(ROOT, 'dist'), path.resolve(file))}));
const assetUrl = (src) => {
  const hit = OUT.find((x) => !x.file.endsWith('.js') && Object.keys(x.o.inputs).some((i) => rel(i) === src));
  if (!hit) throw new Error('FIRST 裡的檔案沒有被打包進去：' + src);
  return hit.url;
};
const entryOut = OUT.find((x) => x.o.entryPoint && rel(x.o.entryPoint) === 'kit/entry.js');
/** 一份程式連同它馬上要用的其他份 */
const need = (x, got = new Set()) => {
  if (got.has(x.url)) return got;
  got.add(x.url);
  for (const i of x.o.imports) if (i.kind === 'import-statement') need(OUT.find((y) => path.resolve(y.file) === path.resolve(i.path)), got);
  return got;
};
const codeOf = (src) => {
  const hit = OUT.find((x) => x.o.entryPoint && rel(x.o.entryPoint) === src);
  if (!hit) throw new Error('找不到拆開的程式：' + src);
  return [...need(hit)];
};
const PAGES = Object.fromEntries(Object.entries(FIRST).map(([id, [bins, imgs]]) => {
  const src = CODE[id] ?? ['kit/app.js', `${['bear', 'capy', 'eleph', 'chimp'].includes(id) ? 'animal' : id}/vehicle.js`];
  return [id, [[...new Set([...need(entryOut), ...src.flatMap(codeOf)])], bins.map(assetUrl), imgs.map(assetUrl)]];
}));
const css = fs.readFileSync(path.join(ROOT, 'kit/style.css'), 'utf8');
const TITLE = TITLES[name];
const {FAVICON} = await import('../kit/logo.js');
const {LOADER} = await import('../kit/loader.js');
const {MODELS, LICENSES, CHANGED, UNOFFICIAL, ext} = await import('../kit/credits.js');
// 網頁一打開就先照存著的日夜設定上色、放載入的輪子（程式還在下載時不要一片空白，也不要先白後黑閃一下）
// 分享到 LINE、Facebook、iMessage 的預覽：標題、一句話、預覽圖（public/og.png，用 tools/og.mjs 產生）。
// 沒有這些時 LINE 會抓頁面上第一段字，抓到的是載入畫面的「0%」。#intro 和首頁是同一頁，# 後面不會送到伺服器，兩個網址都吃這一份。
// 不寫 og:url：寫了的話 LINE、Facebook 會把加了 ?v=2 的網址也導回首頁那份舊的快取
const SITE = 'https://peelback.aronlab.dev/';
const DESC = '公車、飛機、汽車、高鐵、企鵝、恐龍、北極熊、卡皮巴拉、大象、黑猩猩，照真實的尺寸做成 3D。點一下一層一層拆開，看看裡面有什麼；零件名字有中文、英文和注音。';
const OG_V = fs.existsSync(path.join(ROOT, 'public/og.png')) ? fs.statSync(path.join(ROOT, 'public/og.png')).mtimeMs.toFixed(0).slice(-8) : '1';
const SHARE = [
  `<meta name="description" content="${DESC}">`,
  `<meta property="og:type" content="website">`,
  `<meta property="og:site_name" content="Aron Lab">`,
  `<meta property="og:title" content="剝剝看 Peelback：把真的交通工具，一層一層剝開">`,
  `<meta property="og:description" content="${DESC}">`,
  `<meta property="og:image" content="${SITE}og.png?v=${OG_V}">`,
  `<meta property="og:image:width" content="1200">`,
  `<meta property="og:image:height" content="630">`,
  `<meta property="og:locale" content="zh_TW">`,
  `<meta name="twitter:card" content="summary_large_image">`,
  `<meta name="twitter:image" content="${SITE}og.png?v=${OG_V}">`,
].join('\n');
const BOOT_THEME = `<script>try{document.documentElement.dataset.theme=localStorage.getItem('peelback.theme')==='dark'?'dark':'light'}catch(e){}</script>`;
const ICONLINK = `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(FAVICON)}"><meta name="theme-color" content="#070808">`;
const FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@500;600;700;800&family=JetBrains+Mono:wght@500&family=Noto+Sans+TC:wght@400;500;700;800&display=swap">';

// 網頁最上面的小程式：看網址是哪一頁，把那一頁的程式、3D 資料、貼圖一起先抓（kit/entry.js 換頁、在展廳停一下時也用同一個）。
// 網址清單把重複的檔名編號，省一點大小。單檔版沒有這一段
const FILES = [...new Set(Object.values(PAGES).flat(2))];
const WARM = `<script>(()=>{const F=${JSON.stringify(FILES)},P=${JSON.stringify(Object.fromEntries(Object.entries(PAGES).map(([k, v]) => [k, v.map((l) => l.map((u) => FILES.indexOf(u)))])))},had={};
let full=0,seen=1;try{full=sessionStorage.getItem('peelback.full');seen=localStorage.getItem('peelback.intro')==='1'}catch(e){}
window.__pbIsFull=!!full;
window.__pbWarm=(id,all)=>{const p=P[id];if(!p||full)return;p.forEach((l,k)=>l.forEach((i)=>{if(had[i]||(k===2&&!all&&id!=='home'))return;had[i]=1;const e=document.createElement('link');if(k===0)e.rel='modulepreload';else{e.rel='preload';e.as=k===1?'fetch':'image';if(k===1||!/webp$/.test(F[i]))e.crossOrigin='anonymous'}e.href=F[i];document.head.append(e)}))};
window.__pbFull=()=>{if(full)return false;try{sessionStorage.setItem('peelback.full','1')}catch(e){return false}location.reload();return true};
const h=location.hash.slice(1);__pbWarm(h==='animal'?'bear':P[h]?h:seen?'home':'intro')})()</script>`;
// 剛部署的那幾秒檔案可能還沒到齊、還被快取住壞的：拆開的那幾份抓不到就重新整理、改用整包；整包再抓不到，換一個網址（加 ?r=）再試，和 kit/load.js 同一招
const boot = (src, whole) => `const go = (u, w) => import(u).catch((e) => {
  if (!w.length) { console.error(e); document.querySelector('.loading')?.replaceChildren(Object.assign(document.createElement('p'), {className: 'load-err', textContent: '載入失敗，請檢查網路後重新整理。'})); return; }
  setTimeout(() => go('${whole}?r=' + Date.now().toString(36), w.slice(1)), w[0]);
});
if (window.__pbIsFull) go('${whole}', [300, 1500, 4000]);
else import('${src}').catch((e) => { if (!window.__pbFull()) go('${whole}', [300, 1500, 4000]); });`;
const page = (js, head = '') => `<title>${TITLE}</title>
${ICONLINK}
${SHARE}
${BOOT_THEME}${head}
<meta name="claude:viewport-fit-sides" content="cover">
${FONTS}
<style>
${css}
</style>
<div id="app">${LOADER()}</div>
<script type="module">
${js}
</script>
`;
const wrap = (inner) => `<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<meta name="apple-mobile-web-app-capable" content="yes">
${inner.replace('<div id="app">', '</head>\n<body>\n<div id="app">')}</body>
</html>
`;
const full = wrap(page(js));
const fullName = `full-${crypto.createHash('sha256').update(js).digest('hex').slice(0, 8)}.js`;
const site = wrap(page(boot(entryOut.url, `/assets/${fullName}`), '\n' + WARM));
fs.mkdirSync(path.join(ROOT, 'dist/assets'), {recursive: true});
const tag = process.env.CAR_ASSET ? '.' + process.env.CAR_ASSET : '';
fs.writeFileSync(path.join(ROOT, `dist/${name}${tag}.html`), full);
fs.writeFileSync(path.join(ROOT, `dist/${name}${tag}.inline.html`), wrap(page(jsInline)));
fs.writeFileSync(path.join(ROOT, `dist/${name}${tag}.artifact.html`), page(jsInline));
// 網站：public/index.html＋public/assets/（舊的、這次沒用到的檔案刪掉）
const keep = new Set([...[...assets, ...chunks].map((f) => path.basename(f.path)), fullName]);
for (const dir of ['dist/assets', 'public/assets']) {
  fs.mkdirSync(path.join(ROOT, dir), {recursive: true});
  for (const f of fs.readdirSync(path.join(ROOT, dir))) if (!keep.has(f)) fs.rmSync(path.join(ROOT, dir, f));
  for (const f of assets) fs.writeFileSync(path.join(ROOT, dir, path.basename(f.path)), f.contents);
}
if (!tag) {
  fs.writeFileSync(path.join(ROOT, 'public/assets', fullName), js);
  for (const f of chunks) fs.writeFileSync(path.join(ROOT, 'public/assets', path.basename(f.path)), f.contents);
  fs.writeFileSync(path.join(ROOT, 'public/index.html'), site);
}
// 來源與授權（https://peelback.aronlab.dev/credits）：借用的模型、程式庫的授權全文，名單在 kit/credits.js
{
  const both = ([zh, en]) => `<p>${zh}<br><span lang="en">${en}</span></p>`;
  const NAMES = {plane: ['飛機 A350-1000', 'Airplane'], car: ['汽車 Model Y', 'Car'], train: ['高鐵 700T', 'High-speed train']};
  const mit = fs.readFileSync(path.join(DEPS, 'three/LICENSE'), 'utf8').trim();
  const fflate = fs.readFileSync(path.join(DEPS, 'three/examples/jsm/libs/fflate.module.js'), 'utf8').match(/^\/\*![\s\S]*?\*\//)[0];
  const credits = wrap(`<title>來源與授權・${TITLE}</title>
${ICONLINK}
${BOOT_THEME}
${FONTS}
<style>
:root { --bg: #f3f1ec; --ink: #1a1b1d; --muted: #66625a; --line: #d9d4c9; }
[data-theme="dark"] { --bg: #0d1010; --ink: #eceded; --muted: #9a9d9d; --line: #2a2e2e; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 400 16px/1.8 "Inter Tight", "Noto Sans TC", sans-serif; }
main { max-width: 680px; margin: 0 auto; padding: 40px 22px 80px; }
h1 { font-size: 30px; line-height: 1.3; margin: 28px 0 8px; } h2 { font-size: 18px; margin: 40px 0 8px; padding-top: 20px; border-top: 1px solid var(--line); }
h1 span, h2 span { font-weight: 500; color: var(--muted); margin-left: 6px; } p { margin: 8px 0; } p span, .by { color: var(--muted); }
ul { list-style: none; margin: 0; padding: 0; } li { margin: 12px 0; overflow-wrap: anywhere; }
a { color: inherit; text-underline-offset: 3px; } pre { white-space: pre-wrap; overflow-wrap: anywhere; font: 500 12px/1.7 "JetBrains Mono", monospace; color: var(--muted); }
</style>
<div id="app"><main>
<a href="./">剝剝看 Peelback</a>
<h1>來源與授權 <span lang="en">Credits and licenses</span></h1>
${both(UNOFFICIAL)}
${Object.entries(MODELS).map(([id, list]) => `<h2>${NAMES[id][0]} <span lang="en">${NAMES[id][1]}</span></h2><ul>${list.map((x) => `<li>${ext(x.url, x.title)}<br><span class="by">${ext(x.authorUrl, x.author)}・Sketchfab・${ext(LICENSES[x.lic][1], LICENSES[x.lic][0])}</span></li>`).join('')}</ul>`).join('\n')}
${both(CHANGED)}
${both(['CC BY-NC 的模型只能用在非商業的地方。', 'Models under CC BY-NC may be used for non-commercial purposes only.'])}
<h2>飛機塗裝 <span lang="en">Airplane livery</span></h2>
${both(['「空山金」是藝術家空山基和星宇航空合作的設計，這裡照實機照片重畫。', 'Airsorayama Gold was designed by artist Hajime Sorayama with STARLUX; it is redrawn here from photos.'])}
<h2>自己做的 <span lang="en">Made for this site</span></h2>
${both(['公車的外殼和座椅、六種企鵝、六種恐龍、北極熊、卡皮巴拉、非洲象、黑猩猩、音效，以及其他用程式畫的零件，都是 Aron 做的。', 'The bus body and seats, the six penguins, the six dinosaurs, the polar bear, capybara, African elephant and chimpanzee, the sounds and all other generated parts are by Aron.'])}
<h2>程式庫 <span lang="en">Software</span></h2>
<p>three.js</p><pre>${mit}</pre>
<p>fflate</p><pre>${fflate.replace(/</g, '&lt;')}</pre>
</main></div>
`);
  fs.writeFileSync(path.join(ROOT, 'public/credits.html'), credits);
}
const kb = (n) => (n / 1024).toFixed(0) + ' KB';
console.log(`dist/${name}.html ${kb(full.length)} + assets ${assets.length} files ${kb(assets.reduce((a, f) => a + f.contents.length, 0))}；inline ${kb(jsInline.length)}`);
for (const id in PAGES) console.log(`  ${id.padEnd(8)}程式 ${kb(PAGES[id][0].reduce((a, u) => a + fs.statSync(path.join(ROOT, 'public', u)).size, 0))}（${PAGES[id][0].length} 份）`);
}
