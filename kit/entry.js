// 剝剝看（Peelback）：入口是展廳（#），走進一台車是 #bus、#plane、#car、#train、#penguin、#dino、#bear、#capy、#eleph、#chimp，介紹片是 #intro。
// 第一次來（還沒看過介紹）先到 #intro，看完或按「進展廳」「跳過」回展廳；展廳左上角可以再看一次。
// 要加新的一台：在 CATALOG 加一筆（cat 選交通工具或動物）、在 LOAD 加它的程式，tools/build.mjs 的 FIRST 加它一打開就要的檔案。
// 每一頁的程式（three.js、那一台車、介紹片）點進去才下載；首頁只有這個檔和展廳。
import {startHome} from './home.js';
import {applyLang, getLang} from './i18n.js';
import {applyThemeAttr} from './ui.js';
import {LOADER, progress} from './loader.js';
import {BUS_ICON, PLANE_ICON, CAR_ICON, TRAIN_ICON, PENGUIN_ICON, DINO_ICON, ANIMAL_ICONS} from './icons.js';
import IMG_BUS from './img/bus.webp';
import IMG_PLANE from './img/plane.webp';
import IMG_CAR from './img/car.webp';
import IMG_TRAIN from './img/train.webp';
import IMG_PENGUIN from './img/penguin.webp';
import IMG_DINO from './img/dino.webp';
import IMG_BEAR from './img/bear.webp';
import IMG_CAPY from './img/capy.webp';
import IMG_ELEPH from './img/eleph.webp';
import IMG_CHIMP from './img/chimp.webp';

const pick = (m) => m.default;
const LOAD = {
  bus: () => import('../bus/vehicle.js').then(pick),
  plane: () => import('../plane/vehicle.js').then(pick),
  car: () => import('../car/vehicle.js').then(pick),
  train: () => import('../train/vehicle.js').then(pick),
  penguin: () => import('../penguin/vehicle.js').then(pick),
  dino: () => import('../dino/vehicle.js').then(pick),
};
for (const id of ['bear', 'capy', 'eleph', 'chimp']) LOAD[id] = () => import('../animal/vehicle.js').then((m) => m.default[id]);
// 先把某一頁要用的檔案抓起來（程式、3D 資料一起抓，不用排隊）。網址表和這個函式是 tools/build.mjs 放在網頁最上面的；單檔版沒有，什麼都不做
const warm = (id, all) => window.__pbWarm?.(id, all);
// 程式抓不到（剛部署檔案還沒到齊、或開著舊的網頁時網站更新了）：重新整理一次，改用沒有拆開的整包
const code = (p) =>
  p.catch((e) => {
    if (window.__pbFull?.()) return new Promise(() => {});
    throw e;
  });
const MOVED = {animal: 'bear'}; // 以前四種動物在同一頁 #animal
// 分類只分大類（交通工具、動物），不要一台一類；之後的船、直升機也放交通工具
const CATS = [
  {id: 'all'},
  {id: 'vehicle', name: ['交通工具', 'Vehicles']},
  {id: 'animal', name: ['動物', 'Animals']},
];
// layers、parts：這一頁有幾層、幾個零件。首頁不下載車子的程式，所以寫在這裡；走進那一頁時會核對（和 LAYERS、PARTS 對不上會在 console 報錯）
const CATALOG = [
  {id: 'bus', cat: 'vehicle', no: '01', brand: ['台北客運', 'Taipei Bus'], name: ['低地板公車', 'Low-floor bus'], img: IMG_BUS, icon: BUS_ICON, layers: 4, parts: 35},
  {id: 'plane', cat: 'vehicle', no: '02', brand: ['星宇航空', 'STARLUX'], name: ['A350-1000', 'A350-1000'], img: IMG_PLANE, icon: PLANE_ICON, layers: 5, parts: 35},
  {id: 'car', cat: 'vehicle', no: '03', brand: ['特斯拉', 'Tesla'], name: ['Model Y', 'Model Y'], img: IMG_CAR, icon: CAR_ICON, layers: 4, parts: 27},
  {id: 'train', cat: 'vehicle', no: '04', brand: ['台灣高鐵', 'Taiwan High Speed Rail'], name: ['700T', '700T'], img: IMG_TRAIN, icon: TRAIN_ICON, layers: 4, parts: 21},
  {id: 'penguin', cat: 'animal', no: '05', brand: ['六種', 'Six kinds'], name: ['企鵝', 'Penguins'], img: IMG_PENGUIN, unit: ['個部位', 'body parts'], icon: PENGUIN_ICON, layers: 5, parts: 36},
  {id: 'dino', cat: 'animal', no: '06', brand: ['六種', 'Six kinds'], name: ['恐龍', 'Dinosaurs'], img: IMG_DINO, unit: ['個部位', 'body parts'], icon: DINO_ICON, layers: 4, parts: 46},
  {id: 'bear', cat: 'animal', no: '07', brand: ['北極', 'The Arctic'], name: ['北極熊', 'Polar bear'], img: IMG_BEAR, unit: ['個部位', 'body parts'], icon: ANIMAL_ICONS.bear, layers: 4, parts: 40},
  {id: 'capy', cat: 'animal', no: '08', brand: ['南美洲', 'South America'], name: ['卡皮巴拉', 'Capybara'], img: IMG_CAPY, unit: ['個部位', 'body parts'], icon: ANIMAL_ICONS.capy, layers: 4, parts: 38},
  {id: 'eleph', cat: 'animal', no: '09', brand: ['非洲草原', 'African savanna'], name: ['非洲象', 'African elephant'], img: IMG_ELEPH, unit: ['個部位', 'body parts'], icon: ANIMAL_ICONS.eleph, layers: 4, parts: 43},
  {id: 'chimp', cat: 'animal', no: '10', brand: ['非洲森林', 'African forest'], name: ['黑猩猩', 'Chimpanzee'], img: IMG_CHIMP, unit: ['個部位', 'body parts'], icon: ANIMAL_ICONS.chimp, layers: 4, parts: 38},
];

applyLang();
applyThemeAttr();
const INTRO_KEY = 'peelback.intro';
const seenIntro = () => {
  try {
    return localStorage.getItem(INTRO_KEY) === '1';
  } catch {
    return true;
  }
};
const markIntro = () => {
  try {
    localStorage.setItem(INTRO_KEY, '1');
  } catch {}
};
let current = null;
let currentId = null;
let lastId = null;
let routeN = 0;
async function route() {
  const id = location.hash.slice(1);
  if (MOVED[id]) return void location.replace('#' + MOVED[id]);
  // 第一次打開網站（直接開首頁、還沒看過介紹）：先看介紹
  if (!id && !current && !seenIntro()) return void location.replace('#intro');
  const want = id === 'intro' ? 'intro' : LOAD[id] ? id : 'home';
  if (want === currentId) return;
  const n = ++routeN;
  current?.dispose();
  current = null;
  currentId = want;
  warm(want);
  if (want === 'home') {
    current = startHome({cats: CATS, items: CATALOG, lastId, onOpen: (v) => (location.hash = v), onDwell: (v) => warm(v, true)});
  } else if (want === 'intro') {
    // 介紹片：四台都要下載、建好才開始播（介紹自己會先轉載入的輪子）
    markIntro();
    const app = document.getElementById('app');
    if (!app.querySelector('.loading')) app.innerHTML = LOADER();
    try {
      const IDS = ['car', 'bus', 'plane', 'train'];
      const [{startIntro}, ...vs] = await code(Promise.all([import('./intro.js'), ...IDS.map((v) => LOAD[v]())]));
      if (n !== routeN) return;
      const r = await startIntro({vehicles: Object.fromEntries(IDS.map((v, i) => [v, vs[i]])), catalog: CATALOG, onDone: () => (location.hash = ''), alive: () => n === routeN});
      if (n !== routeN) return r.dispose();
      current = r;
    } catch (e) {
      console.error(e);
      if (n === routeN) document.getElementById('app').innerHTML = `<div class="loading"><p class="load-err">${getLang() === 'en' ? 'Couldn’t load. Check the connection and reload.' : '載入失敗，請檢查網路後重新整理。'}</p></div>`;
    }
  } else {
    lastId = want;
    const item = CATALOG.find((x) => x.id === want);
    // 這台的程式和 3D 資料點進來才下載：下載的時候先轉載入的輪子（和介紹片同一個，上面只有這一台）
    const app = document.getElementById('app');
    app.innerHTML = LOADER([[want, item.icon]]);
    const prog = progress(app.firstChild, [[want, 1, 0.3]]);
    try {
      const [{startApp}, V] = await code(Promise.all([import('./app.js'), LOAD[want]()]));
      if (n !== routeN) return prog.stop();
      if (item.layers !== V.LAYERS.length || item.parts !== Object.keys(V.PARTS).length) console.error(`CATALOG in entry.js is out of date: ${want} has ${V.LAYERS.length} layers, ${Object.keys(V.PARTS).length} parts`);
      await V.preload((f) => prog.bytes(want, f));
      if (n !== routeN) return prog.stop(); // 下載的時候又換到別台或回展廳了
      prog.finish();
      current = startApp(V, {no: item.no, onHome: () => (location.hash = '')});
    } catch (e) {
      prog.stop();
      console.error(e);
      if (n === routeN) app.innerHTML = `<div class="loading"><p class="load-err">${getLang() === 'en' ? 'Couldn’t load. Check the connection and reload.' : '載入失敗，請檢查網路後重新整理。'}</p></div>`;
    }
  }
}
addEventListener('hashchange', route);
route();
