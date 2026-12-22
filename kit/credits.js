// 借用的 3D 模型：作品名、作者、授權，只寫在這裡一次。
// 每台車的「資料」小卡（creditLine）和 /credits 那一頁（tools/build.mjs 產生）都從這裡來。
// 作品名照下載檔附的 license.txt 寫。作者寫現在 Sketchfab 上的名字，下載後改過名的，括號裡是 license.txt 上的舊名（2026-12-22 逐個對過，授權也沒變）。
// 這個檔案不 import 別的東西，打包工具（node）也要讀它。
export const SITE_CREDITS = 'https://peelback.aronlab.dev/credits';
export const LICENSES = {
  BY: ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
  NC: ['CC BY-NC 4.0', 'https://creativecommons.org/licenses/by-nc/4.0/'],
};
const SK = 'https://sketchfab.com/3d-models/';
const m = (title, slug, author, user, lic = 'BY') => ({title, url: SK + slug, author, authorUrl: 'https://sketchfab.com/' + user, lic});
export const MODELS = {
  plane: [
    m('A350 V4', 'a350-v4-257f54a3e1f544618682637d7bf028cf', 'Newbie99999993', 'Newbie99999993'),
    m('Roll Royce Trent XWB Engine', 'roll-royce-trent-xwb-engine-f9bf20b45f64400a98d2d5ec7ec2bfce', 'hakai315 (hikami3150)', 'hakai315'),
    m('A350-1000 Landing Gear', 'a350-1000-landing-gear-92ef171f3c4a4029a2a2ebb241d15a0d', 'N.S STUDIOS', 'N.S-STUDIOS'),
  ],
  car: [
    m('2025 Tesla Model Y', '2025-tesla-model-y-619601e7800d418da5922c4fa7833f74', 'BloxBloger', 'BloxBloger', 'NC'),
    m('Tesla ModelX chassis', 'tesla-modelx-chassis-c33162ad8de946f98ff604017f71b2da', 'Michael Zhang', 'beyond.zht'),
    m('Tesla Batterie Pack V2', 'tesla-batterie-pack-v2-2c31307729b74bbfbc150f4e6f93a54e', 'AniMtrX', 'animtrx'),
    m('Tesla Front Small Drive Unit', 'tesla-front-small-drive-unit-5a7ef5ea984544a29f584f53dee67753', 'Altrous (tangentinnovationgroup)', 'altrous'),
    m('Tesla Rear Small Drive- Model X', 'tesla-rear-small-drive-model-x-3d2a2cd4131a4044805f5725ea560992', 'Altrous (tangentinnovationgroup)', 'altrous'),
  ],
  train: [
    m('THSR 700T / Interior (Locomotive 01)', 'thsr-700t-interior-locomotive-01-42b78950675942cb871904f69006783f', 'Basic Hsu', 'Hsu.Pei.Ge'),
    m('Taiwan HSR700T / Interior (Cabin 02)', 'taiwan-hsr700t-interior-cabin-02-60721f1bd93e4ad9a94908f894709572', 'Basic Hsu', 'Hsu.Pei.Ge'),
  ],
};
export const CHANGED = ['這些模型都修改過：拆成一個一個零件，也調整了大小和顏色。', 'Changed from the originals: split into parts, resized and recolored.'];
export const UNOFFICIAL = ['非官方作品，和這些品牌沒有合作關係；名稱和標誌屬於各自的公司。', 'Unofficial, not affiliated with these brands. Names and logos belong to their owners.'];
export const LINK = ['來源與授權', 'Credits and licenses'];

export const ext = (url, html) => `<a href="${url}" target="_blank" rel="noopener">${html}</a>`;
/** 資料小卡最下面的標示。HP：把 [中文, 英文] 變成 HTML 的函式（kit/i18n.js） */
export function creditLine(id, HP) {
  const list = MODELS[id];
  return `${list ? `<div class="src credit"><p>${HP(['3D 模型', '3D models'])}</p><ul>${list
    .map((x) => `<li>${ext(x.url, x.title)}<br>${x.author}・${ext(LICENSES[x.lic][1], LICENSES[x.lic][0])}</li>`)
    .join('')}</ul><p>${HP(CHANGED)}</p></div>` : ''}<p class="src credit">${HP(UNOFFICIAL)} ${ext(SITE_CREDITS, HP(LINK))}</p>`;
}
