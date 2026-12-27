// 剝剝看（Peelback）：入口是展廳（#），走進一台車是 #bus、#plane、#car、#train、#penguin、#dino、#bear、#capy、#eleph、#chimp，介紹片是 #intro。
// 第一次來（還沒看過介紹）先到 #intro，看完或按「進展廳」「跳過」回展廳；展廳左上角可以再看一次。
// 要加新的一台：在 CATALOG 加一筆、在 VEHICLES 放它的定義；新的分類加在 CATS。
import {startApp} from './app.js';
import {startHome} from './home.js';
import {startIntro} from './intro.js';
import {applyLang, getLang} from './i18n.js';
import {applyThemeAttr} from './ui.js';
import {LOADER, progress} from './loader.js';
import bus, {BUS_ICON} from '../bus/vehicle.js';
import plane, {PLANE_ICON} from '../plane/vehicle.js';
import car, {CAR_ICON} from '../car/vehicle.js';
import train, {TRAIN_ICON} from '../train/vehicle.js';
import penguin, {PENGUIN_ICON} from '../penguin/vehicle.js';
import dino, {DINO_ICON} from '../dino/vehicle.js';
import animals, {ANIMAL_ICONS} from '../animal/vehicle.js';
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

const VEHICLES = {bus, plane, car, train, penguin, dino, ...animals};
const MOVED = {animal: 'bear'}; // 以前四種動物在同一頁 #animal
const SVG = (inner) => `<svg viewBox="0 0 24 24">${inner}</svg>`;
const CATS = [
  {id: 'all'},
  {id: 'bus', name: ['公車', 'Buses'], icon: BUS_ICON},
  {id: 'plane', name: ['飛機', 'Planes'], icon: PLANE_ICON},
  {id: 'car', name: ['汽車', 'Cars'], icon: CAR_ICON},
  {id: 'train', name: ['火車', 'Trains'], icon: TRAIN_ICON},
  {id: 'animal', name: ['動物', 'Animals'], icon: PENGUIN_ICON},
  {id: 'ship', soon: true, name: ['船', 'Ships'], icon: SVG('<path d="M3 15.5l2.2 4.5h13.6l2.2-4.5L12 13z"/><path d="M6.5 14.4V9h11v5.4M12 9V4.5"/>')},
];
const nParts = (V) => Object.keys(V.PARTS).length;
const CATALOG = [
  {id: 'bus', cat: 'bus', no: '01', brand: ['台北客運', 'Taipei Bus'], name: ['低地板公車', 'Low-floor bus'], img: IMG_BUS},
  {id: 'plane', cat: 'plane', no: '02', brand: ['星宇航空', 'STARLUX'], name: ['A350-1000', 'A350-1000'], img: IMG_PLANE},
  {id: 'car', cat: 'car', no: '03', brand: ['特斯拉', 'Tesla'], name: ['Model Y', 'Model Y'], img: IMG_CAR},
  {id: 'train', cat: 'train', no: '04', brand: ['台灣高鐵', 'Taiwan High Speed Rail'], name: ['700T', '700T'], img: IMG_TRAIN},
  {id: 'penguin', cat: 'animal', no: '05', brand: ['六種', 'Six kinds'], name: ['企鵝', 'Penguins'], img: IMG_PENGUIN, unit: ['個部位', 'body parts']},
  {id: 'dino', cat: 'animal', no: '06', brand: ['六種', 'Six kinds'], name: ['恐龍', 'Dinosaurs'], img: IMG_DINO, unit: ['個部位', 'body parts'], ico: DINO_ICON},
  {id: 'bear', cat: 'animal', no: '07', brand: ['北極', 'The Arctic'], name: ['北極熊', 'Polar bear'], img: IMG_BEAR, unit: ['個部位', 'body parts'], ico: ANIMAL_ICONS.bear},
  {id: 'capy', cat: 'animal', no: '08', brand: ['南美洲', 'South America'], name: ['卡皮巴拉', 'Capybara'], img: IMG_CAPY, unit: ['個部位', 'body parts'], ico: ANIMAL_ICONS.capy},
  {id: 'eleph', cat: 'animal', no: '09', brand: ['非洲草原', 'African savanna'], name: ['非洲象', 'African elephant'], img: IMG_ELEPH, unit: ['個部位', 'body parts'], ico: ANIMAL_ICONS.eleph},
  {id: 'chimp', cat: 'animal', no: '10', brand: ['非洲森林', 'African forest'], name: ['黑猩猩', 'Chimpanzee'], img: IMG_CHIMP, unit: ['個部位', 'body parts'], ico: ANIMAL_ICONS.chimp},
].map((x) => ({...x, icon: x.ico || CATS.find((c) => c.id === x.cat).icon, layers: VEHICLES[x.id].LAYERS.length, parts: nParts(VEHICLES[x.id])}));
// 還沒有任何一台的分類先不顯示（火車、船做好再打開）
const SHOWN_CATS = CATS.filter((c) => c.id === 'all' || CATALOG.some((x) => x.cat === c.id));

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
  const want = id === 'intro' ? 'intro' : VEHICLES[id] ? id : 'home';
  if (want === currentId) return;
  const n = ++routeN;
  current?.dispose();
  current = null;
  currentId = want;
  if (want === 'home') {
    current = startHome({cats: SHOWN_CATS, items: CATALOG, lastId, onOpen: (v) => (location.hash = v)});
  } else if (want === 'intro') {
    // 介紹片：四台都要下載、建好才開始播（介紹自己會先轉載入的輪子）
    markIntro();
    try {
      const r = await startIntro({vehicles: VEHICLES, catalog: CATALOG, onDone: () => (location.hash = ''), alive: () => n === routeN});
      if (n !== routeN) return r.dispose();
      current = r;
    } catch (e) {
      console.error(e);
      if (n === routeN) document.getElementById('app').innerHTML = `<div class="loading"><p class="load-err">${getLang() === 'en' ? 'Couldn’t load. Check the connection and reload.' : '載入失敗，請檢查網路後重新整理。'}</p></div>`;
    }
  } else {
    lastId = want;
    const item = CATALOG.find((x) => x.id === want);
    const V = VEHICLES[want];
    // 這台的 3D 資料點進來才下載：下載的時候先轉載入的輪子（和介紹片同一個，上面只有這一台）
    if (V.preload) {
      const app = document.getElementById('app');
      app.innerHTML = LOADER([[want, item.icon]]);
      const prog = progress(app.firstChild, [[want, 1, 0.3]]);
      try {
        await V.preload((f) => prog.bytes(want, f));
        prog.finish();
      } catch (e) {
        prog.stop();
        console.error(e);
        app.innerHTML = `<div class="loading"><p class="load-err">${getLang() === 'en' ? 'Couldn’t load. Check the connection and reload.' : '載入失敗，請檢查網路後重新整理。'}</p></div>`;
        return;
      }
      if (n !== routeN) return; // 下載的時候又換到別台或回展廳了
    }
    current = startApp(V, {no: item?.no, onHome: () => (location.hash = '')});
  }
}
addEventListener('hashchange', route);
route();
