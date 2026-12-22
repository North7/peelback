// No.05 皇帝企鵝。第一隻動物：沒有燈光，專屬按鈕是「游泳」和「寶寶」。
import {buildPenguin, preload} from './model.js';
import {PARTS, SPEC, partText} from './data.js';
import {smooth, approach, clamp01, HP} from '../kit/app.js';

export const PENGUIN_ICON = '<svg viewBox="0 0 24 24"><path d="M12 2.8c-2.6 0-4.1 1.9-4.1 4.4 0 1.7-.5 2.9-1.3 4.6-.8 1.6-1.1 3-1.1 4.3 0 3 2.7 4.7 6.5 4.7s6.5-1.7 6.5-4.7c0-1.3-.300-2.7-1.1-4.3-.8-1.7-1.3-2.9-1.3-4.6 0-2.5-1.5-4.4-4.1-4.4z"/><path d="M12 10c-2.3 1.3-3.3 3.4-3.3 5.8 0 2 1.3 3.2 3.3 3.2s3.3-1.2 3.3-3.2c0-2.4-1-4.5-3.3-5.8z"/><path d="M10.8 6.9h2.4L12 8.6z"/></svg>';
const ICONS = {
  swim: '<svg viewBox="0 0 24 24"><path d="M2.5 17.5c1.6 0 1.6 1.2 3.2 1.2s1.6-1.2 3.2-1.2 1.6 1.2 3.2 1.2 1.6-1.2 3.2-1.2 1.6 1.2 3.2 1.2 1.6-1.2 3-1.2"/><path d="M3.5 12.5c3-4 8-6 13-5l4 1.3-3.6 1.6c-3.4 2.6-8.4 3.8-13.4 2.1z"/><path d="M10.5 11.5l-2 3.2"/></svg>',
  chick: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4.3"/><path d="M8.3 10.3c-1.9 1.5-2.8 3.5-2.8 5.5 0 3 2.5 4.7 6.5 4.7s6.5-1.7 6.5-4.7c0-2-.900-4-2.8-5.5"/><path d="M11 8.6h2l-1 1.3z"/></svg>',
};
const DEG = Math.PI / 180;
let chickOn = false; // 寶寶在不在（present 要用，換頁時 setup 會歸零）
const FAST = 15; // 游泳快轉的倍數

export default {
  id: 'penguin',
  name: ['皇帝企鵝', 'Emperor penguin'],
  PARTS,
  partText,
  noDim: ['chick'], // 看寶寶的時候，大企鵝不要變淡
  present: (id) => id !== 'chick' || chickOn,
  build: buildPenguin,
  preload,
  str: {
    explode: ['剝開', 'Peel'],
    assemble: ['變回來', 'Put back'],
    hint: ['用手指轉一轉、兩指放大，點牠的身體看介紹', 'Drag to spin, pinch to zoom, tap its body to learn more'],
  },
  subtitle: () => ['皇帝企鵝', 'Emperor penguin'],
  facts() {
    const row = (dt, dd, small) => `<div><dt>${HP(dt)}</dt><dd>${dd}${small ? `<small>${HP(small)}</small>` : ''}</dd></div>`;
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
  sun: {pos: [7, 12, -7], ext: 6},
  ao: 0.12,
  groundMarks: '',
  groundFade: ['0.8, 0.8', '3.5, 12.0'],
  cam: {min: 1.6, max: 40, home: [0.8, 0.13, -0.6], explode: [0.7, 0.3, -0.7], r: [2.5, 1.0], rh: [1.7, 1.8], target: () => [0, 2.12, 0], tight: true},
  actions: [
    {id: 'swim', icon: ICONS.swim, label: ['游泳', 'Swim']},
    {id: 'chick', icon: ICONS.chick, label: ['寶寶', 'Baby']},
  ],
  panel: [
    {id: 'dDepth', label: ['公尺深', 'meters deep']},
    {id: 'dMin', label: ['分鐘', 'minutes']},
    {id: 'd101', label: ['座台北 101', 'Taipei 101s']},
  ],
  panelNote: ['快轉播放', 'Sped up'],

  setup(ctx) {
    const {model, S, $, scene, THREE, sound, sayPair, setBtn, later} = ctx;
    chickOn = false;
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const F = {swim: false, up: false, k: 0, depth: 0, min: 0, pitch: 0, flap: 0, t: 0, bend: 0, far: 1, close: false, idleT: 0, chickT: -1};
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
    const dp = Array.from({length: NB}, () => ({x: rnd() * 26 - 13, y: rnd() * 14 - 5, z: rnd() * 18 - 9, r: 0.008 + rnd() * 0.02}));
    const NP = 46;
    const bubM = new THREE.MeshStandardMaterial({color: '#eafaff', roughness: 0.05, transparent: true, opacity: 0.55, depthWrite: false});
    const bubs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), bubM, NP);
    const bp = Array.from({length: NP}, () => ({a: rnd(), y: rnd() - 0.5, z: rnd() - 0.5, r: 0.015 + rnd() * 0.035, s: 0.35 + rnd() * 0.5}));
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
    const surfM = new THREE.MeshBasicMaterial({color: '#e9fbff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false});
    const surf = new THREE.Mesh(new THREE.CircleGeometry(30, 40), surfM);
    surf.rotation.x = Math.PI / 2;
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
      swim: () => {
        if (S.layer) ctx.setLayer(0);
        if (S.selected) ctx.select(null);
        F.swim = !F.swim;
        F.up = false;
        if (F.swim) {
          if (chickOn) setChick(false);
          F.min = 0;
          ctx.goHome();
        }
        setBtn('swim', F.swim, F.swim ? ['上岸', 'Get out'] : ['游泳', 'Swim']);
        $('#drive').hidden = false;
        sound.whoosh(F.swim);
        sayPair(F.swim ? '跳進水裡，翅膀一拍一拍，往下潛。' : '往上游，回到冰上。', F.swim ? 'Into the water! Flap, flap, down it dives.' : 'Up we go, back to the ice.');
      },
      chick: () => {
        if (S.layer) ctx.setLayer(0);
        const on = !chickOn;
        if (on && F.swim) handlers.swim();
        setChick(on);
        F.chickT = on ? 0 : -1;
        if (on) {
          chirp();
          ctx.select('chick', {fly: false});
          // 鏡頭蹲低一點，看得到肚子下面和爸爸低下來的頭
          // 手機的說明卡占了下面一半，企鵝要往上擺
          const phone = innerWidth < 620;
          ctx.look([0.15, phone ? 1.5 : 1.9, 0], phone ? 17.5 : 10.5, [0.86, 0.07, -0.5]);
        } else sound.boop();
      },
    };
    const chickHold = model.parts.chick.pieces[0].obj;
    const inner = model.pieces.filter((p) => ctx.layerOf[p.id] > 1);

    return {
      handlers,
      onPick: (id) => id === 'chick' && chirp(),
      update(dt, ex) {
        F.t += dt;
        const flat = 1 - clamp01(ex * 3);
        // ---- 潛水（時間快轉）：每秒大約 2 公尺，到了最深的紀錄就平平地游，八分鐘左右往上 ----
        F.k = approach(F.k, F.swim || F.depth > 6 ? 1 : 0, F.swim ? 2.2 : 3.2, dt);
        const fast = dt * FAST;
        let pitchT = -4;
        if (F.swim && F.k > 0.7) {
          F.min += fast / 60;
          if (F.min > 8) F.up = true;
          if (F.up) {
            F.depth = Math.max(0, F.depth - 2 * fast);
            pitchT = 26;
            if (F.depth === 0) handlers.swim();
          } else if (F.depth < SPEC.depth - 0.5) {
            const near = Math.min(1, (SPEC.depth - F.depth) / 60 + 0.05);
            F.depth = Math.min(SPEC.depth, F.depth + 2 * fast * near);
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
        const wob = still.matches ? 0 : 1;
        const a = (-90 + F.pitch) * DEG * k;
        const roll = Math.sin(F.t * 0.7) * 0.10 * k * wob;
        const sway = Math.sin(F.t * 0.9) * 0.012 * (1 - k) * flat * wob;
        model.att.rotation.set(sway + roll, 0, a);
        // 轉軸在身體中間；游泳時輕輕上下浮
        const c = Math.cos(a), s = Math.sin(a);
        model.att.position.set(s * mid, mid - c * mid + (0.03 * Math.sin(F.t * 1.3) * wob) * k, 0);
        // 翅膀：站著貼在身邊（偶爾抖一抖），游泳時往兩側張開，用寬的那一面上下划。
        // 拍五下、滑行一下；往下划比往上收用力；翼尖慢半拍，所以會彎；前緣順著划的方向壓下去，才像在推水。
        const beats = (F.flap / (2 * Math.PI)) % 6.5;
        const glide = smooth((beats - 4.6) / 0.5) * (1 - smooth((beats - 6) / 0.5));
        F.flap += dt * (F.up ? 5.6 : 4.8) * (0.4 + 0.6 * k) * (1 + 0.25 * glide) * wob;
        const amp = wob * (1 - 0.92 * glide);
        const phase = (lag) => F.flap - lag + 0.28 * Math.sin(F.flap - lag);
        const shake = wob * Math.max(0, Math.sin(F.t * 0.45)) ** 14 * (1 - k) * flat;
        const cheer = F.chickT >= 0 && F.chickT < 1.6 && wob ? Math.sin((Math.PI * F.chickT) / 1.6) : 0;
        const seeIn = S.xrayK > 0.01 || ex > 0.002 || S.layer > 0;
        const still0 = k < 0.001 && shake < 0.002 && !cheer;
        if (!still0 || !F.wingRest || seeIn !== F.wingIn)
          model.setWings((s, q, slope) => {
            const lag = 0.75 * s * s;
            const open = shake * (0.10 + 0.05 * Math.sin(F.t * 8 - s * 1.4)) + cheer * (0.22 + 0.13 * Math.sin(F.chickT * 13 - s * 1.4));
            q.setFromAxisAngle(XAX, -open * (0.6 + 0.4 * s));
            if (k < 0.001) return;
            const p = phase(lag), up = Math.cos(p), v = Math.sin(p); // up：1＝舉到最高；v：正的＝正在往下划
            const flapA = amp * (-0.08 - 0.72 * up * (0.82 + 0.3 * s)) + (1 - amp) * -0.10;
            const twist = amp * (v > 0 ? 0.46 : 0.34) * v * (0.3 + 0.7 * s) + 0.06;
            const sweep = 0.42 + 0.16 * s - 0.13 * amp * v + 0.32 * glide * (0.5 + 0.5 * s);
            wq1.setFromAxisAngle(YAX, flapA).multiply(wq2.setFromAxisAngle(XAX, sweep)).multiply(WING_OUT).multiply(wq2.setFromAxisAngle(YAX, twist)).multiply(wq2.setFromAxisAngle(XAX, slope * 0.85));
            q.slerp(wq1, k);
          }, seeIn);
        F.wingRest = still0;
        F.wingIn = seeIn;
        // 翅膀往下划，身體就被抬起來一點、往前衝一點
        const push = -Math.cos(phase(0.55)) * amp * k;
        model.att.position.y += 0.014 * push;
        model.att.rotation.z += 0.022 * Math.sin(phase(0.3)) * amp * k;
        // 腳往後收
        for (const f of model.pivots.feet) f.g.rotation.z = -78 * DEG * k + Math.sin(F.t * 2.2 + f.side) * 0.06 * k * wob;
        // 脖子：游泳往前看；有寶寶時低頭看牠
        let bT = (F.swim || F.k > 0.4 ? (F.up || !F.swim ? 54 : 74) * DEG : 0) + (chickOn && F.k < 0.3 ? -40 * DEG : 0);
        if (ex > 0.02 && S.layer) bT = 0;
        F.bend = Math.abs(bT - F.bend) < 0.003 ? bT : approach(F.bend, bT, S.layer ? 9 : 2.6, dt);
        model.setBend(F.bend, seeIn);
        // 裡面的東西：沒有剝開、沒有透視時看不到，不用畫
        if (!seeIn) for (const p of inner) p.obj.visible = false;
        // 寶寶：左右搖、上下點
        if (F.chickT >= 0) F.chickT += dt;
        if (chickOn && wob) {
          chickHold.rotation.z = Math.sin(F.t * 1.7) * 0.02 * flat;
          chickHold.position.y += Math.abs(Math.sin(F.t * 2.3)) * 0.003 * flat;
        }
        // 羽片：零件變淡時縮起來，只留貼圖
        for (const f of model.feathers) {
          const m = f.im.material, g = smooth((m.opacity - 0.7) / 0.28);
          f.grow.value = g;
          f.im.visible = g > 0.03;
        }

        // 一片羽毛在畫面上夠大（真的像素大約 40 以上）才長出來；之前只看貼圖和輪廓那一圈絨毛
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
        ctx.groundMat.uniforms.uFade.value = tk;
        if (tk > 0.001 || F.wet) ctx.ground.visible = tk < 0.97; // 平常不碰（拍封面時會把地板藏起來）
        F.wet = tk > 0.001;
        ctx.ground.position.y = -3 * tk * tk;
        ctx.shade.position.y = 0.001 - 3 * tk * tk;
        ctx.shadeMat.opacity *= 1 - tk;
        auroraM.uniforms.uK.value = smooth(S.nightK || 0) * (1 - tk);
        auroraM.uniforms.uT.value = F.t;
        moon.intensity = 1.5 * smooth(S.nightK || 0) * (1 - 0.6 * tk * dk);
        glow.intensity = 0.7 * auroraM.uniforms.uK.value;
        aurora.visible = auroraM.uniforms.uK.value > 0.01;
        sea.visible = tk > 0.02;
        if (sea.visible) {
          const v = 2.6 * tk, vy = Math.tan(F.pitch * DEG) * v;
          dotM.opacity = 0.35 * tk;
          dp.forEach((p, i) => {
            p.x -= v * dt;
            p.y -= vy * dt;
            if (p.x < -13) p.x += 26;
            if (p.y < -5) p.y += 14;
            if (p.y > 9) p.y -= 14;
            dots.setMatrixAt(i, M.compose(pv.set(p.x, p.y, p.z), q0, sv.setScalar(p.r)));
          });
          dots.instanceMatrix.needsUpdate = true;
          // 泡泡：從羽毛冒出來往後、往上飄；上浮時最多
          bubM.opacity = 0.55 * tk * (F.up || !F.swim ? 1 : 0.55 * (1 - 0.7 * dk) + 0.12);
          bp.forEach((p, i) => {
            p.a = (p.a + dt * p.s) % 1;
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
          surf.position.y = 4.6 + F.depth * 0.35;
          surfM.opacity = 0.5 * tk * (1 - smooth(F.depth / 45));
          surf.visible = surfM.opacity > 0.01;
        }
        // ---- 數字 ----
        if (!$('#drive').hidden) {
          $('#dDepth').textContent = Math.round(F.depth);
          $('#dMin').textContent = Math.floor(F.min);
          $('#d101').textContent = (F.depth / SPEC.tower101).toFixed(1);
          F.idleT = !F.swim && F.depth === 0 ? F.idleT + dt : 0;
          if (F.idleT > 2.5) $('#drive').hidden = true;
        }
      },
      dispose() {
        chickOn = false;
        ctx.app.classList.remove('deep');
      },
    };
  },
};

