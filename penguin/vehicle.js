// No.05 企鵝，六種可以換（皇帝、國王、巴布亞、阿德利、黑腳、小藍）。沒有燈光，專屬按鈕是「走路」「游泳」「寶寶」「比身高」。
import {buildPenguin, preload} from './model.js';
import {PARTS, SPEC, partText} from './data.js';
import {ORDER, KINDS, FACTS} from './kinds.js';
import {makePlace, makePrints} from './scene.js';
import {GAIT, STRIDE, ACTS, ACT_IDS, footAt, bodyAt, zero} from './moves.js';
import {waterLight, bubbles} from './water.js';
import {makeEnv} from './env.js';
import {smooth, approach, clamp01, HP, L} from '../kit/app.js';
import {PENGUIN_ICON} from '../kit/icons.js';

const ICONS = {
  walk: '<svg viewBox="0 0 24 24"><path d="M7.500 21v-8.500M7.500 21l-4-6.500M7.500 21l4-6.500M16.500 11.500V3M16.500 11.500l-4-6.500M16.500 11.500l4-6.500"/></svg>',
  swim: '<svg viewBox="0 0 24 24"><path d="M2.5 17.5c1.6 0 1.6 1.2 3.2 1.2s1.6-1.2 3.2-1.2 1.6 1.2 3.2 1.2 1.6-1.2 3.2-1.2 1.6 1.2 3.2 1.2 1.6-1.2 3-1.2"/><path d="M3.5 12.5c3-4 8-6 13-5l4 1.3-3.6 1.6c-3.4 2.6-8.4 3.8-13.4 2.1z"/><path d="M10.5 11.5l-2 3.2"/></svg>',
  tall: '<svg viewBox="0 0 24 24"><path d="M3.5 20.5h17"/><rect x="4.5" y="5" width="4" height="12.5" rx="2"/><rect x="10.5" y="9" width="4" height="8.5" rx="2"/><rect x="16.5" y="13" width="3.5" height="4.5" rx="1.7"/></svg>',
  chick: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4.3"/><path d="M8.3 10.3c-1.9 1.5-2.8 3.5-2.8 5.5 0 3 2.5 4.7 6.5 4.7s6.5-1.7 6.5-4.7c0-2-.900-4-2.8-5.5"/><path d="M11 8.6h2l-1 1.3z"/></svg>',
};
const DEG = Math.PI / 180;
let chickOn = false; // 寶寶在不在（present 要用，換頁時 setup 會歸零）

export default {
  id: 'penguin',
  name: ['皇帝企鵝', 'Emperor penguin'],
  PARTS,
  partText,
  clearCard: ['chick'], // 看寶寶的時候，畫面往旁邊讓，不要被說明卡擋住
  noGlow: ['chick'], // 寶寶一出來就選著牠，發亮會讓絨毛變成灰濛濛一片
  noDim: ['chick'], // 看寶寶的時候，大企鵝不要變淡
  present: (id) => id !== 'chick' || chickOn,
  build: buildPenguin,
  preload,
  str: {
    explode: ['剝開', 'Peel'],
    assemble: ['變回來', 'Put back'],
    hint: ['用手指轉一轉、兩指放大，點牠的身體看介紹', 'Drag to spin, pinch to zoom, tap its body to learn more'],
  },
  variants: ORDER.map((id) => ({id})),
  subtitle: (S) => KINDS[S.variant].name,
  facts(S) {
    const row = (dt, dd, small) => `<div><dt>${HP(dt)}</dt><dd>${dd}${small ? `<small>${HP(small)}</small>` : ''}</dd></div>`;
    const f = FACTS[S.variant], K = KINDS[S.variant];
    if (f) {
      const about = HP(['大約', 'About']);
      return `<dl>
      ${row(['身高', 'Height'], `${about} <b>${K.cm}</b> ${HP(['公分', 'cm'])}`, f.tall)}
      ${row(['體重', 'Weight'], `${about} <b>${f.kg}</b> ${HP(['公斤', 'kg'])}`, f.fat)}
      ${row(['住在', 'Home'], HP(f.home), f.homeS)}
      ${row(['潛最深', 'Deepest dive'], `${about} <b>${K.depth}</b> ${HP(['公尺', 'm'])}`, f.deepS)}
      ${f.hold ? row(['憋氣最久', 'Longest dive'], `${about} <b>${f.hold}</b> ${HP(['分鐘', 'min'])}`, f.holdS) : ''}
      ${f.speed ? row(['游最快', 'Top speed'], `${HP(['一小時大約', 'About'])} <b>${f.speed}</b> ${HP(['公里', 'km/h'])}`, f.speedS) : ''}
      ${row(['孵蛋', 'Egg time'], `${about} <b>${f.egg}</b> ${HP(['天', 'days'])}`, f.eggS)}
      ${row(['現在', 'Status'], HP(f.status), f.statusS)}
    </dl>
    <p class="src">${HP(['花紋和嘴巴照維基共享資源上的實拍照片做。骨頭、肌肉和內臟用皇帝企鵝的，照這一種的身材調整，是簡化過的，不是解剖圖。身高每個資料量法不同，寫的是大約的數字。保育等級照 IUCN。', 'Markings and beak follow photos on Wikimedia Commons. Bones, muscles and organs are the emperor’s, resized to fit this species, so they are simplified. Heights are approximate because sources measure differently. Status is from IUCN.'])}</p>`;
    }
    return `<dl>
      ${row(['站起來', 'Standing height'], `${HP(['大約', 'About'])} <b>1</b> ${HP(['公尺', 'm'])}`, ['比 115 公分的小朋友矮一點點', 'A little shorter than a child who is 115 cm tall'])}
      ${row(['體重', 'Weight'], `<b>23–45</b> ${HP(['公斤', 'kg'])}`, ['吃飽的時候胖，很久沒吃就變瘦', 'Heavier after feeding, much lighter after months without food'])}
      ${row(['住在', 'Home'], HP(['南極', 'Antarctica']), ['冬天最冷會到零下 40 度', 'Winter can drop to −40 °C'])}
      ${row(['潛最深', 'Deepest dive'], `<b>${SPEC.depth}</b> ${HP(['公尺', 'm'])}`, ['台北 101 高 508 公尺，比它還深', 'Deeper than Taipei 101 is tall (508 m)'])}
      ${row(['憋氣最久', 'Longest dive'], `<b>${SPEC.dive}</b> ${HP(['分鐘', 'min'])}`, ['平常一次大約 3 到 6 分鐘', 'Most dives last about 3 to 6 minutes'])}
      ${row(['孵蛋', 'Egg time'], `${HP(['大約', 'About'])} <b>${SPEC.eggDays}</b> ${HP(['天', 'days'])}`, ['由爸爸把蛋放在腳上孵', 'Dad keeps the egg warm on his feet'])}
      ${row(['現在', 'Status'], HP(['瀕危', 'Endangered']), ['海冰變少，企鵝也變少了，需要大家保護', 'Sea ice is shrinking and so are their numbers. They need our help'])}
    </dl>
    <p class="src">${HP(['外型照維基共享資源上的實拍照片做，骨頭照博物館的骨架照片做；肌肉和內臟的位置是照一般鳥類簡化的，不是解剖圖。最深和最久是不同隻企鵝的紀錄。保育等級照 IUCN 2026 年的公告。', 'The body follows photos on Wikimedia Commons and the bones follow museum skeletons; muscles and organs are simplified from general bird anatomy. The depth and time records are from different penguins. Status is from IUCN, 2026.'])}</p>`;
  },
  LAYERS: [
    {name: ['外面', 'Outside'], ids: ['head', 'beak', 'eyes', 'belly', 'back', 'wings', 'tail', 'feet', 'chick']},
    {name: ['保暖', 'Keeping warm'], ids: ['down', 'fat']},
    {name: ['肌肉', 'Muscles'], ids: ['pectoral', 'supra', 'backMuscle', 'neckMuscle', 'legMuscle']},
    {name: ['骨頭', 'Bones'], ids: ['skull', 'neckBones', 'spine', 'pelvis', 'tailBone', 'sternum', 'shoulder', 'wishbone', 'ribs', 'wingBones', 'legBones']},
    {name: ['肚子裡', 'Inside'], ids: ['heart', 'lungs', 'airSacs', 'windpipe', 'gullet', 'stomach', 'liver', 'gut', 'kidneys']},
  ],
  STACK: [
    {name: ['整隻', 'Whole'], say: ['變回一整隻企鵝。', 'A whole penguin again.'], icon: PENGUIN_ICON.replace(/<\/?svg[^>]*>/g, '')},
    {name: ['外面', 'Outside'], say: ['第一層，外面。', 'Layer one: the outside.'], icon: '<path d="M19.5 4.5c-7 0-12.5 4-13.5 11l-2 4"/><path d="M19.5 4.5c.500 6-3.5 11-13.5 11"/><path d="M15 9l-7 5"/>'},
    {name: ['保暖', 'Warm'], say: ['第二層，保暖的絨毛和脂肪。', 'Layer two: down and fat.'], icon: '<path d="M9 4l-5 3 1.5 4L7 10.5V20h10v-9.5l1.5.500L20 7l-5-3c-.500 1.5-1.6 2.2-3 2.2S9.5 5.5 9 4z"/>'},
    {name: ['肌肉', 'Muscles'], say: ['第三層，肌肉。', 'Layer three: muscles.'], icon: '<path d="M5 19c-1.5-5 .500-11 4-14l3 .500-.500 3-2 .800c-.500 1.7-.300 2.9.300 4 2-1.9 6-2 8 .200 2 2.3 1 5.5-2 6.2-3 .700-7 .800-10.8-.700z"/>'},
    {name: ['骨頭', 'Bones'], say: ['第四層，骨頭。', 'Layer four: bones.'], icon: '<path d="M8.5 13.5l5-5c-.700-1.7.200-3.5 2-3.5 1.2 0 2 .800 2.1 1.9 1.1.100 1.9.900 1.9 2.1 0 1.8-1.8 2.7-3.5 2l-5 5c.700 1.7-.200 3.5-2 3.5-1.2 0-2-.800-2.1-1.9C5.8 17.5 5 16.7 5 15.5c0-1.8 1.8-2.7 3.5-2z"/>'},
    {name: ['裡面', 'Inside'], say: ['第五層，肚子裡。', 'Layer five: inside the body.'], icon: '<path d="M12 20S4.5 15.5 4.5 9.8C4.5 7.2 6.4 5.5 8.5 5.5c1.5 0 2.8.800 3.5 2.2.700-1.4 2-2.2 3.5-2.2 2.1 0 4 1.7 4 4.3C19.5 15.5 12 20 12 20z"/>'},
  ],
  LABEL_ORDER: ['chick', 'head', 'beak', 'wings', 'belly', 'back', 'feet', 'eyes', 'tail', 'down', 'fat', 'pectoral', 'supra', 'neckMuscle', 'legMuscle', 'backMuscle', 'skull', 'sternum', 'ribs', 'neckBones', 'wingBones', 'legBones',
    'pelvis', 'wishbone', 'shoulder', 'spine', 'tailBone', 'heart', 'stomach', 'lungs', 'gut', 'liver', 'airSacs', 'windpipe', 'gullet', 'kidneys'],
  XRAY_K: {head: 1, beak: 0.85, belly: 1, back: 1, wings: 1, feet: 0.8, tail: 0.6, chick: 0, down: 1, fat: 1, pectoral: 0.9, supra: 0.9, backMuscle: 0.9, neckMuscle: 0.9, legMuscle: 0.9},
  sun: {pos: [5, 12, -10], ext: 6, intensity: 2.46, fill: .38, env: .54},
  ao: 0.12,
  groundMarks: '',
  groundFade: ['0.8, 0.8', '3.5, 12.0'],
  cam: {min: 1.6, max: 40, home: [0.8, 0.13, -0.6], explode: [0.7, 0.3, -0.7], r: [2.7, 0.8], rh: [1.7, 1.8], target: () => [0, 2.12, 0], tight: true},
  actions: [
    {id: 'walk', icon: ICONS.walk, label: ['走路', 'Walk']},
    {id: 'swim', icon: ICONS.swim, label: ['游泳', 'Swim']},
    {id: 'chick', icon: ICONS.chick, label: ['寶寶', 'Baby']},
    {id: 'tall', icon: ICONS.tall, label: ['比身高', 'Heights']},
  ],
  panel: [
    {id: 'dDepth', label: ['公尺深', 'meters deep']},
    {id: 'dMin', label: ['分鐘', 'minutes']},
    {id: 'd101', label: ['座台北 101', 'Taipei 101s']},
  ],
  panelNote: ['快轉播放', 'Sped up'],

  setup(ctx) {
    const {model, S, $, app, scene, THREE, sound, sayPair, setBtn, later} = ctx;
    chickOn = false;
    let K = KINDS.emperor;
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const F = {swim: false, up: false, k: 0, depth: 0, min: 0, pitch: 0, flap: 0, t: 0, bend: 0, far: 1, close: false, idleT: 0, chickT: -1, mo: null, next: null, nest: 0, aurora: 1};
    const XAX = new THREE.Vector3(1, 0, 0), YAX = new THREE.Vector3(0, 1, 0), wq1 = new THREE.Quaternion(), wq2 = new THREE.Quaternion();
    // 收著 → 張開：翼尖從朝下變成朝外，前緣從朝肚子變成朝頭，黑的那面朝上
    const WING_OUT = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0)));
    const mid = 0.53; // 放平的時候繞著身體中間轉
    const water = {shallow: new THREE.Color('#5fb4cf'), deep: new THREE.Color('#0a2238'), c: new THREE.Color()};
    S.tint = {k: 0, color: water.c, light: 1};

    // ---- 水裡：往後漂的小點（看得出在前進）、泡泡、小魚、水面 ----
    const sea = new THREE.Group();
    sea.visible = false;
    scene.add(sea);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const dotM = new THREE.MeshBasicMaterial({color: '#dff3fa', transparent: true, opacity: 0.35, depthWrite: false});
    const NB = 150;
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), dotM, NB);
    const dp = Array.from({length: NB}, () => ({x: rnd() * 26 - 13, y: rnd() * 14 - 5, z: rnd() * 18 - 9, r: 0.003 + rnd() ** 2 * 0.016}));
    const NP = 46;
    const bubM = bubbles();
    const bubs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), bubM, NP);
    const bp = Array.from({length: NP}, () => ({a: rnd(), y: rnd() - 0.5, z: rnd() - 0.5, r: 0.009 + rnd() ** 2 * 0.037, s: 0.35 + rnd() * 0.5}));
    // 小魚：兩頭尖的身體加一片尾巴
    const fishG = (() => {
      const pos = [], idx = [], R = 7, C = 8;
      const prof = [0.004, 0.05, 0.085, 0.09, 0.07, 0.035, 0.012];
      for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
        const a = (j / C) * Math.PI * 2;
        pos.push(0.26 - (i / (R - 1)) * 0.5, Math.cos(a) * prof[i], Math.sin(a) * prof[i] * 0.5);
      }
      for (let i = 0; i < R - 1; i++) for (let j = 0; j < C; j++) {
        const a = i * C + j, b = i * C + ((j + 1) % C);
        idx.push(a, b, a + C, b, b + C, a + C);
      }
      const n = pos.length / 3;
      pos.push(-0.22, 0, 0, -0.36, 0.09, 0, -0.32, 0, 0, -0.36, -0.09, 0);
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    })();
    const fishM = new THREE.MeshStandardMaterial({color: '#b9cfda', roughness: 0.28, metalness: 0.55, side: THREE.DoubleSide, transparent: true, opacity: 0});
    const NF = 22;
    const fish = new THREE.InstancedMesh(fishG, fishM, NF);
    const fp = Array.from({length: NF}, () => ({x: 4.7 + rnd() * 3.6, y: rnd() * 2.6 - 1.5, z: rnd() * 3.4 - 1.7, p: rnd() * 6, s: 0.55 + rnd() * 0.5}));
    const surf = waterLight(model.uDive);
    for (const o of [dots, bubs, fish, surf]) {
      o.frustumCulled = false;
      o.userData.noAO = true;
      sea.add(o);
    }
    const M = new THREE.Matrix4(), q0 = new THREE.Quaternion(), qv = new THREE.Quaternion(), pv = new THREE.Vector3(), sv = new THREE.Vector3();

    // ---- 晚上的極光：遠遠的幾片光幕，慢慢飄 ----
    const auroraM = new THREE.ShaderMaterial({
      uniforms: {uT: {value: 0}, uK: {value: 0}}, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; uniform float uT; void main(){ vUv = uv; vec3 p = position; float a = uv.x * 14.0; float r = 1.0 + 0.05 * sin(a + uT * 0.12) + 0.03 * sin(a * 2.3 - uT * 0.09); p.xz *= r; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uT; uniform float uK;
        void main(){
          float x = vUv.x * 60.0;
          float ray = 0.55 + 0.25 * sin(x * 2.1 + uT * 0.25 + 2.0 * sin(x * 0.31 + uT * 0.1)) + 0.20 * sin(x * 5.3 - uT * 0.2);
          float patchy = smoothstep(0.1, 0.9, 0.5 + 0.5 * sin(vUv.x * 18.85 + uT * 0.03) * cos(vUv.x * 31.4 - uT * 0.02));
          float v = smoothstep(0.0, 0.16, vUv.y) * pow(1.0 - vUv.y, 1.7);
          vec3 c = mix(vec3(0.10, 0.85, 0.45), vec3(0.42, 0.28, 0.85), smoothstep(0.15, 0.8, vUv.y));
          gl_FragColor = vec4(c * v * ray * patchy * uK * 0.6, 1.0);
        }`,
    });
    const aurora = new THREE.Mesh(new THREE.CylinderGeometry(58, 58, 26, 160, 1, true), auroraM);
    aurora.position.y = 12;
    aurora.frustumCulled = false;
    aurora.userData.noAO = true;
    scene.add(aurora);

    // 晚上：正面一點月光，背後一點極光的綠
    const moon = new THREE.DirectionalLight('#b9cdf5', 0);
    moon.position.set(6, 5, -5);
    const glow = new THREE.DirectionalLight('#5df0a8', 0);
    glow.position.set(-6, 4, 5);
    scene.add(moon, glow);

    // ---- 腳下的地方、寶寶的家 ----
    const place = makePlace();
    scene.add(place.root);
    place.set(K.land, K.nest);
    // 一整片地、海和天空；矮的企鵝離地近，看到的沙子、石頭就比較大
    const env = makeEnv(), zoomOf = () => Math.min(2.2, (122 / K.cm) ** 0.7);
    scene.add(env.root);
    const prints = makePrints();
    scene.add(prints.mesh);
    env.set(K.land, zoomOf());
    env.mix(1);
    scene.environment = env.lightMap(ctx.renderer, K.land);
    const sunDir = new THREE.Vector3(7, 12, -7).normalize();

    // ---- 換一種：六顆按鈕，手機可以左右滑 ----
    $('#extraTop').innerHTML = `<div class="vrow kinds"><div class="variant" id="variant" role="group"><span class="seg-ind"></span>${ORDER.map((id) => `<button data-v="${id}"${id === 'emperor' ? ' class="on"' : ''}><span></span></button>`).join('')}</div></div>`;
    const kindBtns = [...app.querySelectorAll('#variant button')];
    const moveInd = () => {
      const g = $('#variant'), on = g.querySelector('button.on'), ind = g.querySelector('.seg-ind');
      ind.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
      ind.style.width = on.offsetWidth + 'px';
      ind.style.height = on.offsetHeight + 'px';
      const box = g.parentElement;
      box.scrollTo({left: on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2, behavior: still.matches ? 'auto' : 'smooth'});
    };
    let want = 'emperor';
    const setKind = async (id, {quiet = false, quick = false} = {}) => {
      if (id === want) return;
      want = id;
      $('#hint').classList.add('gone');
      for (const b of kindBtns) {
        b.classList.toggle('on', b.dataset.v === id);
        b.setAttribute('aria-pressed', b.dataset.v === id);
        b.classList.toggle('busy', b.dataset.v === id);
      }
      moveInd();
      let B;
      try {
        B = await model.loadSpecies(id);
      } catch {
        // 下載失敗：按鈕跳回原來那一種
        if (want !== id) return;
        want = S.variant;
        for (const b of kindBtns) b.classList.remove('busy'), b.classList.toggle('on', b.dataset.v === want), b.setAttribute('aria-pressed', b.dataset.v === want);
        moveInd();
        sayPair('網路好像斷了，再按一次看看。', 'The connection dropped. Try again.');
        return;
      }
      for (const b of kindBtns) if (b.dataset.v === id) b.classList.remove('busy');
      if (want !== id || F.dead) return; // 等的時候又按了別種
      if (F.swim) handlers.swim({quiet: true});
      if (F.walk) stopWalk();
      F.act = null;
      if (chickOn) setChick(false);
      F.depth = 0;
      F.next = {id, B, quiet, quick};
      if (!F.mo && (settled() || quick || still.matches)) startKind(); // 走到一半、正在做動作：先站好再變
      sound.whoosh(true);
    };
    // 另外幾種先在背後一隻一隻準備好，按下去才不用等（省流量模式不先抓）
    later(async () => {
      if (navigator.connection?.saveData) return;
      for (const id of ORDER) {
        if (F.dead) return;
        await model.loadSpecies(id).catch(() => {});
        await new Promise((r) => later(r, 250));
      }
    }, 2000);
    // 從現在這隻慢慢變成下一隻，高矮照真的比例：
    // 換成矮的，先原地縮小，鏡頭再靠近；換成高的，鏡頭先退遠，再看牠長高。（鏡頭遠近＝企鵝和地面一起縮放）
    const startKind = () => {
      const {id, B, quiet, quick} = F.next;
      F.next = null;
      const r = KINDS[id].cm / K.cm;
      if (id === S.variant) return;
      K = KINDS[id];
      S.variant = id;
      F.yaw = F.wk = F.sl = F.ak = 0;
      F.act = null;
      prints.clear();
      model.setLegs(0);
      model.setBend(F.bend, F.wingIn, 0);
      model.morphTo(id, B, F.wingIn);
      env.set(K.land, zoomOf());
      F.bend = 0;
      F.wingRest = false;
      const far = Math.min(1, Math.abs(Math.log(r)) / 1.1);
      F.mo = {t: 0, r: Math.min(r, 1 / r), grow: r > 1, morph: 1.1 + 0.5 * far, fly: 0.25 + 0.75 * far, hold: 0.1 + 0.25 * far, set: false};
      if (still.matches || quick) endKind();
      water.shallow.set(K.land === 'sand' || K.land === 'dune' ? '#5fc3bd' : '#5fb4cf');
      if (S.selected) ctx.select(null);
      ctx.renderTexts();
      markDeep();
      later(() => !S.layer && !F.tall && !S.selected && ctx.goHome(), 60); // 說明卡收掉、版面排好之後再算鏡頭
      if (!quiet) {
        if (id === 'african') later(() => S.variant === id && sound.bray(), 900);
        const hi = K.hi || ['皇帝企鵝，世界上最大的企鵝。', 'The emperor penguin, the biggest penguin in the world.'];
        later(() => S.variant === id && sayPair(...hi), id === 'african' ? 3300 : 350);
      }
    };
    const newGround = () => {
      if (F.mo.set) return;
      F.mo.set = true;
      scene.environment = env.lightMap(ctx.renderer, K.land);
      place.set(K.land, K.nest);
    };
    const endKind = () => {
      if (!F.mo) return;
      newGround();
      model.morphEnd();
      model.root.scale.setScalar(4);
      place.root.scale.setScalar(1);
      F.ground = 1;
      env.mix(1);
      F.mo = null;
    };
    const stepKind = (dt) => {
      const m = F.mo;
      m.t += dt * (F.next ? 3 : 1); // 又按了別種：快一點變完
      const flyAt = m.grow ? 0 : m.morph + m.hold, morphAt = m.grow ? m.fly + m.hold * 0.5 : 0;
      const fly = smooth(clamp01((m.t - flyAt) / m.fly)), e = smooth(clamp01((m.t - morphAt) / m.morph));
      const at = (k) => m.r ** k; // 照倍率走，大小變化才平均
      model.morphStep(e);
      env.mix(e);
      if (e >= 0.5) newGround();
      model.root.scale.setScalar(4 * (m.grow ? at(fly - e) : at(e - fly)));
      place.root.scale.setScalar(m.grow ? (m.set ? 1 : at(fly)) : m.set ? at(1 - fly) : 1);
      F.ground = smooth(clamp01((Math.abs(e - 0.5) - 0.04) / 0.3)); // 地面在中間換：舊的收掉、新的長出來
      if (m.t >= m.morph + m.fly + m.hold) endKind();
    };
    for (const b of kindBtns)
      b.addEventListener('click', () => {
        sound.unlock();
        sound.pop(560 + kindBtns.indexOf(b) * 70);
        if (F.tall) handlers.tall();
        setKind(b.dataset.v);
      });

    // ---- 誰潛最深：游泳時左邊一條深度尺，六種各在自己最深的地方 ----
    const deep = document.createElement('div');
    deep.className = 'deepbar';
    deep.hidden = true;
    deep.innerHTML = `<i class="rail"></i><i class="now"></i>${ORDER.map((id) => `<span data-k="${id}"><em></em><b></b></span>`).join('')}`;
    app.appendChild(deep);
    const DMAX = 564;
    {
      let last = 101;
      for (const id of ORDER) {
        const at = (KINDS[id].depth / DMAX) * 100;
        const txt = Math.min(at, last - 8.5); // 太近的名字往上讓一點
        last = txt;
        const e = deep.querySelector(`[data-k="${id}"]`);
        e.style.top = at + '%';
        e.style.setProperty('--dy', txt - at);
      }
    }
    const markDeep = () => {
      for (const e of deep.querySelectorAll(':scope > [data-k]')) e.classList.toggle('on', e.dataset.k === S.variant);
    };
    markDeep();

    // ---- 比身高：六隻照真的比例站一排，點哪一隻就換成那一隻 ----
    const line = new THREE.Group();
    line.visible = false;
    scene.add(line);
    const POS = [3.2, 1.63, 0.21, -1.21, -2.53, -3.68], WIDE = 8.4, bars = []; // 照每一隻的胖瘦排，中間留一點縫
    for (const [h, zh] of [[50, 0], [100, 0]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, WIDE), new THREE.MeshBasicMaterial({color: '#8a8f96', transparent: true, opacity: 0.45}));
      b.position.set(-0.9, h * 0.04, 0);
      b.userData.noAO = true;
      line.add(b);
      bars.push({h, z: -WIDE / 2});
    }
    const names = document.createElement('div');
    names.className = 'tallnames';
    names.hidden = true;
    names.innerHTML = ORDER.map((id) => `<button data-k="${id}"><b></b><span></span></button>`).join('') + bars.map((b) => `<i data-h="${b.h}"></i>`).join('');
    app.appendChild(names);
    const group = {};
    const loadLine = async () => {
      for (const [i, id] of ORDER.entries()) {
        if (group[id]) continue;
        const g = await model.buildSmall(id);
        if (F.dead) return;
        const k = (4 * KINDS[id].cm) / 105;
        g.userData.k = k;
        g.scale.setScalar(k);
        g.position.z = POS[i];
        g.rotation.y = 0.5;
        g.userData.t = 0;
        line.add(g);
        group[id] = g;
      }
    };
    const setTall = (on) => {
      F.tall = on;
      app.classList.toggle('tall', on);
      line.visible = on;
      model.root.visible = !on;
      names.hidden = !on;
      setBtn('tall', on, on ? ['看一隻', 'Just one'] : ['比身高', 'Heights']);
      if (on) {
        for (const g of Object.values(group)) g.userData.t = 0;
        const w = innerWidth, phone = w < 620;
        ctx.look([0, phone ? 1.6 : 1.7, 0], Math.max(phone ? 9 : 13.5, (WIDE * 1.06) / (2 * Math.tan(16 * DEG) * Math.min(w / innerHeight, 1.55))), [1, phone ? 0.1 : 0.06, 0]);
      } else ctx.goHome();
    };
    const pickTall = (id) => {
      sound.pop(620);
      setTall(false);
      if (id === want) {
        const hi = K.hi || ['皇帝企鵝，世界上最大的企鵝。', 'The emperor penguin, the biggest penguin in the world.'];
        sayPair(...hi);
      } else setKind(id, {quick: true}); // 剛剛就看著牠，直接換，不用再從上一隻變
    };
    for (const b of names.querySelectorAll(':scope > button')) b.addEventListener('click', () => pickTall(b.dataset.k));
    // 比身高的時候，點畫面是選企鵝，不是選部位
    const tray = new THREE.Raycaster(), tp = new THREE.Vector2();
    let td = null;
    ctx.canvas.addEventListener('pointerdown', (e) => F.tall && (td = [e.clientX, e.clientY]), {capture: true, ...ctx.sig});
    ctx.canvas.addEventListener('pointerup', (e) => {
      if (!F.tall) return;
      F.ownUp = true; // 不能把事件攔下來：旋轉畫面的控制也要收到「放開」，不然會一直黏著滑鼠
      if (!td || Math.hypot(e.clientX - td[0], e.clientY - td[1]) > 10) return;
      tp.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
      tray.setFromCamera(tp, ctx.camera);
      const hit = tray.intersectObject(line, true).find((h) => h.object.userData.species);
      if (hit) pickTall(hit.object.userData.species);
    }, {capture: true, ...ctx.sig});

    const setChick = (on) => {
      chickOn = on;
      setBtn('chick', on);
      if (!on && S.selected === 'chick') ctx.select(null);
    };
    const chirp = () => {
      sound.pop(1900);
      later(() => sound.pop(2200), 170);
    };
    const handlers = {
      tall: () => {
        endKind();
        if (F.tall) return setTall(false);
        if (S.layer) ctx.setLayer(0);
        if (S.xray) app.querySelector('[data-act="xray"]').click();
        if (S.selected) ctx.select(null);
        ctx.hideSidecards();
        if (F.swim) handlers.swim({quiet: true});
        F.depth = 0;
        if (chickOn) setChick(false);
        setTall(true);
        loadLine().catch(() => {});
        sayPair('排排站，誰最高？誰最矮？皇帝企鵝大約 100 公分，小藍企鵝只有大約 33 公分。', 'Line up! Who is tallest? Who is smallest? The emperor is about 100 cm tall, and the little penguin only about 33.');
      },
      swim: ({quiet = false} = {}) => {
        if (F.tall) setTall(false);
        if (S.layer) ctx.setLayer(0);
        if (S.selected) ctx.select(null);
        F.swim = !F.swim;
        if (F.swim) endKind();
        F.up = false;
        if (F.swim) {
          if (chickOn) setChick(false);
          F.min = 0;
          // 放平之後比站著寬：手機要退遠一點，頭和腳才都在畫面裡
          if (innerWidth < 620) ctx.look([-0.1, 2.1, 0], 23, [0.8, 0.13, -0.6]);
          else ctx.goHome();
        } else if (innerWidth < 620) ctx.goHome();
        setBtn('swim', F.swim, F.swim ? ['上岸', 'Get out'] : ['游泳', 'Swim']);
        $('#drive').hidden = false;
        deep.hidden = !F.swim;
        if (quiet) return;
        sound.whoosh(F.swim);
        sayPair(F.swim ? '跳進水裡，翅膀一拍一拍，往下潛。' : '往上游，回到冰上。', F.swim ? 'Into the water! Flap, flap, down it dives.' : 'Up we go, back to the ice.');
      },
      chick: () => {
        if (F.tall) setTall(false);
        if (S.layer) ctx.setLayer(0);
        const on = !chickOn;
        endKind();
        if (on && F.swim) handlers.swim();
        setChick(on);
        F.chickT = on ? 0 : -1;
        if (on) {
          if (S.variant === 'african') sound.bray();
          else chirp();
          ctx.select('chick', {fly: false});
          // 鏡頭蹲低一點，看得到肚子下面和爸爸低下來的頭
          if (innerWidth > 620) ctx.look([0.15, 2.05, 0], 12, [0.86, 0.07, -0.5]);
          else
            later(() => {
              // 手機的說明卡占了下面一大半，剩下的地方放不下整隻大企鵝：靠近看寶寶和大人的腳
              if (!chickOn) return;
              const p = model.chick.group.getWorldPosition(new THREE.Vector3());
              ctx.look([p.x - 0.1, p.y + 0.27, 0], 1.75 / (2 * Math.tan(16 * DEG) * Math.max(0.2, ctx.freeHeight())), [0.86, 0.12, -0.5]);
            }, 120);
        } else sound.boop();
      },
    };
    // ---- 走路：腳一步一步踩在地上、身體左右搖；雪地和冰上走一段就趴下來用肚子滑 ----
    const LOOKS = {ice: '#8fb0cb', snow: '#93aec6', sand: '#a08c6c', dune: '#9c8656', gravel: '#77766f'};
    const printC = new THREE.Color(), printN = new THREE.Color('#0b1a33');
    const slides = () => K.land === 'ice' || K.land === 'snow';
    const settled = () => (F.wk || 0) < 0.02 && (F.sl || 0) < 0.02 && (F.ak || 0) < 0.02;
    const stopWalk = () => {
      F.walk = false;
      setBtn('walk', false, ['走路', 'Walk']);
    };
    handlers.walk = () => {
      endKind();
      if (F.walk) {
        stopWalk();
        sound.boop();
        return;
      }
      if (F.tall) setTall(false);
      if (S.layer) ctx.setLayer(0);
      if (S.selected) ctx.select(null);
      if (F.swim) handlers.swim({quiet: true});
      if (chickOn) setChick(false);
      F.walk = true;
      F.act = null;
      F.walkT = 0;
      $('#hint').classList.add('gone');
      setBtn('walk', true, ['停下來', 'Stop']);
      sound.pop(700);
      if (slides()) sayPair('左右搖，左右搖，企鵝這樣走路比較省力。走累了，就趴下來用肚子滑！', 'Waddle, waddle! Rocking side to side saves energy. When it gets tired, it slides on its belly!');
      else sayPair('左右搖，左右搖，企鵝這樣走路比較省力。', 'Waddle, waddle! Rocking side to side saves energy.');
    };
    const startAct = (id, side) => {
      if (still.matches || F.walk || F.swim || F.k > 0.02 || F.mo || F.next || F.tall || chickOn) return;
      F.act = {id, t: 0, s: side || (Math.random() < 0.5 ? -1 : 1)};
      F.lastAct = id;
    };
    // 趴下時，身體中間離地多高（肚子最凸的地方剛好貼到地）
    const bellyR = () => {
      if (F.belly?.id !== S.variant) {
        const box = new THREE.Box3();
        let x = 0.1;
        for (const m of model.parts.belly.meshes) if (!m.isInstancedMesh) (box.setFromBufferAttribute(m.geometry.attributes.position), (x = Math.max(x, box.max.x)));
        F.belly = {id: S.variant, x: x - 0.008};
      }
      return F.belly.x;
    };
    F.ph = 0;
    if (location.protocol === "file:") window.__act = (id, s) => ((F.act = null), startAct(id, s)); // 本機檢查動作用
    F.wk = F.sl = F.ak = F.wx = F.walkT = F.slT = F.mk = F.slK = 0;
    const ft = {}, bd = {}, off = [1, -1].map((side) => ({side, x: 0, y: 0, z: 0}));
    const mR = new THREE.Matrix4(), qF = new THREE.Quaternion(), qR = new THREE.Quaternion(), fv = new THREE.Vector3(), ZAX = new THREE.Vector3(0, 0, 1);
    /** 這一格站著、走路的姿勢 */
    const pose = (dt, k, flat, seeIn) => {
      const P = zero(), G = GAIT[S.variant], wob = still.matches ? 0 : 1;
      // 剛從剝開的樣子按「走路」：身體還在合回去（flat 還不到 1），等合好再起步，不要把走路取消掉
      if (F.walk && (S.layer || F.tall || F.swim || chickOn)) stopWalk();
      // 系統開了「減少動態」：平常站著不晃，但自己按了走路還是要走
      const mv = F.walk || F.wk > 0 ? 1 : wob;
      // 滑行：走 9 秒、滑 6 秒
      F.walkT = F.walk && F.wk > 0.5 ? F.walkT + dt : F.walk ? F.walkT : 0;
      const lie = F.walk && slides() && F.walkT % 16 > 9.5;
      F.slK = Math.min(1, Math.max(0, F.slK + (dt / (lie ? 0.75 : 1.0)) * (lie ? 1 : -1) * (F.next ? 2 : 1)));
      F.sl = smooth(F.slK) * flat * (1 - k);
      F.slT = F.slK > 0 ? F.slT + dt : 0;
      const go = F.walk && F.k < 0.1 && flat > 0.999 ? 1 : 0;
      F.wk = Math.abs(go - F.wk) < 0.01 ? go : approach(F.wk, go, F.next ? 9 : 4, dt);
      const w = F.wk * (1 - F.sl) * flat * (1 - k);
      // 站著時隔一兩秒就做一件事，不連續做同一件
      const calm = !F.walk && F.wk < 0.05 && !F.mo && !F.next && !seeIn && !F.tall && !F.swim && F.k < 0.02 && !chickOn && wob && flat > 0.999;
      F.rest = calm && !F.act ? (F.rest ?? 1.6) - dt : F.rest;
      if (calm && !F.act && F.rest < 0) {
        const list = ACT_IDS.filter((id) => id !== F.lastAct && (!S.selected || id === 'look'));
        startAct(Math.random() < 0.3 && F.lastAct !== 'look' ? 'look' : list[(Math.random() * list.length) | 0] || 'look');
        F.rest = 0.7 + Math.random() * 1.6;
      }
      if (F.act) {
        const A = ACTS[F.act.id];
        F.act.t += dt;
        F.ak = approach(F.ak, calm ? 1 : 0, 9, dt);
        const p = zero();
        A.f(F.act.t, F.act.s, p);
        for (const q in p) P[q] += p[q] * F.ak;
        if (F.act.t > A.d || (!calm && F.ak < 0.02)) (F.act = null), (F.ak = 0);
      } else F.ak = 0;
      // 站著也會慢慢換腳站
      const rest = flat * (1 - k) * (1 - F.sl) * (1 - w) * wob;
      P.roll += (0.035 * Math.sin(F.t * 0.9) + 0.015 * Math.sin(F.t * 0.53 + 1)) * rest;
      P.lean += 0.012 * Math.sin(F.t * 0.7) * rest;
      P.lift = 0;
      P.side = 0;
      // 走路／原地踏步
      const step = Math.max(w, P.march * 0.8);
      const before = F.ph;
      if (step > 0.001 && mv) F.ph += dt * G.cad * (0.35 + 0.65 * step);
      const v = STRIDE * G.cad * (0.35 + 0.65 * step) * w; // 公尺／秒
      F.wx += dt * 4 * (v + (F.sl * F.wk * (0.52 + 0.16 * Math.sin(F.slT * 7.5)))) * mv;
      if (step > 0.001) {
        bodyAt(F.ph, G, bd);
        P.roll += bd.roll * step;
        P.side += bd.side * step;
        P.twist += bd.yaw * w;
        P.lift += bd.lift * step;
        P.lean += bd.lean * w;
        // 頭盡量不晃：身體往哪邊斜、往哪邊扭，頭就補回來
        P.tilt -= bd.roll * 0.8 * step;
        P.yaw += (-bd.yaw * 0.9 + 0.28 * Math.sin(F.t * 0.6) * (Math.sin(F.t * 0.23) > 0 ? 1 : 0.3)) * w;
        P.nod += (bd.nod - bd.lean * 0.3) * w;
        P.bend -= bd.lean * 0.6 * w;
        P.open += 0.40 * w;
        P.wag = bd.roll * step;
      }
      if (F.sl > 0) P.open += 0;
      // 腳留在地上：身體怎麼斜，腳都照地面的位置放（換算回身體裡面的座標）
      const plant = (1 - k) * (1 - F.sl) * flat * mv;
      F.plant = plant;
      if (plant > 0.001) {
        mR.makeRotationFromEuler(model.att.rotation.clone().set(P.roll, P.twist, P.lean)).transpose();
        qR.setFromRotationMatrix(mR);
        for (const o of off) {
          const f = model.pivots.feet.find((x) => x.side === o.side), r = model.footRest(f), sg = Math.sign(r.z);
          footAt(F.ph, sg, ft, false);
          const inX = ft.x * w, amt = step;
          // 往內踩一點，走起來才會搖
          fv.set(r.x + inX, r.y + ft.y * amt + model.footLift(ft.r * amt) - P.lift, r.z * (1 - 0.16 * w) - P.side).applyMatrix4(mR);
          fv.y /= 1 + P.tall;
          (o.x = (fv.x - r.x) * plant), (o.y = (fv.y - r.y) * plant), (o.z = (fv.z - r.z) * plant);
          (o.q ||= new THREE.Quaternion()).copy(qR).multiply(qF.setFromAxisAngle(ZAX, ft.r * amt));
          // 剛踩下去：留腳印、輕輕一聲
          const u0 = before + (sg > 0 ? 0 : 0.5), u1 = F.ph + (sg > 0 ? 0 : 0.5);
          if (w > 0.4 && Math.floor(u1) !== Math.floor(u0)) {
            if (K.land !== 'gravel') prints.add((r.x + 0.075 * 0.4) * 4 + F.wx, r.z * 0.84 * 4, -sg * 0.10);
            sound.step(K.land === 'gravel' ? 1500 : 800);
          }
        }
      }
      return P;
    };
    const chickHold = model.parts.chick.pieces[0].obj;
    const inner = model.pieces.filter((p) => ctx.layerOf[p.id] > 1);

    return {
      handlers,
      ownView: () => !!F.tall, // 比大小的時候鏡頭自己管
      ownsPick: () => {
        const v = F.ownUp;
        F.ownUp = false;
        return v;
      },
      onPick: (id) => (({head: 1, beak: 1, eyes: 1, wings: 1, feet: 1, belly: 1, back: 1, tail: 1})[id] && !S.layer && startAct({head: 'look', eyes: 'look', beak: 'call', wings: 'flap', feet: 'march', belly: 'preen', back: 'stretch', tail: 'shake'}[id]), id === 'windpipe' && S.variant === 'african' ? sound.bray() : id === 'chick' && chirp()),
      renderTexts() {
        for (const b of kindBtns) b.firstElementChild.innerHTML = HP(KINDS[b.dataset.v].short);
        $('#variant').setAttribute('aria-label', L('換一種企鵝', 'Choose a penguin'));
        for (const e of deep.querySelectorAll(':scope > [data-k]')) (e.querySelector(':scope > b').innerHTML = HP(KINDS[e.dataset.k].short)), (e.querySelector(':scope > em').textContent = KINDS[e.dataset.k].depth);
        for (const b of names.querySelectorAll(':scope > button')) (b.querySelector(':scope > b').innerHTML = HP(KINDS[b.dataset.k].short)), (b.querySelector(':scope > span').innerHTML = `${KINDS[b.dataset.k].cm}<u> ${HP(['公分', 'cm'])}</u>`);
        for (const i of names.querySelectorAll('[data-h]')) i.innerHTML = `${i.dataset.h}<u> ${HP(['公分', 'cm'])}</u>`;
        requestAnimationFrame(moveInd);
      },
      update(dt, ex) {
        F.t += dt;
        const flat = 1 - clamp01(ex * 3);
        // ---- 換種類 ----
        if (F.mo) stepKind(dt);
        if (!F.mo && F.next && settled()) startKind();
        // ---- 比身高 ----
        if (F.tall) {
          if (S.layer || S.xray) setTall(false);
          const cam = ctx.camera, r = ctx.canvas.getBoundingClientRect();
          const at = (el, x, y, z) => {
            pv.set(x, y, z).project(cam);
            el.style.transform = `translate(${((pv.x + 1) / 2) * r.width}px, ${((1 - pv.y) / 2) * r.height}px)`;
          };
          for (const [i, id] of ORDER.entries()) {
            const g = group[id], b = names.children[i];
            b.classList.toggle('in', !!g);
            at(b, 0.5, -0.12, POS[i]);
            if (!g) continue;
            g.userData.t += dt;
            const u = Math.max(0, g.userData.t - i * 0.07), s = still.matches ? 1 : 1 - Math.exp(-7 * u) * Math.cos(u * 12);
            g.scale.set(g.userData.k, g.userData.k * Math.max(0.01, s), g.userData.k);
            // 每一隻照自己的節奏左右搖
            const gp = F.t * GAIT[id].cad * 0.75 + i * 0.37, sway = still.matches ? 0 : Math.sin(gp * 6.283);
            g.rotation.set(sway * 0.075, 0.5 + (still.matches ? 0 : 0.10 * Math.sin(F.t * 0.7 + i * 1.9)), 0);
            g.position.y = still.matches ? 0 : Math.abs(sway) * 0.02;
          }
          bars.forEach((b, i) => at(names.children[ORDER.length + i], -0.9, b.h * 0.04, b.z));
        }
        // ---- 潛水（時間快轉）：每秒大約 2 公尺，到了最深的紀錄就平平地游，八分鐘左右往上 ----
        F.k = approach(F.k, F.swim || F.depth > 6 ? 1 : 0, F.swim ? 2.2 : 3.2, dt);
        const fast = dt * K.fast;
        let pitchT = -4;
        if (F.swim && F.k > 0.7) {
          F.min += fast / 60;
          if (F.min > K.up) F.up = true;
          if (F.up) {
            F.depth = Math.max(0, F.depth - 2 * fast);
            pitchT = 26;
            if (F.depth === 0) handlers.swim();
          } else if (F.depth < K.depth - 0.5) {
            const near = Math.min(1, (K.depth - F.depth) / Math.min(60, K.depth / 6) + 0.05);
            F.depth = Math.min(K.depth, F.depth + 2 * fast * near);
            pitchT = -4 - 24 * near;
          }
        } else if (!F.swim && F.depth > 0) {
          // 按了「回到冰上」：快一點上來
          F.depth = Math.max(0, F.depth - Math.max(60, F.depth * 1.3) * dt);
          F.min += fast / 60;
          pitchT = 30;
        }
        F.pitch = approach(F.pitch, pitchT, 1.8, dt);
        const k = smooth(F.k) * flat;

        // ---- 姿勢 ----
        const wob = still.matches && !F.swim && F.k < 0.01 ? 0 : 1; // 減少動態：自己按了游泳還是要游
        const seeIn = S.xrayK > 0.01 || ex > 0.002 || S.layer > 0;
        const P = pose(dt, k, flat, seeIn);
        const sl = F.sl, a = (-90 + F.pitch * k) * DEG * Math.min(1, k + sl) + (sl ? 0.06 * Math.sin(F.slT * 7.5) * sl : 0);
        const roll = (Math.sin(F.t * 0.8) * 0.26 + Math.sin(F.t * 0.37) * 0.10) * k * wob;
        model.att.rotation.set(roll + P.roll, P.twist + Math.sin(F.t * 0.55) * 0.14 * k * wob, a + P.lean);
        // 轉軸在身體中間；游泳時輕輕上下浮；趴著滑的時候肚子貼地
        const c = Math.cos(a), s = Math.sin(a);
        model.att.position.set(s * mid, mid - c * mid + (0.045 * Math.sin(F.t * 1.3) * wob) * k + (bellyR() - mid) * sl + P.lift, P.side);
        const breath = 1 + 0.009 * Math.sin(F.t * 1.9) * wob * flat * (1 - k);
        model.att.scale.set(breath, 1 + P.tall, breath);
        // 翅膀：站著貼在身邊（偶爾抖一抖），游泳時往兩側張開，用寬的那一面上下划。
        // 拍五下、滑行一下；往下划比往上收用力；翼尖慢半拍，所以會彎；前緣順著划的方向壓下去，才像在推水。
        const beats = (F.flap / (2 * Math.PI)) % 6.5;
        const glide = smooth((beats - 4.6) / 0.5) * (1 - smooth((beats - 6) / 0.5));
        F.flap += dt * (F.up ? 5.6 : 4.8) * GAIT[S.variant].stroke * (0.4 + 0.6 * k) * (1 + 0.25 * glide) * wob;
        const amp = wob * (1 - 0.92 * glide);
        const phase = (lag) => F.flap - lag + 0.28 * Math.sin(F.flap - lag);
        const shake = wob * Math.max(0, Math.sin(F.t * 0.45)) ** 14 * (1 - k) * flat;
        const cheer = F.chickT >= 0 && F.chickT < 1.6 && wob ? Math.sin((Math.PI * F.chickT) / 1.6) : 0;
        const w0 = F.wk * (1 - sl) * (1 - k) * flat, wOpen = P.open, sl2 = sl, still0 = k < 0.001 && shake < 0.002 && !cheer && !wOpen && !sl;
        if (!still0 || !F.wingRest || seeIn !== F.wingIn || flat !== F.wingFlat)
          model.setWings((s, q, slope, side) => {
            const lag = (.25*s+.61*s*s)*(1.-.24*glide);
            const open = shake * (0.10 + 0.05 * Math.sin(F.t * 8 - s * 1.4)) + cheer * (0.22 + 0.13 * Math.sin(F.chickT * 13 - s * 1.4));
            // 走路時左右兩邊輪流張大：往哪邊斜，那邊的翅膀就伸出去平衡
            const bal = (P.wag || 0) * side * (.78+.15*s);
            const trail = Math.sin(6.283*F.ph-.47*s)*side*w0;
            const out = GAIT[S.variant].spread*flat*(1-sl2) + open + wOpen * (wOpen > 0.5 ? 1 - 0.12 * Math.sin(F.t * 19 - s * 1.6) * s : 1) + bal;
            q.setFromAxisAngle(XAX, -Math.max(0, out) * (0.6 + 0.4 * s));
            if (w0 > 0) q.multiply(wq2.setFromAxisAngle(ZAX, (-.19*w0+.11*trail)*(.45+.55*s))); // 微微往後伸
            if (sl2 > 0.001) {
              // 趴著滑：翅膀張開，一前一後往後撥
              const row = Math.sin(F.slT * 7.5 - s * 0.6);
              wq1.setFromAxisAngle(YAX, -0.16 - 0.10 * row).multiply(wq2.setFromAxisAngle(XAX, 0.75 + 0.38 * row)).multiply(WING_OUT).multiply(wq2.setFromAxisAngle(XAX, slope * 0.85));
              q.slerp(wq1, sl2);
            }
            if (k < 0.001) return;
            const p = phase(lag), up = Math.cos(p), v = Math.sin(p); // up：1＝舉到最高；v：正的＝正在往下划
            const flapA = amp * (-0.08 - 0.88 * up * (0.82 + 0.3 * s)) + (1 - amp) * -0.10;
            const twist = amp * (v > 0 ? 0.46 : 0.34) * v * (0.3 + 0.7 * s) + 0.06;
            const sweep = 0.42 + 0.16 * s - 0.13 * amp * v + 0.32 * glide * (0.5 + 0.5 * s);
            wq1.setFromAxisAngle(YAX, flapA).multiply(wq2.setFromAxisAngle(XAX, sweep)).multiply(WING_OUT).multiply(wq2.setFromAxisAngle(YAX, twist)).multiply(wq2.setFromAxisAngle(XAX, slope * 0.85));
            q.slerp(wq1, k);
          }, seeIn);
        F.wingRest = still0 && !F.mo;
        F.wingFlat = flat;
        F.wingIn = seeIn;
        // 翅膀往下划，身體就被抬起來一點、往前衝一點
        const push = -Math.cos(phase(0.55)) * amp * k;
        model.att.position.y += 0.018 * push;
        model.att.position.x += .023*Math.sin(phase(.64))*amp*k;
        model.att.rotation.x += .044*Math.sin(phase(.27))*amp*k;
        model.att.rotation.z += 0.022 * Math.sin(phase(0.3)) * amp * k;
        // 腳往後收
        const tuck = Math.max(k, sl);
        model.setLegs(tuck, F.plant > 0.001 ? off : null);
        for (const f of model.pivots.feet) {
          f.g.rotation.set(0, 0, -78 * DEG * tuck + Math.sin(F.t * 2.6 + f.side) * 0.14 * k * wob + (sl ? 0.45 * Math.max(0, Math.sin(F.slT * 7.5 + (f.side > 0 ? 0 : Math.PI))) * sl : 0));
          if (F.plant > 0.001) f.g.quaternion.slerp(off.find((o) => o.side === f.side).q, F.plant);
        }
        model.setLegBones(seeIn && (F.plant > 0.001 || tuck > 0.002));
        // 脖子：游泳往前看；有寶寶時低頭看牠
        let bT = (F.swim || F.k > 0.4 ? (F.up || !F.swim ? 54 : 74) * DEG : 0) + (chickOn && F.k < 0.3 ? -40 * DEG : 0);
        if (sl > 0.2) bT = 70 * DEG;
        bT += Math.sin(F.t * 0.9) * 0.12 * k * wob;
        if (ex > 0.02 && S.layer) bT = 0;
        F.bend = Math.abs(bT - F.bend) < 0.003 ? bT : approach(F.bend, bT, S.layer ? 9 : 2.6, dt);
        if (F.mo) F.bend = 0;
        F.yaw = P.yaw;
        model.setBend(F.bend + P.bend, seeIn, P.yaw, P.tilt, P.nod);
        F.blinkT = (F.blinkT ?? 2) - dt;
        if (F.blinkT < -0.24) F.blinkT = 2 + Math.random() * 4;
        const blink = -F.blinkT;
        model.uBlink.value = blink > 0 && wob ? smooth(blink/.077)*smooth((.24-blink)/.15) : 0;
        model.uLook.value.set(.068*Math.tanh(6*Math.sin(F.t*1.47+.7*Math.sin(F.t*1.08))), .045*Math.tanh(8*Math.sin(F.t*.89+1))-Number(chickOn)*.13).multiplyScalar(wob);
        // 裡面的東西：沒有剝開、沒有透視時看不到，不用畫
        if (!seeIn) for (const p of inner) p.obj.visible = false;
        // 寶寶：住巢裡、地洞口的站在大人腳前面的地上，不踩在腳上
        if (chickOn && K.nest !== 'feet') (chickHold.position.x += (K.nest === 'stones' ? 0.075 : 0.1) * flat), (chickHold.position.y -= 0.024 * flat);
        F.nest = approach(F.nest, chickOn ? 1 : 0, 5, dt);
        // 寶寶：左右搖、上下點
        // 手機上關掉寶寶的說明卡：地方變大了，退回去看整隻
        const reading = chickOn && S.selected === 'chick';
        if (F.reading && !reading && chickOn && !S.selected && innerWidth <= 620) ctx.look([0.15, 2.1, 0], 16, [0.86, 0.1, -0.5]);
        F.reading = reading;
        if (F.chickT >= 0) F.chickT += dt;
        if (chickOn && wob) {
          // 搖搖擺擺，隔一陣子興奮地跳幾下
          const hop = Math.max(0, Math.sin(F.t * 0.8)) ** 6;
          chickHold.rotation.x = Math.sin(F.t * 2.6) * 0.09 * flat;
          chickHold.rotation.y = Math.sin(F.t * 1.1) * 0.22 * flat;
          chickHold.rotation.z = Math.sin(F.t * 1.7) * 0.03 * flat;
          chickHold.position.y += (Math.abs(Math.sin(F.t * 2.6)) * 0.004 + Math.abs(Math.sin(F.t * 8)) * 0.018 * hop) * flat;
          // 高興的時候拍拍小翅膀，隔一陣子張嘴叫
          const cry = Math.max(0, Math.sin(F.t * 0.62 + 1)) ** 10;
          const close = smooth(1 - Math.abs(F.chickT % 3.8 - 1.9) / .10);
          model.chick.pose((0.62 + 0.38 * Math.sin(F.t * 17)) * hop + 0.05 + 0.05 * Math.sin(F.t * 1.9), cry * (0.6 + 0.4 * Math.sin(F.t * 15)), close);
        } else if (chickOn) model.chick.pose(0, 0);
        for (const {im, m, n, layers} of model.furs) {
          layers(im, F.close ? n : Math.ceil(n * 0.55));
          im.visible = im.material.opacity > 0.97 && !F.mo && k < .985;
          im.material.map = m.material.map; // 花紋、底色跟底下的皮膚一樣（換種類時會換）
          const a = im.material.userData.base?.color, b = m.material.userData.base?.color;
          if (a && b) a.copy(b);
        }
        // 羽片：零件變淡時縮起來，只留貼圖
        for (const f of model.feathers) {
          const m = f.im.material, g = smooth((m.opacity - 0.7) / 0.28) * (1 - smooth((k - .25) / .70));
          f.grow.value = g;
          f.im.visible = g > 0.03;
        }

        // 靠得夠近（一片羽毛在畫面上真的像素大約 40 以上）：絨毛畫滿每一層，剝開後的底絨一片片長出來
        const px = (0.045 * ctx.canvas.height) / (2 * ctx.camera.position.distanceTo(ctx.controls.target) * Math.tan(16 * DEG));
        F.close = px > (F.close ? 36 : 42); // 有一點緩衝，才不會在邊界來回切
        F.far = approach(F.far, F.close ? 0 : 1, 9, dt);
        model.uFar.value = F.far;
        model.uSoft.value = (1 - 0.8 * smooth(S.nightK || 0)) * S.tint.light;

        // ---- 水 ----
        const dk = smooth(F.depth / 260);
        water.c.copy(water.shallow).lerp(water.deep, dk);
        S.tint.k = smooth(F.k) * (1 - clamp01(ex * 2));
        ctx.app.classList.toggle('deep', S.tint.k * dk > 0.25); // 深海裡標題改成白字
        S.tint.light = 1 - 0.62 * dk;
        const tk = S.tint.k;
        model.uDive.value.set(tk, F.t*wob, dk);
        ctx.groundMat.uniforms.uFade.value = tk;
        if (tk > 0.001 || F.wet) ctx.ground.visible = tk < 0.97; // 平常不碰（拍封面時會把地板藏起來）
        F.wet = tk > 0.001;
        ctx.ground.position.y = -3 * tk * tk;
        ctx.shade.position.y = 0.001 - 3 * tk * tk;
        ctx.shadeMat.opacity *= (1 - tk) * (1 + 1.1 * (F.envK ?? 1) * (1 - clamp01(ex * 4))); // 太陽底下，影子要清楚
        auroraM.uniforms.uK.value = smooth(S.nightK || 0) * (1 - tk);
        auroraM.uniforms.uT.value = F.t;
        moon.intensity = 1.5 * smooth(S.nightK || 0) * (1 - 0.6 * tk * dk);
        glow.intensity = 0.7 * auroraM.uniforms.uK.value;
        F.aurora = approach(F.aurora, K.aurora ? 1 : 0, 3, dt);
        auroraM.uniforms.uK.value *= F.aurora;
        place.update((1 - clamp01(ex * 6)) * (1 - clamp01(tk * 1.6)) * (F.tall ? 0 : 1) * (F.ground ?? 1), F.nest * flat * (1 - tk), F.wx);
        F.envK = approach(F.envK ?? 1, F.tall ? 0 : 1, 6, dt);
        env.update({k: (1 - clamp01(ex * 4)) * (1 - clamp01(tk * 1.6)) * F.envK, night: smooth(S.nightK || 0), t: still.matches ? 0 : F.t, camera: ctx.camera, dolly: F.mo ? model.root.scale.x / 4 : 1, sun: sunDir, walk: F.wx});
        prints.update(F.wx, dt, env.u.uK.value * (F.ground ?? 1) * 0.55, printC.set(LOOKS[K.land]).lerp(printN, smooth(S.nightK || 0)));
        aurora.visible = auroraM.uniforms.uK.value > 0.01;
        sea.visible = tk > 0.02;
        if (sea.visible) {
          const v = 2.6 * tk, vy = Math.tan(F.pitch * DEG) * v;
          dotM.opacity = 0.35 * tk;
          dp.forEach((p, i) => {
            p.x -= v * dt * wob;
            p.y -= vy * dt * wob;
            if (p.x < -13) p.x += 26;
            if (p.y < -5) p.y += 14;
            if (p.y > 9) p.y -= 14;
            dots.setMatrixAt(i, M.compose(pv.set(p.x, p.y, p.z), q0, sv.setScalar(p.r)));
          });
          dots.instanceMatrix.needsUpdate = true;
          // 泡泡：從羽毛冒出來往後、往上飄；上浮時最多
          bubM.opacity = 0.55 * tk * (F.up || !F.swim ? 1 : 0.55 * (1 - 0.7 * dk) + 0.12);
          bp.forEach((p, i) => {
            p.a = (p.a + dt * p.s * wob) % 1;
            bubs.setMatrixAt(i, M.compose(pv.set(0.6 - p.a * 5, 2.3 + p.y * 0.9 + p.a * p.a * 1.8, p.z * 1.2 * (1 + p.a)), q0, sv.setScalar(p.r * (0.4 + p.a) * tk)));
          });
          bubs.instanceMatrix.needsUpdate = true;
          fishM.opacity = tk * smooth((F.depth - 30) / 80);
          fish.visible = fishM.opacity > 0.02;
          fp.forEach((p, i) => {
            const w = Math.sin(F.t * 7 + p.p * 5) * 0.22;
            qv.setFromAxisAngle(YAX, w + Math.sin(F.t * 0.5 + p.p) * 0.3);
            fish.setMatrixAt(i, M.compose(pv.set(p.x + Math.sin(F.t * 0.8 + p.p) * 0.5, 2.1 + p.y + Math.sin(F.t * 0.6 + p.p * 2) * 0.35, p.z + Math.cos(F.t * 0.7 + p.p) * 0.4), qv, sv.setScalar(p.s)));
          });
          fish.instanceMatrix.needsUpdate = true;
          surf.userData.update(ctx.camera,water.c,smooth(S.nightK || 0));
        }
        // ---- 數字 ----
        if (!$('#drive').hidden) {
          $('#dDepth').textContent = Math.round(F.depth);
          $('#dMin').textContent = K.up < 5 ? F.min.toFixed(1) : Math.floor(F.min);
          $('#d101').textContent = (F.depth / SPEC.tower101).toFixed(1);
          F.idleT = !F.swim && F.depth === 0 ? F.idleT + dt : 0;
          if (F.idleT > 2.5) $('#drive').hidden = true;
          if (!deep.hidden) deep.style.setProperty('--now', F.depth / DMAX), (deep.style.opacity = tk);
        }
      },
      dispose() {
        chickOn = false;
        F.dead = true;
        ctx.app.classList.remove('deep', 'tall');
      },
    };
  },
};

