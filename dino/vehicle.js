// No.06 恐龍，六種可以換（暴龍、三角龍、劍龍、腕龍、伶盜龍、甲龍）。沒有燈光，專屬按鈕是「走路」「叫一聲」「絕招」「寶寶」「比大小」。
import {buildDino, preload} from './model.js';
import {PARTS, partText} from './data.js';
import {ORDER, KINDS, FACTS, has} from './kinds.js';
import {LANDS, PRINT, makePlace, makePrints, makeFlyers, setDay} from './scene.js';
import {GAIT, ACTS, ACT_IDS, ROAR, BEST, REACH, stride, phases, walkAt, sm} from './moves.js';
import {pose0} from './rig.js';
import {makeEnv} from '../penguin/env.js';
import {smooth, approach, clamp01, HP, L} from '../kit/app.js';
import {DINO_ICON} from '../kit/icons.js';

const ICONS = {
  walk: '<svg viewBox="0 0 24 24"><path d="M8 20.500c-1.500 0-2.500-.900-2.500-2.300 0-1.500 1-2.700 2.500-2.700s2.500 1.200 2.500 2.700c0 1.400-1 2.300-2.500 2.300zM5 14.300l-.800-2.800M8 13.800v-3.300M11 14.300l.800-2.800"/><path d="M16.500 12c-1.300 0-2.200-.800-2.200-2 0-1.300.900-2.300 2.200-2.300s2.200 1 2.200 2.300c0 1.200-.900 2-2.200 2zM14 6.600l-.600-2.300M16.500 6.200V3.500M19 6.600l.600-2.300"/></svg>',
  roar: '<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.200l4.300 3.700V5.800L7.200 9.500z"/><path d="M15 9.200c1.300 1.600 1.300 4 0 5.600M17.700 6.700c2.700 3 2.700 7.600 0 10.600"/></svg>',
  best: '<svg viewBox="0 0 24 24"><path d="M12 3.500l2.200 5 5.300.600-4 3.700 1.100 5.400L12 15.500l-4.600 2.700 1.100-5.400-4-3.700 5.300-.600z"/></svg>',
  baby: '<svg viewBox="0 0 24 24"><path d="M12 3.500c3.300 0 6 4.600 6 9.200 0 4.300-2.500 7.300-6 7.300s-6-3-6-7.300c0-4.600 2.700-9.200 6-9.200z"/><path d="M6.300 11.500l2.900 1.900 2.800-2.400 2.800 2.400 2.900-1.900"/></svg>',
  size: '<svg viewBox="0 0 24 24"><path d="M3 20.500h18"/><rect x="4" y="5" width="9" height="12.500" rx="2.500"/><rect x="15.500" y="12" width="4.500" height="5.500" rx="1.800"/></svg>',
};
let babyOn = false, tall = 2.93; // 寶寶在不在、現在這隻多高（present 和鏡頭要用；換頁時 setup 會歸零）
let midX = 0;
const phone = () => innerWidth < 620;

const V = {
  id: 'dino',
  name: ['恐龍', 'Dinosaurs'],
  PARTS,
  partText,
  clearCard: ['baby'],
  noGlow: ['baby'],
  noDim: ['baby'],
  present: (id, kind) => (id === 'baby' ? babyOn : has(id, kind || ORDER[0])),
  build: buildDino,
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
      ${row(['體重', 'Weight'], `${about} <b>${f.kg}</b> ${S.variant === 'raptor' ? HP(['公斤', 'kg']) : HP(['公噸', 'tonnes'])}`, f.kgS)}
      ${row(['吃什麼', 'Food'], HP(f.eat), f.eatS)}
      ${row(['住在', 'Home'], HP(f.where))}
      ${row(['什麼時候', 'When'], HP(f.when), ['那時候還沒有人類', 'There were no people yet'])}
    </dl>
    <p class="src">${HP(['骨頭照博物館的骨架照片和論文做。肌肉照骨頭上的痕跡推測，內臟照鳥和鱷魚簡化，不是解剖圖。顏色、叫聲和動作沒有人看過，是照科學家的研究猜的。六種恐龍不是住在同一個年代：劍龍和腕龍，比暴龍早了大約 8000 萬年。', 'Bones follow museum skeletons and research papers. Muscles are inferred from marks on the bones, and organs are simplified from birds and crocodiles. Nobody has seen the colors, sounds or movements, so they are guesses based on research. These six did not all live together: Stegosaurus and Brachiosaurus lived about 80 million years before T. rex.'])}</p>`;
  },
  LAYERS: [
    {name: ['外面', 'Outside'], ids: ['head', 'eyes', 'mouth', 'horns', 'frill', 'plates', 'spikes', 'feathers', 'armor', 'club', 'back', 'belly', 'tail', 'legs', 'arms', 'sickle', 'baby']},
    {name: ['肌肉', 'Muscles'], ids: ['jawMuscle', 'neckMuscle', 'backMuscle', 'bellyMuscle', 'tailMuscle', 'thighMuscle', 'calfMuscle', 'armMuscle']},
    {name: ['骨頭', 'Bones'], ids: ['skull', 'jaw', 'teeth', 'neckBones', 'spine', 'ribs', 'gastralia', 'shoulder', 'armBones', 'hips', 'legBones', 'tailBones']},
    {name: ['肚子裡', 'Inside'], ids: ['brain', 'heart', 'lungs', 'airSacs', 'windpipe', 'gullet', 'stomach', 'liver', 'gut']},
  ],
  STACK: [
    {name: ['整隻', 'Whole'], say: ['變回一整隻恐龍。', 'A whole dinosaur again.'], icon: DINO_ICON.replace(/<\/?svg[^>]*>/g, '')},
    {name: ['外面', 'Outside'], say: ['第一層，外面。', 'Layer one: the outside.'], icon: '<path d="M4 8.500c2.700 0 2.700-3 5.300-3s2.700 3 5.300 3 2.700-3 5.400-3M4 13.500c2.700 0 2.700-3 5.300-3s2.700 3 5.300 3 2.700-3 5.400-3M4 18.500c2.700 0 2.700-3 5.300-3s2.700 3 5.300 3 2.700-3 5.400-3"/>'},
    {name: ['肌肉', 'Muscles'], say: ['第二層，肌肉。', 'Layer two: muscles.'], icon: '<path d="M5 19c-1.5-5 .500-11 4-14l3 .500-.500 3-2 .800c-.500 1.7-.300 2.9.300 4 2-1.9 6-2 8 .200 2 2.3 1 5.5-2 6.2-3 .700-7 .800-10.8-.700z"/>'},
    {name: ['骨頭', 'Bones'], say: ['第三層，骨頭。', 'Layer three: bones.'], icon: '<path d="M8.5 13.5l5-5c-.700-1.7.200-3.5 2-3.5 1.2 0 2 .800 2.1 1.9 1.1.100 1.9.900 1.9 2.1 0 1.8-1.8 2.7-3.5 2l-5 5c.700 1.7-.200 3.5-2 3.5-1.2 0-2-.800-2.1-1.9C5.8 17.5 5 16.7 5 15.5c0-1.8 1.8-2.7 3.5-2z"/>'},
    {name: ['裡面', 'Inside'], say: ['第四層，肚子裡。', 'Layer four: inside the body.'], icon: '<path d="M12 20S4.5 15.5 4.5 9.8C4.5 7.2 6.4 5.5 8.5 5.5c1.5 0 2.8.800 3.5 2.2.700-1.4 2-2.2 3.5-2.2 2.1 0 4 1.7 4 4.3C19.5 15.5 12 20 12 20z"/>'},
  ],
  LABEL_ORDER: ['baby', 'head', 'horns', 'frill', 'plates', 'armor', 'club', 'spikes', 'feathers', 'sickle', 'tail', 'back', 'arms', 'legs', 'belly', 'eyes', 'mouth',
    'jawMuscle', 'neckMuscle', 'tailMuscle', 'thighMuscle', 'backMuscle', 'armMuscle', 'calfMuscle', 'bellyMuscle', 'skull', 'teeth', 'ribs', 'neckBones', 'tailBones', 'legBones', 'armBones', 'hips', 'shoulder', 'jaw', 'spine', 'gastralia',
    'heart', 'stomach', 'lungs', 'gut', 'brain', 'liver', 'airSacs', 'windpipe', 'gullet'],
  XRAY_K: {head: 1, eyes: 0.6, mouth: 1, belly: 1, back: 1, tail: 1, legs: 1, arms: 1, horns: 0.55, frill: 0.8, plates: 0.6, spikes: 0.5, feathers: 0.85, armor: 0.9, club: 0.6, sickle: 0.2, baby: 0,
    backMuscle: 0.93, tailMuscle: 0.93, neckMuscle: 0.93, bellyMuscle: 0.95, thighMuscle: 0.93, calfMuscle: 0.93, armMuscle: 0.93, jawMuscle: 0.93},
  sun: {pos: [8, 11, -4], ext: 8.5, intensity: 3.52, fill: 0.30, env: 0.57},
  ao: 0.16, autoAO: false, // 樹和草太多：陰影效果開了一定太慢又關掉，白白卡兩秒多，所以不試
  groundMarks: '',
  groundFade: ['0.6, 0.6', '4.5, 15.0'],
  cam: {min: 1.4, max: 60, get home() { return phone() ? [0.80, 0.15, -0.58] : [0.60, 0.13, -0.79]; }, explode: [0.55, 0.26, -0.8], r: [2.1, 1.6], rh: [4.6, 2.0], target: (ex = 0) => [midX * (1 - ex), tall * (tall > 5 ? 0.55 : 0.48) + 0.3 * ex, 0], tight: true},
  actions: [
    {id: 'walk', icon: ICONS.walk, label: ['走路', 'Walk']},
    {id: 'best', icon: ICONS.best, label: ['咬一口', 'Bite']},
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

    // ---- 晚上：月光；地獄溪有螢火蟲（白堊紀的琥珀裡找得到） ----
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
    const place = makePlace(), env = makeEnv(LANDS, K.land, [0.105, 0.135, 0.205]), prints = makePrints(), flyers = makeFlyers();
    scene.add(place.root, env.root, prints.mesh, flyers);
    const zoomOf = () => Math.min(1.35, Math.max(0.42, (U1() / 4) ** 0.5));
    const clearOf = (B) => { let z = 0; const p = B.d.skin.p; for (let i = 2; i < p.length; i += 9) z = Math.max(z, p[i]); return z + 0.25; };
    const setPlace = () => place.set(K === KINDS[S.variant] ? S.variant : id0, K.land, U1(), clearOf(model.B), K.nest);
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
      Object.assign(V.cam, {r: [Math.max(1.85, tall * 0.5 + (tall > 5 ? 0.75 : 0.62)), 1.6], rh: [phone() ? Math.max(3.75, (hi - lo) * 0.44) : 4.9, 2.0]}); // 手機窄，身體長的要站遠一點，鼻子和尾巴才不會碰到邊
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
        const b = kindBtns.find((x) => x.dataset.v === id);
        b.style.setProperty('--p', 0);
        B = await model.load(id, (f) => b.style.setProperty('--p', f));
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
    // 另外五種先在背後一隻一隻準備好，按下去才不用等（省流量模式不先抓）
    later(async () => {
      if (navigator.connection?.saveData) return;
      for (const id of ORDER) {
        if (F.dead) return;
        await model.load(id).catch(() => {});
        await new Promise((r) => later(r, 250));
      }
    }, 1500);
    // 從現在這隻慢慢變成下一隻，大小照真的比例：
    // 換成小的，先原地縮小，鏡頭再靠近；換成大的，鏡頭先退遠，再看牠長大。（鏡頭遠近＝恐龍和地面一起縮放）
    const startKind = () => {
      const {id, B, quiet, quick} = F.next;
      F.next = null;
      if (id === S.variant) return;
      const u0 = U1(), r = u0 / B.d.S; // 新的這隻是舊的幾倍大
      K = KINDS[id];
      S.variant = id;
      F.act = F.do = null;
      F.wk = 0;
      prints.clear();
      model.rig.solve(pose0());
      model.morphStart(B);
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
      const flyAt = m.grow ? 0 : m.morph + m.hold, morphAt = m.grow ? m.fly * 0.5 : 0; // 鏡頭退到一半就開始長大，不要等
      const fly = smooth(clamp01((m.t - flyAt) / m.fly)), e = smooth(clamp01((m.t - morphAt) / m.morph));
      const at = (k) => m.r ** k;
      model.morphStep(e);
      env.mix(e);
      if (e >= 0.5) newGround();
      model.root.scale.setScalar(m.grow ? at(fly - e) : at(e - fly));
      place.root.scale.setScalar(m.grow ? (m.set ? 1 : at(fly)) : m.set ? at(1 - fly) : 1);
      F.ground = smooth(clamp01((Math.abs(e - 0.5) - 0.04) / 0.3)); // 樹在中間換：舊的收掉、新的長出來
      if (m.t >= (m.grow ? morphAt + m.morph + 0.05 : m.morph + m.fly + m.hold)) endKind();
    };
    for (const b of kindBtns)
      b.addEventListener('click', () => {
        sound.unlock();
        sound.pop(560 + kindBtns.indexOf(b) * 70);
        if (F.tall) handlers.tall();
        setKind(b.dataset.v);
      });

    // ---- 比大小：六隻和一個小朋友照真的比例站在一起，點哪一隻就換成那一隻 ----
    const SC = 0.5, line = new THREE.Group(); // 1 公尺＝0.5 單位
    line.visible = false;
    scene.add(line);
    // [前後 x, 左右 z]（公尺）；手機窄，排成四排
    const WIDE = {brachio: [2.6, 9], trex: [-13.4, 8], trike: [10.6, -1.6], stego: [1.7, -1.6], ankylo: [-6.6, -1.6], raptor: [-13.2, -1.6], kid: [-16.6, -1.6]};
    const SLIM = {brachio: [0.4, 16], trex: [0.6, 5], raptor: [-1.7, -12.4], kid: [-6.3, -12.4], trike: [4.4, -4], stego: [-4.8, -4], ankylo: [5.4, -12.4]};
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
      for (const id of ['brachio', 'trex', 'trike', 'stego', 'ankylo', 'raptor']) {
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
        const asp = innerWidth / innerHeight, slim = asp < 0.9, w = slim ? 10.6 : 20;
        F.slim = slim;
        ctx.look(slim ? [0, 1.9, 0.8] : [-0.9, 2.5, 1.2], Math.max(slim ? 24 : 18, w / (2 * Math.tan((16 * Math.PI) / 180) * Math.min(asp, 1.7))), slim ? [0.10, 0.52, -1] : [0.10, 0.30, -1]);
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

    // ---- 寶寶和巢：站在大人前腳旁邊，照真的大小 ----
    const babyAt = new THREE.Vector3(), nestAt = new THREE.Vector3();
    const layBaby = () => {
      const B = model.B, len = K.baby * U1(), R = place.nest.userData.R, fx = Math.min(B.J[8][0] * 0.80, B.J[29][0] + 1.1), z = -(clearOf(B) + 0.15);
      babyAt.set(fx + len * 0.1, 0, z - len * 0.35 - 0.15);
      nestAt.set(fx - len * 0.45 - R * 0.9, 0, z - R * 0.62);
      F.babyLen = len;
      F.babyR = R;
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
      sound.pop(1300);
      later(() => sound.pop(1550), 170);
    };
    const lookBaby = () => {
      const s = Math.max(F.babyLen * 1.2 + F.babyR * 0.85, 1.1), free = Math.max(0.3, ctx.freeHeight()), asp = innerWidth / innerHeight;
      ctx.look([babyAt.x - F.babyR * 0.45, Math.max(0.5, F.babyLen * 0.45), (babyAt.z + nestAt.z) / 2 + 0.2], Math.max((s * (phone() ? 0.95 : 1.25)) / (2 * Math.tan((16 * Math.PI) / 180) * free), (s * 1.25) / (2 * Math.tan((16 * Math.PI) / 180) * asp)), [0.66, 0.26, -0.72]);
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
        sayPair('比比看，誰最大？誰最小？腕龍大約 20 公尺長，伶盜龍只有大約 2 公尺。找找看，小朋友在哪裡？', 'Who is biggest? Who is smallest? Brachiosaurus was about 20 meters long. Velociraptor was only about 2. Can you find the child?');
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
        if (model.B.d.free) sayPair('左腳，右腳，尾巴抬高高。看看牠的腳印！', 'Left foot, right foot, tail up high. Look at its footprints!');
        else sayPair('四隻腳輪流走，一次只抬起一隻，站得很穩。', 'Four feet take turns. It lifts them one at a time, so it stays steady.');
      },
      roar: () => {
        endKind();
        leave();
        F.do = {A: ROAR, roar: true};
        sayPair('恐龍怎麼叫，沒有人聽過。科學家猜，可能是閉著嘴，發出低低的聲音。', 'Nobody has heard a dinosaur. Scientists think some made deep sounds with their mouths closed.');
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
    if (location.protocol === 'file:') window.__act = (id, s = 1, t = 0) => ((F.act = {A: ACTS[id] || (id === 'roar' ? ROAR : BEST[S.variant]), id, t, s, big: true, hold: t > 0}), (F.ak = 1)); // 本機檢查動作用
    if (location.protocol === 'file:') window.__F = F;

    const PRT = {trex: [0.86, 0, 0], trike: [0.66, 0.55, 2], stego: [0.60, 0.48, 2], brachio: [0.72, 0.60, 2], raptor: [0.86, 0, 1], ankylo: [0.52, 0.46, 2]};
    const printC = new THREE.Color(), printN = new THREE.Color('#0a1020');
    /** 這一格的姿勢 */
    const pose = (dt, flat) => {
      const P = pose0(), G = GAIT[S.variant], R = REACH[S.variant], h = H(), free = model.B.d.free, wob = still.matches ? 0 : 1;
      if (F.walk && (S.layer || F.tall || babyOn)) stopWalk();
      const stop = F.mo || F.next;
      F.amp = Math.abs((stop ? 0 : 1) - F.amp) < 0.01 ? (stop ? 0 : 1) : approach(F.amp, stop ? 0 : 1, stop ? 16 : 2.2, dt); // 換別種時很快站好，按下去馬上看得到開始變
      const go = F.walk && !stop ? 1 : 0;
      F.wk = Math.abs(go - F.wk) < 0.01 ? go : approach(F.wk, go, stop ? 18 : 2.6, dt);
      const w = F.wk * flat; // 減少動態時自己按了走路還是要走
      // 按了絕招／叫一聲：站好就開始
      if (F.do && !stop && (F.do.roar || F.wk < 0.05)) {
        F.act = {A: F.do.A, t: 0, s: Math.random() < 0.5 ? -1 : 1, big: true, roar: F.do.roar, n: 0};
        F.do = null;
        F.rest = 1.6;
        if (F.act.roar) sound.roar(S.variant === 'raptor' ? 2.6 : S.variant === 'brachio' ? 0.72 : S.variant === 'trex' ? 0.85 : 1.15);
      }
      const calm = !F.walk && F.wk < 0.05 && !stop && !F.tall && !babyOn && wob && flat > 0.999;
      if (calm && !F.act && (F.rest -= dt) < 0) {
        const list = ACT_IDS.filter((id) => id !== F.lastAct && (!S.selected || id === 'look'));
        startAct(list[(Math.random() * list.length) | 0] || 'look');
        F.rest = 0.8 + Math.random() * 1.8;
      }
      if (F.act) {
        const a = F.act, okay = a.big ? !stop && flat > 0.5 : calm;
        if (!a.hold) a.t += dt * (wob || 1);
        F.ak = approach(F.ak, okay ? 1 : 0, 10, dt);
        if (a.hold) F.ak = 1;
        const p = pose0();
        a.A.f(a.t, a.s, p, R, S.variant, h);
        add(P, p, F.ak * (wob || (a.big ? 0.6 : 0)));
        for (; a.A.hits && a.A.hits[a.n || 0] < a.t && okay; a.n = (a.n || 0) + 1) S.variant === 'brachio' ? sound.crunch() : S.variant === 'trex' ? sound.crunch(1) : S.variant === 'raptor' ? sound.thud(0.3) : sound.whoosh(true);
        if (a.t > a.A.d || (!okay && F.ak < 0.02)) (F.act = null), (F.ak = 0);
      } else F.ak = 0;
      // 站著也一直在動一點點：呼吸、重心、尾巴尖、頭
      const s = wob * (1 - 0.6 * w), T = F.t;
      P.breath += Math.sin(T * 1.25) * s;
      P.z += 0.016 * h * Math.sin(T * 0.55) * s * (1 - w);
      P.roll += 0.010 * Math.sin(T * 0.55 + 0.4) * s * (1 - w);
      P.y -= 0.010 * h * (0.5 + 0.5 * Math.sin(T * 1.25 + 1)) * s;
      P.ny += (0.09 * Math.sin(T * 0.37) + 0.05 * Math.sin(T * 0.83 + 2)) * s * R.turn;
      P.np += 0.025 * Math.sin(T * 1.25 - 0.6) * s + 0.03 * Math.sin(T * 0.43) * s;
      P.hy += 0.05 * Math.sin(T * 0.61 + 1) * s;
      if (P.wave < 0.02) P.wp = T * 0.9;
      P.wave += 0.028 * s;
      P.ty += 0.09 * Math.sin(T * 0.29) * s;
      P.arm += 0.05 * Math.sin(T * 1.25) * s;
      P.jaw += 0.006 * (0.5 + 0.5 * Math.sin(T * 1.25)) * s;
      // 走路
      const before = F.ph, sp = 0.4 + 0.6 * w;
      if (w > 0.001) {
        F.ph += (dt / G.T) * sp;
        const m = stride(G) * h * (dt / G.T) * sp * w;
        F.wx += m;
        F.walkM += m / U1();
        walkAt(P, F.ph, G, h, w, free);
        // 邊走邊看看旁邊
        P.ny += R.turn * 0.28 * Math.sin(T * 0.5) * (Math.sin(T * 0.19) > 0 ? 1 : 0.25) * w;
        const off = phases(free), pr = PRT[S.variant];
        for (let k = 0; k < 4; k++) {
          if (free && k % 2) continue;
          if (Math.floor(F.ph + off[k]) === Math.floor(before + off[k]) || w < 0.4) continue;
          const [x, z] = model.rig.foot(k), sg = Math.sign(z);
          prints.add(x + (G.s * h) / 2 + F.wx - (k % 2 ? 0.02 : -0.05), z - (free ? sg * 0.05 * h : 0), (free ? -sg * 0.06 : -sg * 0.12), pr[k % 2], pr[2]);
          if (k % 2 === 0) F.steps++;
          sound.thud(S.variant === 'raptor' ? 0.14 : k % 2 ? 0.55 : 1);
        }
      }
      // 看寶寶：低頭轉過去，偶爾碰碰牠
      F.baby = approach(F.baby, babyOn ? 1 : 0, 2.2, dt);
      if (F.baby > 0.002) {
        const e = F.baby * flat, big = S.variant === 'brachio' ? 0.86 : 0.74, n = 0.5 + 0.5 * Math.sin(T * 0.8);
        P.pitch += R.low[0] * big * e * 0.8;
        P.np += R.low[1] * (big - 0.10 * n) * e;
        P.hp += R.low[2] * e;
        P.ny += R.turn * 0.62 * e + 0.06 * Math.sin(T * 0.6) * e;
        P.hr -= 0.12 * e;
        P.tp -= R.low[0] * 0.6 * e;
      }
      scale(P, flat * F.amp);
      return P;
    };
    const add = (P, q, k) => {
      for (const n in q) {
        if (n === 'legs') q.legs.forEach((l, i) => { for (const c in l) P.legs[i][c] += l[c] * k; });
        else if (n === 'wp') q.wp && (P.wp = q.wp);
        else P[n] += q[n] * k;
      }
    };
    const scale = (P, k) => {
      if (k > 0.999) return;
      for (const n in P) if (n === 'legs') P.legs.forEach((l) => { for (const c in l) l[c] *= k; });
      else if (n !== 'wp') P[n] *= k;
    };
    const inner = model.pieces.filter((p) => ctx.layerOf[p.id] > 1 && p.id !== 'teeth');
    const fuzzB = () => model.baby.meshes.fuzz;

    return {
      handlers,
      ownView: () => !!F.tall, // 比大小的時候鏡頭自己管
      ownsPick: () => {
        const v = F.ownUp;
        F.ownUp = false;
        return v;
      },
      onPick: (id) => {
        if (id === 'windpipe') return sound.roar(1);
        if (id === 'baby') return chirp();
        const a = {head: 'look', eyes: 'look', mouth: 'yawn', teeth: 'yawn', tail: 'tail', legs: 'step', arms: 'step', back: 'stretch', belly: 'shake', feathers: 'stretch', frill: 'shake', armor: 'shake'}[id];
        if (a && !S.layer) startAct(a);
        else if (['horns', 'plates', 'spikes', 'sickle', 'club'].includes(id) && !S.layer && !F.walk && !babyOn) F.do = {A: BEST[S.variant]};
      },
      renderTexts() {
        for (const b of kindBtns) b.firstElementChild.innerHTML = HP(KINDS[b.dataset.v].short);
        $('#variant').setAttribute('aria-label', L('換一種恐龍', 'Choose a dinosaur'));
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
          if (S.layer || S.xray) setTall(false);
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
            const B = g.userData.B, hx = id === 'trike' ? 0.8 : 0;
            put(b, x * SC + hx, (id === 'brachio' ? 3.0 : B.d.height) * g.userData.k + 0.10, z * SC); // 腕龍的名字放在背上，頭太高會碰到上面的按鈕
            g.userData.t += dt;
            const s = wob ? 1 - Math.exp(-6 * g.userData.t) * Math.cos(g.userData.t * 10) : 1;
            g.scale.set(g.userData.k, g.userData.k * Math.max(0.01, s), g.userData.k);
            g.position.set(x * SC, 0, z * SC);
            // 每一隻照自己的節奏呼吸、看旁邊、擺尾巴
            const P = pose0(), T = F.t * 0.9 + i * 2.1, R = REACH[id];
            P.breath = Math.sin(T * 1.25) * wob;
            P.ny = R.turn * (0.45 * sm(Math.sin(T * 0.45) * 1.6) - 0.35 * sm(-Math.sin(T * 0.45 + 0.5) * 1.6)) * wob;
            P.np = 0.05 * Math.sin(T * 0.7) * wob;
            P.wave = 0.06 * wob;
            P.wp = T * 1.3;
            P.jaw = 0.3 * sm(Math.sin(T * 0.31) * 6 - 5) * wob;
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
        if (!F.tall) model.rig.solve(pose(dt, flat));
        // 短暫換視線，兩次之間凝視同一點。停用動態效果時維持直視。
        const gaze = model.U.uGaze.value;
        const glance = Math.tanh(9 * Math.sin(F.t*1.52 + .67*Math.sin(F.t*.84)));
        gaze.set(.055*glance*wob, .032*Math.tanh(7*Math.sin(F.t*1.14+.8))*wob);
        F.blinkT = (F.blinkT ?? 2) - dt;
        if (F.blinkT < -0.26) F.blinkT = 1.8 + Math.random() * 4;
        model.U.uBlink.value = F.blinkT < 0 && wob ? Math.sin((Math.PI * -F.blinkT) / 0.26) : 0;
        if (!seeIn) for (const p of inner) p.obj.visible = false; // 裡面看不到，不用畫

        // ---- 絨毛：剝開、透視、變身的時候收起來 ----
        const skinM = model.parts.back.meshes[0].material, fz = model.fuzzy;
        fz.visible = !!model.B.fuzz && !F.mo && ex < 0.002 && !S.layer && S.xrayK < 0.02 && skinM.opacity > 0.97;
        if (fz.visible) {
          const n = ctx.camera.position.distanceTo(ctx.controls.target) < 9 ? model.NF : 9;
          fz.geometry.instanceCount = n;
          fz.material.userData.setLayers(fz, n);
        }

        // ---- 寶寶 ----
        F.nest = approach(F.nest, babyOn ? 1 : 0, 5, dt);
        if (babyOn) {
          F.babyT += dt;
          const bb = model.baby, T = F.t, hop = wob * Math.max(0, Math.sin(T * 0.75)) ** 8, P = pose0(), R = REACH[S.variant], h = H();
          bb.body.position.copy(babyAt);
          bb.body.position.y += 0;
          bb.body.rotation.y = 0.55 + 0.18 * Math.sin(T * 0.4) * wob;
          // 抬頭看大人，叫幾聲，踏踏腳
          const cry = wob * Math.max(0, Math.sin(T * 0.62 + 1)) ** 8;
          P.np = 0.22 + 0.12 * Math.sin(T * 1.1) * wob + (S.variant === 'brachio' ? 0 : 0.10);
          P.hp = 0.12;
          P.ny = -0.55 * R.turn + 0.35 * Math.sin(T * 0.7) * wob;
          P.hr = 0.14 * Math.sin(T * 1.7) * wob;
          P.jaw = 0.42 * cry * (0.6 + 0.4 * Math.sin(T * 14));
          P.wave = 0.10 * wob;
          P.wp = T * 5;
          P.ty = 0.2 * Math.sin(T * 1.3) * wob;
          P.breath = Math.sin(T * 2.4) * wob;
          P.y = -0.05 * h * Math.abs(Math.sin(T * 9)) * hop;
          P.z = 0.03 * h * Math.sin(T * 2.2) * wob;
          P.arm = 0.3 * hop;
          P.legs[0].y = 0.16 * h * Math.max(0, Math.sin(T * 9)) * hop;
          P.legs[2].y = 0.16 * h * Math.max(0, -Math.sin(T * 9)) * hop;
          bb.rig.solve(P);
          fuzzB().visible = !!model.B.fuzz;
          place.nest.position.copy(nestAt);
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
        place.update((1 - clamp01(ex * 6)) * (F.tall ? 0 : 1) * F.ground, F.nest * flat * F.ground, F.wx, ctx.camera.position, ctx.controls.target, wob ? F.t : 0);
        env.update({k: vis, night, t: wob ? F.t : 0, camera: ctx.camera, dolly: F.mo ? model.root.scale.x : 1, sun: sunDir, walk: F.wx});
        prints.update(F.wx, dt, env.u.uK.value * F.ground * 0.62, printC.set(PRINT[K.land]).lerp(printN, night));
        flyers.userData.update(F.t, vis, night);
        ffm.uniforms.uT.value = F.t;
        ffm.uniforms.uH.value = ctx.canvas.height;
        F.fly = approach(F.fly ?? 0, K.land === 'creek' && wob ? 1 : 0, 3, dt);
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
        ctx.app.classList.remove('tall', 'wild');
      },
    };
  },
};
export default V;
