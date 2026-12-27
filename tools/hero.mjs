// 拍每台車的乾淨渲染（不要介面），給入口頁效果圖用：node tools/hero.mjs 輸出資料夾 底色 主題
import { chromium } from '/Users/aron/.claude/skills/teardown/node_modules/playwright/index.mjs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [, , out, bg, theme] = process.argv;
const b = await chromium.launch({args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']});
// 四台車都從 Model Y 的方向拍：左前方、稍微高一點、車頭朝畫面左邊（2026-11-24 統一）
const MY = [0.65, 0.28, -0.7];
const views = {bus: MY, plane: MY, car: MY, train: MY, penguin: [0.8, 0.12, -0.6], dino: [0.72, 0.12, -0.68], animal: [0.72, 0.12, -0.68]};
// 大動物四隻分開拍（ONLY=animal:eleph,animal:bear…），再用 tools/animal_cover.py 照真實比例排在一起
for (const job of (process.env.ONLY || 'bus,plane,car,train,penguin,dino').split(',')) {
  const [v, kind] = job.split(':');
  const p = await b.newPage({viewport: {width: 1600, height: 1000}, reducedMotion: ['dino', 'penguin', 'animal'].includes(v) ? 'reduce' : 'no-preference'});
  await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await p.goto('file://' + path.join(ROOT, 'dist/peelback.inline.html') + '#' + v);
  await p.waitForTimeout(5000);
  if (kind) await p.evaluate((k) => __kind(k), kind), await p.waitForTimeout(1500);
  await p.evaluate(({bg, theme, pos, v}) => {
    document.querySelectorAll('.top,.bar,.stack,.hint,.card,#labels,.tools,.title').forEach((e) => (e.style.display = 'none'));
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.setProperty('--bg', bg);
    const c = __BUS.camera;
    // 地板、地上的光斑都藏起來，只留車
    const root = __BUS.bus.root; let sc = root; while (sc.parent) sc = sc.parent;
    sc.traverse((o) => {
      if (!o.isMesh) return;
      for (let q = o; q; q = q.parent) if (q === root) return;
      o.visible = false;
      if (v === 'penguin' || v === 'animal') o.layers.disableAll(); // 冰塊每幀會重新設 visible，拍封面時排除在鏡頭外
    });
    // 場景背景鎖成這次要的底色（app 每一格都會照白天／晚上重設背景，這裡讓它改不動），黑底、白底各拍一張才能去背
    { const col = sc.background.clone().set(bg); col.copy = function () { return this; }; col.lerp = function () { return this; }; sc.background = col; }
    document.querySelectorAll('#app > *:not(canvas)').forEach((e) => { if (!e.querySelector('canvas')) e.style.visibility = 'hidden'; });
    __BUS.controls.enabled = false; __BUS.controls.update = () => {};
    const V = c.position.constructor;
    // 整台的範圍（不含透明的玻璃也沒關係）
    const mn = new V(1e9, 1e9, 1e9), mx = new V(-1e9, -1e9, -1e9), tv = new V();
    // 火車：鐵軌、動力層藏在地面下的「幾車・動力車／拖車」牌子也藏起來（拍照時沒有地面）
    if (v === 'train') __BUS.bus.root.traverse((o) => { if (o.isMesh && (!o.userData.part || ['motorCars', 'trailerCars'].includes(o.userData.part))) o.visible = false; });
    __BUS.bus.root.updateMatrixWorld(true);
    __BUS.bus.root.traverse((o) => { if (o.isMesh && o.visible && o.geometry.attributes.position) { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox; for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) { tv.set(x, y, z).applyMatrix4(o.matrixWorld); mn.min(tv); mx.max(tv); } } });
    // 火車 300 公尺太長：只框車頭那一段，後面的車廂往遠處延伸
    if (v === 'train') mn.x = mx.x - 4.2;
    const ctr = mn.clone().add(mx).multiplyScalar(0.5), r = mx.clone().sub(mn).length() / 2;
    // 介面藏起來會觸發 app 重排（會再設一次鏡頭偏移）：拍照時鎖住
    c.setViewOffset = () => {};
    c.clearViewOffset(); c.fov = 22; c.aspect = 1.6; c.up.set(0, 1, 0);
    const d = new V(...pos).normalize().multiplyScalar(r / Math.sin((11 * Math.PI) / 180) * 0.62);
    if (v === 'penguin') {
      ctr.set(0.04, 2.12, 0);
      d.setLength(12.8);
    }
    if (v === 'animal') d.multiplyScalar(1.9); // 毛和象牙不在上面量的範圍裡，退遠一點才不會裁到
    c.position.copy(ctr).add(d); c.lookAt(ctr); c.updateProjectionMatrix();
  }, {bg, theme, pos: views[v], v});
  await p.waitForTimeout(1500);
  await p.screenshot({path: path.join(out, `${job.replace(':', '-')}_${theme}.png`)});
  await p.close();
}
await b.close();
