import {wildlifeFocus} from './focus.js';
// No.07 動物，四種可以換（北極熊、卡皮巴拉、非洲象、黑猩猩）。沒有燈光，專屬按鈕是「走路」、每一種的拿手好戲、「叫一聲」「寶寶」「比大小」。
import {buildAnimal, preload} from './model.js';
import {PARTS, partText} from './data.js';
import {ORDER, KINDS, FACTS, has} from './kinds.js';
import {makePlace, makePrints, setDay} from '../dino/scene.js';
import {LANDS, PRINT, makePool, makeDrops, makeRoot} from './scene.js';
import {GAIT, ACTS, IDLE, CALL, BEST, REACH, stride, walkAt, sm} from './moves.js';
import {pose0, addPose, scalePose} from './rig.js';
import {makeEnv} from '../penguin/env.js';
import {smooth, approach, clamp01, HP, L} from '../kit/app.js';

export const ANIMAL_ICON = '<svg viewBox="0 0 24 24"><path d="M7.200 7.300C5.800 5.900 3.700 6.300 3.300 8c-.300 1.500.700 2.700 2.200 2.900M16.800 7.300c1.400-1.400 3.500-1 3.900.700.300 1.500-.700 2.700-2.200 2.900"/><path d="M12 5.500c4 0 6.800 2.700 6.800 6.900 0 4.300-2.900 7.100-6.800 7.100s-6.800-2.800-6.800-7.100C5.200 8.200 8 5.500 12 5.500z"/><path d="M9.200 11.300h.010M14.800 11.300h.010M10.600 14.300h2.800L12 15.700zM12 15.700v1.100"/></svg>';
const ICONS = {
  walk: '<svg viewBox="0 0 24 24"><path d="M8 20.500c-1.500 0-2.500-.900-2.500-2.300 0-1.500 1-2.700 2.500-2.700s2.500 1.200 2.500 2.700c0 1.400-1 2.300-2.500 2.300zM5 14.300l-.800-2.800M8 13.800v-3.300M11 14.300l.800-2.800"/><path d="M16.500 12c-1.300 0-2.200-.800-2.200-2 0-1.300.900-2.300 2.200-2.300s2.200 1 2.200 2.300c0 1.200-.900 2-2.200 2zM14 6.600l-.600-2.300M16.500 6.200V3.500M19 6.600l.600-2.300"/></svg>',
  roar: '<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.200l4.300 3.700V5.800L7.200 9.500z"/><path d="M15 9.200c1.300 1.600 1.300 4 0 5.600M17.700 6.700c2.700 3 2.700 7.600 0 10.600"/></svg>',
  best: '<svg viewBox="0 0 24 24"><path d="M12 3.500l2.200 5 5.300.600-4 3.700 1.100 5.400L12 15.500l-4.600 2.700 1.100-5.400-4-3.700 5.300-.600z"/></svg>',
  baby: '<svg viewBox="0 0 24 24"><path d="M12 20s-7.500-4.500-7.500-10.200c0-2.600 1.900-4.300 4-4.300 1.500 0 2.800.800 3.500 2.200.700-1.400 2-2.200 3.500-2.200 2.100 0 4 1.700 4 4.300C19.500 15.500 12 20 12 20z"/><path d="M9.800 11.200h.010M14.200 11.200h.010M10.300 13.700c1 .900 2.400.900 3.400 0"/></svg>',
  size: '<svg viewBox="0 0 24 24"><path d="M3 20.500h18"/><rect x="4" y="5" width="9" height="12.500" rx="2.500"/><rect x="15.500" y="12" width="4.500" height="5.500" rx="1.800"/></svg>',
};
// 叫一聲的時候說的話
const CRY = {
  bear: ['吼！北極熊平常很安靜，生氣的時候才會大聲叫。', 'Grrr! Polar bears are usually quiet. They growl when they’re upset.'],
  capy: ['嗶、嗶！卡皮巴拉會吹口哨，像小鳥一樣。', 'Tweet, tweet! Capybaras can whistle, almost like birds.'],
  eleph: ['叭！大象用長長的鼻子吹喇叭。', 'Toot! Elephants trumpet through their long trunks.'],
  chimp: ['呼、呼、呼！黑猩猩噘起嘴巴，跟遠遠的朋友打招呼。', 'Hoo, hoo, hoo! A chimp pushes out its lips to greet friends far away.'],
};
let babyOn = false, tall = 2.93; // 寶寶在不在、現在這隻多高（present 和鏡頭要用；換頁時 setup 會歸零）
let midX = 0;
const phone = () => innerWidth < 620;

const V = {
  id: 'animal',
  name: ['動物', 'Animals'],
  PARTS,
  partText,
  clearCard: ['baby'],
  noGlow: ['baby'],
  noDim: ['baby'],
  present: (id, kind) => (id === 'baby' ? babyOn : has(id, kind || ORDER[0])),
  build: buildAnimal,
  focus: wildlifeFocus,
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
    const f = FACTS[S.variant], K = KINDS[S.variant], about = HP(['大約', 'About']);
    return `<dl>
      ${row(['身長', 'Length'], `${about} <b>${K.len}</b> ${HP(['公尺', 'm'])}`, f.lenS)}
      ${row(['高', 'Height'], `${about} <b>${K.tall}</b> ${HP(['公尺', 'm'])}`, f.tallS)}
      ${row(['體重', 'Weight'], `${about} <b>${f.kg}</b> ${S.variant === 'eleph' ? HP(['公噸', 'tonnes']) : HP(['公斤', 'kg'])}`, f.kgS)}
      ${row(['吃什麼', 'Food'], HP(f.eat), f.eatS)}
      ${row(['住在', 'Home'], HP(f.where))}
    </dl>
    <p class="src">${HP(['身材照真的動物和骨架的照片做，內臟的位置和形狀是簡化過的，不是解剖圖。大小每隻不一樣，這裡寫的是常見的大約數字。叫聲是用程式模仿的。', 'Shapes follow photos of real animals and skeletons. Organs are simplified, so this is not a medical drawing. Every animal is different, so the numbers are typical ones. The calls are imitated by a program.'])}</p>`;
  },
  LAYERS: [
    {name: ['外面', 'Outside'], ids: ['head', 'eyes', 'ears', 'trunk', 'tusks', 'mouth', 'back', 'belly', 'tail', 'legs', 'arms', 'claws', 'baby']},
    {name: ['肌肉', 'Muscles'], ids: ['fat', 'jawMuscle', 'neckMuscle', 'backMuscle', 'bellyMuscle', 'trunkMuscle', 'thighMuscle', 'calfMuscle', 'armMuscle']},
    {name: ['骨頭', 'Bones'], ids: ['skull', 'jaw', 'teeth', 'neckBones', 'spine', 'ribs', 'shoulder', 'armBones', 'hips', 'legBones', 'tailBones']},
    {name: ['肚子裡', 'Inside'], ids: ['brain', 'heart', 'lungs', 'windpipe', 'gullet', 'stomach', 'liver', 'gut', 'cecum', 'kidneys', 'footPad']},
  ],
  STACK: [
    {name: ['整隻', 'Whole'], say: ['變回一整隻。', 'All back together.'], icon: ANIMAL_ICON.replace(/<\/?svg[^>]*>/g, '')},
    {name: ['外面', 'Outside'], say: ['第一層，外面。', 'Layer one: the outside.'], icon: '<path d="M4 8.500c2.700 0 2.700-3 5.300-3s2.700 3 5.300 3 2.700-3 5.400-3M4 13.500c2.700 0 2.700-3 5.300-3s2.700 3 5.300 3 2.700-3 5.400-3M4 18.500c2.700 0 2.700-3 5.300-3s2.700 3 5.300 3 2.700-3 5.400-3"/>'},
    {name: ['肌肉', 'Muscles'], say: ['第二層，肌肉。', 'Layer two: muscles.'], icon: '<path d="M5 19c-1.5-5 .500-11 4-14l3 .500-.500 3-2 .800c-.500 1.7-.300 2.9.300 4 2-1.9 6-2 8 .200 2 2.3 1 5.5-2 6.2-3 .700-7 .800-10.8-.700z"/>'},
    {name: ['骨頭', 'Bones'], say: ['第三層，骨頭。', 'Layer three: bones.'], icon: '<path d="M8.5 13.5l5-5c-.700-1.7.200-3.5 2-3.5 1.2 0 2 .800 2.1 1.9 1.1.100 1.9.900 1.9 2.1 0 1.8-1.8 2.7-3.5 2l-5 5c.700 1.7-.200 3.5-2 3.5-1.2 0-2-.800-2.1-1.9C5.8 17.5 5 16.7 5 15.5c0-1.8 1.8-2.7 3.5-2z"/>'},
    {name: ['裡面', 'Inside'], say: ['第四層，肚子裡。', 'Layer four: inside the body.'], icon: '<path d="M12 20S4.5 15.5 4.5 9.8C4.5 7.2 6.4 5.5 8.5 5.5c1.5 0 2.8.800 3.5 2.2.700-1.4 2-2.2 3.5-2.2 2.1 0 4 1.7 4 4.3C19.5 15.5 12 20 12 20z"/>'},
  ],
  LABEL_ORDER: ['baby', 'head', 'trunk', 'tusks', 'ears', 'back', 'arms', 'legs', 'belly', 'tail', 'claws', 'eyes', 'mouth',
    'jawMuscle', 'neckMuscle', 'trunkMuscle', 'thighMuscle', 'backMuscle', 'armMuscle', 'calfMuscle', 'bellyMuscle', 'fat', 'skull', 'teeth', 'ribs', 'neckBones', 'legBones', 'armBones', 'hips', 'shoulder', 'jaw', 'spine', 'tailBones',
    'heart', 'stomach', 'lungs', 'gut', 'brain', 'liver', 'cecum', 'kidneys', 'windpipe', 'gullet', 'footPad'],
  XRAY_K: {head: 1, eyes: 0.6, ears: 1, mouth: 1, belly: 1, back: 1, tail: 1, legs: 1, arms: 1, trunk: 1, tusks: 0.4, claws: 0.2, baby: 0, fat: 1,
    backMuscle: 0.93, neckMuscle: 0.93, bellyMuscle: 0.95, thighMuscle: 0.93, calfMuscle: 0.93, armMuscle: 0.93, jawMuscle: 0.93, trunkMuscle: 0.9},
  sun: {pos: [4, 9, -9], ext: 8.5, intensity: 2.72, fill: 0.41, env: 0.58},
  ao: 0.16,
  groundMarks: '',
  groundFade: ['0.6, 0.6', '4.5, 15.0'],
  cam: {min: 1.4, max: 60, get home() { return phone() ? [0.80, 0.15, -0.58] : [0.60, 0.13, -0.79]; }, explode: [0.55, 0.26, -0.8], r: [2.1, 1.6], rh: [4.6, 2.0], target: (ex = 0) => [midX * (1 - ex), tall * 0.48 + 0.3 * ex, 0], tight: true},
  actions: [
    {id: 'walk', icon: ICONS.walk, label: ['走路', 'Walk']},
    {id: 'best', icon: ICONS.best, label: ['站起來', 'Stand up']},
    {id: 'roar', icon: ICONS.roar, label: ['叫一聲', 'Call']},
    {id: 'baby', icon: ICONS.baby, label: ['寶寶', 'Baby']},
    {id: 'tall', icon: ICONS.size, label: ['比大小', 'Sizes']},
  ],
  panel: [
    {id: 'dWalk', label: ['公尺', 'meters']},
    {id: 'dStep', label: ['牠走幾步', 'its steps']},
    {id: 'dKid', label: ['你要走幾步', 'your steps']},
  ],
  panelNote: ['照牠真的速度', 'Real walking speed'],

  setup(ctx) {
    const {model, S, $, app, scene, THREE, sound, sayPair, setBtn, later} = ctx;
    babyOn = false;
    app.classList.add('wild');
    let id0 = ORDER[0], K = KINDS[id0];
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const F = {t: 0, amp: 1, wk: 0, ph: 0, wx: 0, act: null, ak: 0, rest: 2.2, mo: null, next: null, nest: 0, babyT: -1, baby: 0, walkM: 0, steps: 0, idleT: 0, ground: 1, breathe: 0};
    const H = () => model.B.H, U1 = () => model.B.d.S;
    const pv = new THREE.Vector3();

    // ---- 晚上：月光；濕地和森林有螢火蟲 ----
    const moon = new THREE.DirectionalLight('#b9cdf5', 0);
    moon.position.set(6, 6, -6);
    const rim = new THREE.DirectionalLight('#a8c3ed', 0);
    rim.position.set(-5, 4, 8);
    scene.add(moon, rim);
    const NF = 46, ffp = new Float32Array(NF * 3), ffs = new Float32Array(NF);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < NF; i++) (ffp[i * 3] = rnd() * 26 - 13), (ffp[i * 3 + 1] = 0.3 + rnd() * 3), (ffp[i * 3 + 2] = rnd() * 16 - 4), (ffs[i] = rnd() * 6.28);
    const ffg = new THREE.BufferGeometry();
    ffg.setAttribute('position', new THREE.BufferAttribute(ffp, 3));
    ffg.setAttribute('aS', new THREE.BufferAttribute(ffs, 1));
    const ffm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uT: {value: 0}, uK: {value: 0}, uH: {value: 900}},
      vertexShader: 'attribute float aS; uniform float uT, uK, uH; varying float vA; void main(){ vec3 p = position; p.x += 0.8 * sin(uT * 0.31 + aS * 3.0); p.y += 0.35 * sin(uT * 0.47 + aS * 5.0); p.z += 0.8 * cos(uT * 0.27 + aS * 2.0); vA = uK * pow(max(0.0, sin(uT * 1.1 + aS * 7.0)), 3.0); vec4 v = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = 0.12 * uH / -v.z; }',
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (smoothstep(1.0, 0.0, d) * 0.35 + smoothstep(0.28, 0.1, d)) * vA; gl_FragColor = vec4(vec3(0.85, 1.0, 0.35) * a, 1.0); }',
    });
    const flies = new THREE.Points(ffg, ffm);
    flies.frustumCulled = false;
    flies.userData.noAO = true;
    flies.raycast = () => {};
    scene.add(flies);

    // ---- 腳下的地方、天空、腳印 ----
    const place = makePlace(), env = makeEnv(LANDS, K.land, [0.105, 0.135, 0.205]), prints = makePrints(), pool = makePool(), drops = makeDrops(), tree = makeRoot();
    scene.add(place.root, env.root, prints.mesh, pool, drops.mesh, tree);
    const zoomOf = () => Math.min(1.35, Math.max(0.42, (U1() / 4) ** 0.5));
    const clearOf = (B) => { let z = 0; const p = B.d.skin.p; for (let i = 2; i < p.length; i += 9) z = Math.max(z, p[i]); return z + 0.25; }; // 植物離身體多遠
    const setPlace = () => place.set(S.variant, K.land, K.plant, clearOf(model.B), null);
    env.set(K.land, zoomOf());
    env.mix(1);
    scene.environment = env.lightMap(ctx.renderer, K.land);
    const sunDir = new THREE.Vector3(...V.sun.pos).normalize();
    const frame = () => {
      tall = model.B.d.height;
      const p = model.B.d.skin.p; // 對準身體的正中間（從鼻子到尾巴），脖子長的頭才不會跑出畫面
      let lo = 1e9, hi = -1e9;
      for (let i = 0; i < p.length; i += 12) (lo = Math.min(lo, p[i])), (hi = Math.max(hi, p[i]));
      midX = (lo + hi) / 2 + (phone() ? 0.35 : 0.15);
      Object.assign(V.cam, {r: [Math.max(1.85, tall * 0.5 + 0.62), 1.6], rh: [phone() ? Math.max(3.75, (hi - lo) * 0.44) : 4.9, 2.0]}); // 手機窄，身體長的要站遠一點，鼻子和尾巴才不會碰到邊
    };
    frame();
    setPlace();

    // 橫直切換後依新寬度重新取景。看部位特寫時保留使用者的鏡頭。
    let narrow = phone();
    addEventListener('resize', () => {
      if (narrow === phone()) return;
      narrow = phone();
      frame();
      if (!S.selected && !S.layer && !F.tall && !F.mo) ctx.goHome();
    }, ctx.sig);

    // ---- 換一種 ----
    $('#extraTop').innerHTML = `<div class="vrow kinds"><div class="variant" id="variant" role="group"><span class="seg-ind"></span>${ORDER.map((id) => `<button data-v="${id}"${id === ORDER[0] ? ' class="on"' : ''}><span></span></button>`).join('')}</div></div>`;
    const kindBtns = [...app.querySelectorAll('#variant button')];
    const moveInd = () => {
      const g = $('#variant'), on = g.querySelector('button.on'), ind = g.querySelector('.seg-ind');
      ind.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
      ind.style.width = on.offsetWidth + 'px';
      ind.style.height = on.offsetHeight + 'px';
      const box = g.parentElement;
      box.scrollTo({left: on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2, behavior: still.matches ? 'auto' : 'smooth'});
    };
    let want = ORDER[0];
    const settled = () => F.amp < 0.03 && F.wk < 0.02;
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
        B = await model.load(id);
        if (B.from !== S.variant) B.pair = await model.pairFor(S.variant, id); // 等的時候已經換成別種了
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
      if (F.walk) stopWalk();
      F.act = F.do = null;
      if (babyOn) setBaby(false);
      F.next = {id, B, quiet, quick};
      if (!F.mo && (settled() || quick || still.matches)) startKind(); // 走到一半、正在做動作：先站好再變
      sound.whoosh(true);
    };
    // 從現在這隻慢慢變成下一隻，大小照真的比例：
    // 換成小的，先原地縮小，鏡頭再靠近；換成大的，鏡頭先退遠，再看牠長大。（鏡頭遠近＝動物和地面一起縮放）
    const startKind = () => {
      const {id, B: got, quiet, quick} = F.next, B = got.B;
      if (got.from !== S.variant) { // 對應表是別一對的：重新拿（已經下載過，馬上就好）
        F.next = null;
        if (id === S.variant) return;
        model.pairFor(S.variant, id).then((pair) => { if (!F.dead && want === id) F.next = {id, B: {B, pair, from: S.variant}, quiet, quick}; }).catch(() => {});
        return;
      }
      F.next = null;
      if (id === S.variant) return;
      const u0 = U1(), r = u0 / B.d.S; // 新的這隻是舊的幾倍大
      K = KINDS[id];
      S.variant = id;
      F.act = F.do = null;
      F.wk = 0;
      prints.clear();
      model.rig.solve(pose0());
      model.morphStart(B, got.pair);
      env.set(K.land, zoomOf());
      frame();
      const far = Math.min(1, Math.abs(Math.log(r)) / 1.6);
      F.mo = {t: 0, r: Math.min(r, 1 / r), grow: r > 1, morph: 1.3 + 0.6 * far, fly: 0.2 + 0.9 * far, hold: 0.1 + 0.25 * far, set: false};
      if (still.matches || quick) endKind();
      if (S.selected) ctx.select(null);
      ctx.renderTexts();
      F.walkM = F.steps = 0;
      later(() => !S.layer && !F.tall && !S.selected && ctx.goHome(), 60);
      if (!quiet) later(() => S.variant === id && sayPair(...K.hi), 350);
    };
    const newGround = () => {
      if (F.mo.set) return;
      F.mo.set = true;
      scene.environment = env.lightMap(ctx.renderer, K.land);
      setPlace();
    };
    const endKind = () => {
      if (!F.mo) return;
      newGround();
      model.morphStep(1);
      model.morphEnd();
      model.root.scale.setScalar(1);
      place.root.scale.setScalar(1);
      F.ground = 1;
      env.mix(1);
      F.mo = null;
      F.rest = 0.9;
    };
    const stepKind = (dt) => {
      const m = F.mo;
      m.t += Math.min(dt, 0.05) * (F.next ? 3 : 1); // 又按了別種：快一點變完
      const flyAt = m.grow ? 0 : m.morph + m.hold, morphAt = m.grow ? m.fly + m.hold * 0.5 : 0;
      const fly = smooth(clamp01((m.t - flyAt) / m.fly)), e = smooth(clamp01((m.t - morphAt) / m.morph));
      const at = (k) => m.r ** k;
      model.morphStep(e);
      env.mix(e);
      if (e >= 0.5) newGround();
      model.root.scale.setScalar(m.grow ? at(fly - e) : at(e - fly));
      place.root.scale.setScalar(m.grow ? (m.set ? 1 : at(fly)) : m.set ? at(1 - fly) : 1);
      F.ground = smooth(clamp01((Math.abs(e - 0.5) - 0.04) / 0.3)); // 樹在中間換：舊的收掉、新的長出來
      if (m.t >= m.morph + m.fly + m.hold) endKind();
    };
    for (const b of kindBtns)
      b.addEventListener('click', () => {
        sound.unlock();
        sound.pop(560 + kindBtns.indexOf(b) * 70);
        if (F.tall) handlers.tall();
        setKind(b.dataset.v);
      });

    // ---- 比大小：四隻和一個小朋友照真的比例站在一起，點哪一隻就換成那一隻 ----
    const SC = 1, line = new THREE.Group(); // 1 公尺＝1 單位
    line.visible = false;
    scene.add(line);
    // [前後 x, 左右 z]（公尺）；手機窄，排成三排
    const WIDE = {eleph: [0.9, 1.2], bear: [-4.0, -0.4], capy: [6.7, -0.6], chimp: [4.9, -0.6], kid: [-6.3, -0.6]};
    const SLIM = {eleph: [-0.3, 4.2], bear: [0.2, 0.2], capy: [1.35, -2.6], chimp: [-0.3, -2.6], kid: [-1.6, -2.6]};
    const names = document.createElement('div');
    names.className = 'tallnames over';
    names.hidden = true;
    names.innerHTML = ORDER.map((id) => `<button data-k="${id}"><b></b><span></span></button>`).join('') + '<i class="kid"><b></b></i>';
    app.appendChild(names);
    const group = {};
    // 115 公分的小朋友
    const kid = new THREE.Group();
    {
      const mat = (c) => new THREE.MeshStandardMaterial({color: c, roughness: 0.8});
      const add = (g, m, x, y, z, s) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); s && o.scale.set(...s); o.castShadow = true; kid.add(o); return o; };
      const skin = mat('#e0ac86'), hair = mat('#2b211c'), shirt = mat('#f2b632'), pant = mat('#3d5a86'), shoe = mat('#f4f1ea'), cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);
      add(new THREE.SphereGeometry(0.115, 24, 18), skin, 0, 1.02, 0, [0.95, 1.08, 0.92]);
      add(new THREE.SphereGeometry(0.124, 24, 18, 0, 6.3, 0, 1.75), hair, -0.012, 1.035, 0, [1, 1.06, 0.98]);
      add(cap(0.105, 0.24), shirt, 0, 0.72, 0, [0.82, 1, 1.12]);
      for (const s of [1, -1]) { add(cap(0.058, 0.36), pant, 0, 0.29, 0.07 * s); add(cap(0.045, 0.09), shoe, 0.03, 0.045, 0.07 * s).rotation.z = 1.57; const a = add(cap(0.036, 0.32), skin, 0.02, 0.72, 0.17 * s); a.rotation.x = -0.18 * s; if (s < 0) (a.position.y = 0.98), (a.position.z = -0.2), (a.rotation.x = 2.75), (kid.userData.arm = a); }
      kid.scale.setScalar(SC);
      line.add(kid);
    }
    const loadLine = async () => {
      for (const id of ['eleph', 'bear', 'chimp', 'capy']) {
        if (group[id]) continue;
        const g = await model.buildSmall(id);
        if (F.dead) return;
        g.userData.k = SC / g.userData.B.d.S;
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
      setBtn('tall', on, on ? ['看一隻', 'Just one'] : ['比大小', 'Sizes']);
      if (on) {
        for (const g of Object.values(group)) g.userData.t = 0;
        const asp = innerWidth / innerHeight, slim = asp < 0.9, w = slim ? 6.6 : 16;
        F.slim = slim;
        ctx.look(slim ? [0, 1.5, 0.8] : [0.35, 1.6, 0], Math.max(slim ? 14 : 12, w / (2 * Math.tan((16 * Math.PI) / 180) * Math.min(asp, 1.7))), slim ? [0.10, 0.52, -1] : [0.10, 0.30, -1]);
      } else ctx.goHome();
    };
    const pickTall = (id) => {
      sound.pop(620);
      setTall(false);
      if (id === want) sayPair(...K.hi);
      else setKind(id, {quick: true}); // 剛剛就看著牠，直接換，不用再從上一隻變
    };
    for (const b of names.querySelectorAll(':scope > button')) b.addEventListener('click', () => pickTall(b.dataset.k));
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

    // ---- 寶寶：站在大人前腳旁邊，照真的大小 ----
    const babyAt = new THREE.Vector3();
    const layBaby = () => {
      const B = model.B, len = K.baby * U1(), z = -(Math.abs(B.d.joints[22][2]) + len * 0.34 + (S.variant === 'eleph' ? 0.75 : 0.62));
      babyAt.set(B.d.joints[22][0] + len * 0.12 + (S.variant === 'eleph' ? 0.7 : 0.55), 0, z);
      F.babyLen = len;
    };
    const setBaby = (on) => {
      babyOn = on;
      setBtn('baby', on);
      if (on) {
        model.setBaby(model.B);
        layBaby();
      } else if (S.selected === 'baby') ctx.select(null);
    };
    const chirp = () => {
      sound.pop(1100);
      later(() => sound.pop(1350), 170);
    };
    const lookBaby = () => {
      const s = Math.max(F.babyLen * 1.55, 1.5), free = Math.max(0.3, ctx.freeHeight()), asp = innerWidth / innerHeight;
      ctx.look([babyAt.x, Math.max(0.5, F.babyLen * 0.38), babyAt.z + 0.25], Math.max((s * (phone() ? 0.95 : 1.25)) / (2 * Math.tan((16 * Math.PI) / 180) * free), (s * 1.25) / (2 * Math.tan((16 * Math.PI) / 180) * asp)), [0.62, 0.24, -0.75]);
    };

    // 北極熊站直後超過原鏡位的兩倍高度。起身前先拉遠，落地後回到原視角。
    // 手動旋轉或縮放時立即交還控制權。
    const cancelStand = () => { F.standView = null; };
    ctx.controls.addEventListener('start', cancelStand);
    const frameStand = () => {
      const at = ctx.controls.target, offset = ctx.camera.position.clone().sub(at);
      F.standView ??= {at: at.toArray(), dist: offset.length(), dir: offset.normalize().toArray()};
      const half = Math.tan(ctx.camera.fov * Math.PI / 360);
      const dist = Math.max(tall * 1.28 / (half * Math.max(.35, ctx.freeHeight())), 3.65 / (half * ctx.camera.aspect));
      ctx.look([-1.13, tall * 1.04, 0], dist, [.62, .10, -.79]);
    };

    const leave = () => {
      if (F.tall) setTall(false);
      if (S.layer) ctx.setLayer(0);
    };
    const stopWalk = () => {
      F.walk = false;
      setBtn('walk', false, ['走路', 'Walk']);
    };
    const handlers = {
      tall: () => {
        endKind();
        if (F.tall) return setTall(false);
        if (S.layer) ctx.setLayer(0);
        if (S.xray) app.querySelector('[data-act="xray"]').click();
        if (S.selected) ctx.select(null);
        ctx.hideSidecards();
        if (F.walk) stopWalk();
        if (babyOn) setBaby(false);
        setTall(true);
        loadLine().catch(() => {});
        sayPair('比比看，誰最大？誰最小？大象的肩膀大約 3 公尺高，卡皮巴拉只到小朋友的腰。', 'Who is biggest? Who is smallest? An elephant’s shoulder is about 3 meters high. A capybara only comes up to a child’s waist.');
      },
      walk: () => {
        endKind();
        if (F.walk) {
          stopWalk();
          sound.boop();
          return;
        }
        leave();
        if (S.selected) ctx.select(null);
        if (babyOn) (setBaby(false), ctx.goHome());
        F.walk = true;
        F.act = F.do = null;
        F.walkM = F.steps = 0;
        $('#hint').classList.add('gone');
        $('#drive').hidden = false;
        setBtn('walk', true, ['停下來', 'Stop']);
        sound.pop(700);
        sayPair(...K.walk);
      },
      roar: () => {
        endKind();
        leave();
        F.do = {A: CALL[S.variant], roar: true};
        sayPair(...CRY[S.variant]);
      },
      best: () => {
        endKind();
        leave();
        if (S.selected) ctx.select(null);
        if (F.walk) stopWalk();
        if (babyOn) (setBaby(false), ctx.goHome());
        F.do = {A: BEST[S.variant], best: true};
        sayPair(...K.go);
      },
      baby: () => {
        const on = !babyOn;
        endKind();
        leave();
        if (F.walk) stopWalk();
        F.do = null;
        setBaby(on);
        F.babyT = on ? 0 : -1;
        if (on) {
          chirp();
          ctx.select('baby', {fly: false});
          later(() => babyOn && lookBaby(), phone() ? 130 : 60);
        } else {
          sound.boop();
          ctx.goHome();
        }
      },
    };

    const startAct = (id, side) => {
      if (still.matches || F.walk || F.mo || F.next || F.tall || babyOn || F.act?.big) return;
      F.act = {A: ACTS[id], id, t: 0, s: side || (Math.random() < 0.5 ? -1 : 1)};
      F.lastAct = id;
    };
    if (location.protocol === 'file:') window.__act = (id, s = 1, t = 0) => ((F.act = {A: ACTS[id] || (id === 'roar' ? CALL[S.variant] : BEST[S.variant]), id, t, s, big: true, hold: t > 0}), (F.ak = 1)); // 本機檢查動作用
    if (location.protocol === 'file:') (window.__F = F), (window.__m = model), (window.__kind = (id) => setKind(id, {quiet: true, quick: true})), (window.__look = (...a) => ctx.look(...a));

    const PRT = {bear: [1.05, 1.0, 3, 3], capy: [0.62, 0.56, 2, 2], eleph: [0.64, 0.70, 4, 4], chimp: [1.05, 0.72, 6, 5]}; // 腳印：[後腳多大, 前腳多大, 後腳形狀, 前腳形狀]
    const printC = new THREE.Color(), printN = new THREE.Color('#0a1020');
    /** 這一格的姿勢 */
    const pose = (dt, flat) => {
      const P = pose0(), G = GAIT[S.variant], R = REACH[S.variant], h = H(), kind = S.variant, wob = still.matches ? 0 : 1;
      if (F.walk && (S.layer || F.tall || babyOn)) stopWalk();
      const stop = F.mo || F.next;
      F.amp = Math.abs((stop ? 0 : 1) - F.amp) < 0.01 ? (stop ? 0 : 1) : approach(F.amp, stop ? 0 : 1, stop ? 7 : 2.2, dt);
      const go = F.walk && !stop ? 1 : 0;
      F.wk = Math.abs(go - F.wk) < 0.01 ? go : approach(F.wk, go, stop ? 9 : 2.6, dt);
      const w = F.wk * flat * wob;
      // 按了絕招／叫一聲：站好就開始
      if (F.do && !stop && (F.do.roar || F.wk < 0.05)) {
        F.act = {A: F.do.A, t: 0, s: Math.random() < 0.5 ? -1 : 1, big: true, roar: F.do.roar, n: 0};
        F.do = null;
        F.rest = 1.6;
        if (F.act.roar) sound.animal(kind);
        else if (kind === 'bear' && !still.matches) frameStand();
      }
      const calm = !F.walk && F.wk < 0.05 && !stop && !F.tall && !babyOn && wob && flat > 0.999;
      if (calm && !F.act && (F.rest -= dt) < 0) {
        const list = IDLE[kind].filter((id) => id !== F.lastAct && (!S.selected || id === 'look'));
        startAct(list[(Math.random() * list.length) | 0] || 'look');
        F.rest = 0.8 + Math.random() * 1.8;
      }
      if (F.act) {
        const a = F.act, okay = a.big ? !stop && flat > 0.5 : calm;
        if (!a.hold) a.t += dt * (wob || 1);
        F.ak = approach(F.ak, okay ? 1 : 0, 10, dt);
        if (a.hold) F.ak = 1;
        const p = pose0();
        a.A.f(a.t, a.s, p, R, h);
        addPose(P, p, F.ak * (wob || (a.big ? 0.6 : 0)));
        for (; a.A.hits && a.A.hits[a.n || 0] < a.t && okay; a.n = (a.n || 0) + 1) kind === 'bear' ? sound.thud(1.1) : kind === 'chimp' ? sound.knock(a.n % 2 ? 0.92 : 1) : sound.splash(1.4);
        if (a.t > a.A.d || (!okay && F.ak < 0.02)) (F.act = null), (F.ak = 0);
      } else F.ak = 0;
      // 站著也一直在動一點點：呼吸、重心、尾巴尖、頭
      const s = wob * (1 - 0.6 * w), T = F.t;
      const resp = T * ({bear: 1.17, capy: 1.83, eleph: .81, chimp: 1.52}[kind]) + .12*Math.sin(T*.71);
      P.breath += (Math.sin(resp)+.14*Math.sin(2*resp-.41)) * s;
      P.z += 0.016 * h * Math.sin(T * 0.55) * s * (1 - w);
      P.roll += 0.010 * Math.sin(T * 0.55 + 0.4) * s * (1 - w);
      P.y -= 0.010 * h * (0.5 + 0.5 * Math.sin(resp + 1)) * s;
      P.ny += (0.09 * Math.sin(T * 0.37) + 0.05 * Math.sin(T * 0.83 + 2)) * s * R.turn;
      P.np += 0.025 * Math.sin(resp - 0.6) * s + 0.03 * Math.sin(T * 0.43) * s;
      P.hy += 0.05 * Math.sin(T * 0.61 + 1) * s;
      P.ty += 0.09 * Math.sin(T * 0.29) * s;
      P.earR += (0.05 * Math.sin(T * 0.9) + 0.03 * Math.sin(T * 2.3)) * s; P.earL += (0.05 * Math.sin(T * 0.9 + 0.8) + 0.03 * Math.sin(T * 2.1 + 2)) * s;
      if (kind === 'eleph') { P.earF += 0.12 * (0.5 + 0.5 * Math.sin(T * 1.15)) * s; if (!P.kq) P.kq = T * 1.1; P.kw += 0.045 * s; P.kc += 0.12 * Math.sin(T * 0.47) * s; P.ky += 0.06 * Math.sin(T * 0.6) * s; }
      // 走路
      const before = F.ph, sp = 0.4 + 0.6 * w;
      if (w > 0.001) {
        F.ph += (dt / G.T) * sp;
        const m = stride(G) * h * (dt / G.T) * sp * w;
        F.wx += m;
        F.walkM += m / U1();
        walkAt(P, F.ph, G, h, w, kind);
        // 邊走邊看看旁邊
        P.ny += R.turn * 0.28 * Math.sin(T * 0.5) * (Math.sin(T * 0.19) > 0 ? 1 : 0.25) * w;
        const off = G.ph, pr = PRT[kind];
        for (let k = 0; k < 4; k++) {
          if (Math.floor(F.ph + off[k]) === Math.floor(before + off[k]) || w < 0.4) continue;
          const [x, z] = model.rig.foot(k), sg = Math.sign(z), f = k % 2;
          prints.add(x + (G.s * h) / 2 + F.wx - (f ? 0.02 : -0.05) - (kind === 'chimp' && !f ? 0.3 : 0), z - sg * G.in * h, -sg * (kind === 'chimp' ? 0.25 : 0.08), pr[f], pr[2 + f] === 6 && sg > 0 ? 7 : pr[2 + f]);
          if (!f) F.steps++;
          sound.thud(kind === 'eleph' ? (f ? 0.5 : 0.8) : kind === 'bear' ? 0.4 : 0.16);
        }
      }
      // 看寶寶：低頭轉過去，偶爾碰碰牠
      F.baby = approach(F.baby, babyOn ? 1 : 0, 2.2, dt);
      if (F.baby > 0.002) {
        const e = F.baby * flat, n = 0.5 + 0.5 * Math.sin(T * 0.8);
        P.pitch += R.low[0] * 0.5 * e;
        P.np += R.low[1] * (0.62 - 0.10 * n) * e;
        P.hp += R.low[2] * 0.8 * e;
        P.ny += R.turn * 0.80 * e + 0.05 * Math.sin(T * 0.6) * e;
        P.hy += 0.22 * e;
        P.hr -= 0.12 * e;
        if (kind === 'eleph') { P.kp += (0.42 + 0.06 * n) * e; P.ky += (0.55 + 0.10 * Math.sin(T * 0.9)) * e; P.kc += 0.25 * n * e; P.earF += 0.2 * e; } // 象媽媽用鼻子摸摸小象
      }
      scalePose(P, flat * F.amp);
      return P;
    };
    const inner = model.pieces.filter((p) => ctx.layerOf[p.id] > 1 && p.id !== 'teeth');
    const tip = new THREE.Vector3(), root = new THREE.Vector3(), dir = new THREE.Vector3(), one = new THREE.Vector3();
    /** 拿手好戲的道具：水豚的池子、大象噴的水、黑猩猩敲的樹根 */
    const props = (dt, vis, night) => {
      const a = F.act?.A === BEST[S.variant] ? F.act : null, kind = S.variant, k = a ? sm(a.t / 0.6) * sm((a.A.d + 0.2 - a.t) / 0.8) * F.ak : 0;
      F.prop = a?.hold ? k : approach(F.prop || 0, k, 9, dt);
      const e = F.prop * vis, wob = still.matches ? 0 : 1;
      // 水池
      const inW = kind === 'capy' ? (a ? sm((a.t - 1.2) / 1.0) * sm((7.2 - a.t) / 0.9) * F.ak : 0) : 0;
      F.sink = a?.hold ? inW : approach(F.sink || 0, inW, 12, dt);
      const u = pool.material.uniforms;
      pool.visible = kind === 'capy' && e > 0.01;
      if (pool.visible) {
        pool.position.set(0.2, 0.015, 0);
        pool.scale.setScalar(4.6 * Math.max(0.02, sm(e)));
        u.uK.value = Math.min(1, e * 2); u.uT.value = F.t * wob; u.uN.value = night; u.uA.value = F.sink;
        u.uB.value.set(-1.5, 0, 2.3, 0.85);
      }
      if (!F.mo && !F.tall) model.root.position.y = -DIVE * F.sink * flatK;
      model.U.uWet.value = approach(model.U.uWet.value, F.sink > 0.5 ? 1 : 0, F.sink > 0.5 ? 5 : 0.35, dt);
      if (a && kind === 'capy') {
        if (a.t > 1.5 && !a.p1) (a.p1 = 1), sound.splash(1.2), splash(0.6, 90);
        if (a.t > 6.6 && !a.p2) (a.p2 = 1), sound.splash(0.8), splash(0.5, 60);
        if (a.t > 7.15 && a.t < 8.1 && !a.hold) drops.emit(one.set(0.3 + Math.random() * 1.4, 2.4, (Math.random() - 0.5) * 1.6), dir.set(0, 1.5, (Math.random() - 0.5) * 9), 7, 2.6, 0.045); // 甩水
      }
      // 大象：水從鼻子尖端噴出來
      if (a && kind === 'eleph' && a.t > 2.65 && a.t < 4.6 && !a.hold) {
        const S1 = U1();
        model.rig.carry(36, [2.60 * S1, 0.158 * S1, 0], tip);
        // 照落點反推要噴多快：飛過頭頂，落在背上（0.3 到 -0.9），一陣一陣的
        const T = 0.82, to = -0.3 + 0.6 * Math.sin(a.t * 5), v = 1 + 0.05 * Math.sin(a.t * 23);
        dir.set((to - tip.x) / T, (3.8 - tip.y + 4.75 * T * T) / T, -tip.z / T).multiplyScalar(v);
        const n = Math.round(Math.min(dt, 0.05) * 1000);
        drops.emit(tip, dir, n, 0.62, 0.05); drops.emit(tip, dir, n, 1.25, 0.026);
      }
      // 黑猩猩：板根從地上長出來
      tree.visible = kind === 'chimp' && e > 0.01;
      if (tree.visible) tree.position.set(ROOT_X, -9 * (1 - sm(e)), 0);
      drops.m.uniforms.uH.value = ctx.canvas.height * 1.7; drops.m.uniforms.uN.value = night;
      drops.update(dt, kind === 'eleph' ? backOf : null);
    };
    const backOf = (x, z) => { const u = (x + 0.35) / 2.15, w = z / 1.12, r = u * u * u * u + w * w; return r < 1 ? 2.3 + 1.5 * Math.sqrt(1 - r) : -1; };
    const DIVE = 2.12, ROOT_X = 2.42;
    let flatK = 1;
    const splash = (k, n) => { for (let i = 0; i < n; i++) { const w = Math.random() * 6.28; drops.emit(one.set(0.3 + 2.3 * Math.cos(w), 0.05, 1.0 * Math.sin(w)), dir.set(Math.cos(w) * 1.4, 2.6 * (0.6 + k), Math.sin(w) * 1.8), 1, 1.2, 0.06); } };

    return {
      handlers,
      ownsPick: () => {
        const v = F.ownUp;
        F.ownUp = false;
        return v;
      },
      onPick: (id) => {
        if (id === 'windpipe') return sound.animal(S.variant);
        if (id === 'baby') return chirp();
        const kind = S.variant, a = {head: 'look', eyes: 'look', mouth: 'yawn', teeth: 'yawn', ears: kind === 'eleph' ? 'flap' : 'ears', tail: 'shake', legs: 'stretch', arms: kind === 'chimp' ? 'scratch' : 'step', claws: 'step', back: 'stretch', belly: kind === 'chimp' ? 'scratch' : 'shake'}[id];
        if (a && !S.layer) startAct(kind === 'eleph' && a === 'shake' ? 'flap' : kind === 'eleph' && a === 'stretch' ? 'step' : a);
        else if (['trunk', 'tusks'].includes(id) && !S.layer && !F.walk && !babyOn) startAct('curl');
      },
      renderTexts() {
        for (const b of kindBtns) b.firstElementChild.innerHTML = HP(KINDS[b.dataset.v].short);
        $('#variant').setAttribute('aria-label', L('換一種動物', 'Choose an animal'));
        for (const b of names.querySelectorAll(':scope > button')) (b.querySelector(':scope > b').innerHTML = HP(KINDS[b.dataset.k].short)), (b.querySelector(':scope > span').innerHTML = `${KINDS[b.dataset.k].len}<u> ${HP(['公尺', 'm'])}</u>`);
        names.querySelector('.kid > b').innerHTML = HP(['小朋友', 'A child']);
        setBtn('best', false, K.best);
        requestAnimationFrame(moveInd);
      },
      update(dt, ex) {
        F.t += dt;
        const flat = 1 - clamp01(ex * 3), wob = still.matches ? 0 : 1, night = smooth(S.nightK || 0);
        if (F.mo) stepKind(dt);
        if (!F.mo && F.next && settled()) startKind();

        // ---- 比大小 ----
        if (F.tall) {
          if (S.layer || S.xray || ex > 0.002) setTall(false);
          const cam = ctx.camera, r = ctx.canvas.getBoundingClientRect(), at = F.slim ? SLIM : WIDE;
          const put = (el, x, y, z) => {
            pv.set(x, y, z).project(cam);
            const half = (el.querySelector('b')?.offsetWidth || 90) / 2 + 6; // 名字不要超出畫面
            el.style.transform = `translate(${Math.min(r.width - half, Math.max(half, ((pv.x + 1) / 2) * r.width))}px, ${((1 - pv.y) / 2) * r.height}px)`;
          };
          for (const [i, id] of ORDER.entries()) {
            const g = group[id], b = names.children[i], [x, z] = at[id];
            b.classList.toggle('in', !!g);
            if (!g) continue;
            const B = g.userData.B;
            put(b, x * SC, B.d.height * g.userData.k + 0.10, z * SC);
            g.userData.t += dt;
            const s = wob ? 1 - Math.exp(-6 * g.userData.t) * Math.cos(g.userData.t * 10) : 1;
            g.scale.set(g.userData.k, g.userData.k * Math.max(0.01, s), g.userData.k);
            g.position.set(x * SC, 0, z * SC);
            // 每一隻照自己的節奏呼吸、看旁邊、擺尾巴
            const P = pose0(), T = F.t * 0.9 + i * 2.1, R = REACH[id];
            P.breath = Math.sin(T * 1.25) * wob;
            P.ny = R.turn * (0.45 * sm(Math.sin(T * 0.45) * 1.6) - 0.35 * sm(-Math.sin(T * 0.45 + 0.5) * 1.6)) * wob;
            P.np = 0.05 * Math.sin(T * 0.7) * wob;
            P.earR = P.earL = 0.08 * Math.sin(T * 1.7) * wob;
            if (id === 'eleph') { P.earF = 0.22 * (0.5 + 0.5 * Math.sin(T * 1.6)) * wob; P.kw = 0.08 * wob; P.kq = T; }
            P.jaw = 0.25 * sm(Math.sin(T * 0.31) * 6 - 5) * wob;
            g.userData.rig.solve(P);
          }
          const [kx, kz] = at.kid;
          kid.position.set(kx * SC, 0, kz * SC);
          kid.rotation.y = 1.2;
          kid.userData.arm.rotation.x = 2.75 + 0.25 * Math.sin(F.t * 6) * wob;
          put(names.lastElementChild, kx * SC, 1.25 * SC + 0.05, kz * SC);
        }

        // ---- 姿勢 ----
        const seeIn = S.xrayK > 0.01 || ex > 0.002 || S.layer > 0;
        flatK = flat;
        if (!F.tall) model.rig.solve(pose(dt, flat));
        if (F.standView) {
          if (F.tall || babyOn || S.selected || S.layer || F.mo || F.next || S.variant !== 'bear') cancelStand();
          else if (F.act?.A !== BEST.bear || F.act.t >= 5.46) {
            const {at, dist, dir} = F.standView;
            ctx.look(at, dist, dir);
            cancelStand();
          }
        }
        model.U.uT.value = wob ? F.t : 0;
        model.U.uPx.value = (2 * Math.tan((ctx.camera.fov * Math.PI) / 360)) / Math.max(1, ctx.canvas.height);
        // 短暫換視線，兩次之間凝視同一點。停用動態效果時維持直視。
        const gaze = model.U.uGaze.value;
        const glance = Math.tanh(9 * Math.sin(F.t*1.52 + .67*Math.sin(F.t*.84)));
        gaze.set(.055*glance*wob, .032*Math.tanh(7*Math.sin(F.t*1.14+.8))*wob);
        F.blinkT = (F.blinkT ?? 2) - dt;
        if (F.blinkT < -0.26) F.blinkT = 1.8 + Math.random() * 4;
        model.U.uBlink.value = Math.max(F.blinkT < 0 && wob ? sm(-F.blinkT/.085)*sm((.26+F.blinkT)/.16) : 0, 0.55 * (F.sink || 0)); // 泡水的時候瞇著眼睛
        if (!seeIn) for (const p of inner) p.obj.visible = false; // 裡面看不到，不用畫

        model.dress();

        // ---- 寶寶 ----
        if (babyOn) {
          F.babyT += dt;
          const bb = model.baby, T = F.t, hop = wob * Math.max(0, Math.sin(T * 0.75)) ** 8, P = pose0(), R = REACH[S.variant], h = H();
          bb.body.position.copy(babyAt);
          bb.body.rotation.y = 0.50 + 0.16 * Math.sin(T * 0.4) * wob;
          // 抬頭看大人，叫幾聲，踏踏腳
          const cry = wob * Math.max(0, Math.sin(T * 0.62 + 1)) ** 8;
          P.np = (0.16 + 0.10 * Math.sin(T * 1.1) * wob) * (S.variant === 'eleph' ? 0.6 : 1);
          P.hp = 0.08;
          P.ny = -0.50 * R.turn + 0.35 * R.turn * Math.sin(T * 0.7) * wob;
          P.hr = 0.14 * Math.sin(T * 1.7) * wob;
          P.jaw = 0.30 * cry * (0.6 + 0.4 * Math.sin(T * 14));
          P.ty = 0.2 * Math.sin(T * 1.3) * wob;
          P.breath = Math.sin(T * 2.4) * wob;
          P.earR = (0.10 * Math.sin(T * 1.9) + 0.3 * hop) * wob; P.earL = (0.10 * Math.sin(T * 1.7 + 1) + 0.3 * hop) * wob;
          if (S.variant === 'eleph') { P.kq = T * 2.6; P.kw = 0.22 * wob; P.kp = 0.35 + 0.35 * Math.sin(T * 0.9) * wob; P.kc = 0.6 * Math.sin(T * 1.3) * wob; P.ky = 0.3 * Math.sin(T * 1.1) * wob; P.earF = 0.25 + 0.2 * Math.sin(T * 2.2) * wob; }
          P.y = -0.03 * h * Math.abs(Math.sin(T * 9)) * hop;
          P.z = 0.025 * h * Math.sin(T * 2.2) * wob;
          for (const [i, q] of [[1, 1], [3, -1]]) P.legs[i].y = 0.14 * h * Math.max(0, q * Math.sin(T * 9)) * hop;
          bb.rig.solve(P);
          const reading = S.selected === 'baby';
          if (F.reading && !reading && !S.selected && phone()) later(() => babyOn && lookBaby(), 120); // 手機關掉說明卡：地方變大，重新對一次
          F.reading = reading;
        } else F.reading = false;

        // ---- 地方、天空、影子 ----
        F.envK = approach(F.envK ?? 1, F.tall ? 0 : 1, 6, dt);
        const vis = (1 - clamp01(ex * 4)) * F.envK;
        ctx.shadeMat.opacity *= 1 + 1.3 * vis;
        moon.intensity = 4.2 * night;
        setDay(1 - night);
        rim.intensity = 1.46 - 0.72 * night;
        place.update((1 - clamp01(ex * 6)) * (F.tall ? 0 : 1) * F.ground, 0, F.wx, ctx.camera.position, ctx.controls.target, wob ? F.t : 0);
        env.update({k: vis, night, t: wob ? F.t : 0, camera: ctx.camera, dolly: F.mo ? model.root.scale.x : 1, sun: sunDir, walk: F.wx});
        prints.update(F.wx, dt, env.u.uK.value * F.ground * 0.62, printC.set(PRINT[K.land]).lerp(printN, night));
        props(dt, 1 - clamp01(ex * 4), night);
        ffm.uniforms.uT.value = F.t;
        ffm.uniforms.uH.value = ctx.canvas.height;
        F.fly = approach(F.fly ?? 0, (K.land === 'wetland' || K.land === 'forest') && wob ? 1 : 0, 3, dt);
        ffm.uniforms.uK.value = night * vis * F.fly;
        flies.visible = ffm.uniforms.uK.value > 0.01;

        // ---- 數字 ----
        if (!$('#drive').hidden) {
          $('#dWalk').textContent = F.walkM < 10 ? F.walkM.toFixed(1) : Math.round(F.walkM);
          $('#dStep').textContent = F.steps;
          $('#dKid').textContent = Math.round(F.walkM / 0.45);
          F.idleT = F.walk ? 0 : F.idleT + dt;
          if (F.idleT > 2.5) $('#drive').hidden = true;
        }
      },
      dispose() {
        babyOn = false;
        F.dead = true;
        ctx.controls.removeEventListener('start', cancelStand);
        ctx.app.classList.remove('tall', 'wild');
      },
    };
  },
};
export default V;
