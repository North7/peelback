// 臉上比體表網格還細的構造，沿著表面取樣。座標和身形一樣用公尺。
import {Mesh, nets, spindle, noise, ss, mix, smin} from '../dino/geo.mjs';
import {add, sub, nrm, cross, B} from './body.mjs';

const tone = (c, t) => c.map(v => v * t);
const bell = x => Math.exp(-x * x);

// 鼻頭在鼻樑前端，鼻翼包著往內上方凹的鼻道。三個半徑分別是前後、高度和半寬。
function nasalPad(put, nose) {
  const at = [...nose, 0], r = [.035, .035, .053], c = [.119, .108, .101];
  const local = (x, y, z) => [(x - at[0]) / r[0], (y - at[1]) / r[1], Math.abs(z) / r[2]];
  const opening = (u, v, w) => {
    const z = w - .54, y = v - .08 + z * .52 + .12 * (.9 - u);
    return Math.hypot((u - 1.04) / .72, z / .322, y / .225) - 1;
  };
  const shape = (x, y, z) => {
    const [u, v, w] = local(x, y, z);
    const wing = Math.hypot((u - .31) / .66, (w - .64) / .38, (v - .06) / .68) - 1;
    const bridge = (Math.abs(u) ** 2.4 + Math.abs(v + .12 * w * w) ** 2.3 + (w * (1.13 - .37 * v)) ** 2.5) ** .41 - 1;
    let pad = smin(bridge, wing, .27);
    pad += .106 * bell(w / .069) * ss(.21, -.48, v);
    return -smin(-pad, opening(u, v, w) * .32, .075);
  };
  const m = nets(shape, [add(at, r, -1.27), add(at, r, 1.27)], r[2] / 23);
  m.paint(p => {
    const q = local(...p), depth = ss(.022, .26, opening(...q));
    return tone(c, (.09 + .91 * depth) * (.80 + .25 * ss(-.5, .6, q[1]) + .14 * noise(...q)));
  }).skin(() => [[B.head, 1]]);
  put('head', 'dermis', m, {anchor: at});
}

// 從外往內找第一次碰到臉的位置，讓鬍鬚、唇緣和眼皮貼著各自的臉型。
function surface(F, p, dir, range) {
  let lo = 0, hi = range;
  if (F.eval(...p) > 0) return p;
  for (let i = 0; i < 16; i++) {
    const d = (lo + hi) * .5;
    if (F.eval(...add(p, dir, d)) < 0) lo = d;
    else hi = d;
  }
  return add(p, dir, lo);
}
const fibre = (p, v, bend, width, color) => {
  const stations = [0, .35, .68, 1].map(t => {
    const r = width * (1 - .95 * t);
    return [...add(add(p, v, t), bend, t * t), r, r, r];
  });
  return spindle(stations, 8, 5).paint(() => color).skin(() => [[B.head, 1]]);
};
function socket(F, both) {
  const {K, id} = F, f = nrm(K.eyeDir), rt = nrm(cross([0, 1, 0], f)), up = cross(f, rt), r = K.eyeR;
  const c = {bear: [.17,.139,.113], capy: [.24,.155,.09], chimp: [.177,.132,.111], eleph: [.278,.247,.226]}[id];
  const at = (x, y, z) => add(add(add(K.eye, rt, r*x), up, r*y), f, r*z);
  const m = new Mesh(), n = 56, layers = 8, elephant = id === 'eleph';
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, x = Math.cos(a), y = Math.sin(a);
    const tx = x * .83, ty = y * (y > 0 ? .41 : .36) - .065*x;
    const depth = Math.sqrt(1 - tx*tx - ty*ty);
    const start = at(tx, ty, depth + .017);
    const edge = surface(F, at(1.55*x, 1.18*y, -1.75), f, r*4);
    for (let j = 0; j <= layers; j++) {
      const t = j/layers, h = .097*bell((t-.21)/.16) - .046*bell((t-.56)/.10) - .32*t*t;
      const p = add(add(start, sub(edge, start), t), f, h*r);
      m.p.push(...p);
      m.c.push(...tone(c, .42 + .63*ss(.04,.38,t) - .26*bell((t-.56)/.085) + .15*bell((t-.24)/.12)));
      if (j === layers) continue;
      const q = i*(layers+1)+j, b = ((i+1)%n)*(layers+1)+j;
      m.i.push(q,q+1,b,b,q+1,b+1);
    }
    if (elephant && y > .2) {
      const reach = r*(.31 + .37*noise(i,3,2));
      const lash = fibre(start, add(add([0,0,0], f, reach), rt, x*r*.32), add([0,0,0], up, r*(.10+.18*y)), r*.024, [.128,.097,.075]);
      both('head','dermis',lash,start);
    }
  }
  m.normals().skin(() => [[B.head, 1]]);
  both('head','dermis',m,K.eye);
}

function vibrissae(F, both) {
  const capy = F.id === 'capy', count = capy ? 34 : 22;
  for (let i = 0; i < count; i++) {
    const t = (i*.618034)%1, h = noise(i*2.74,3,1), b = noise(i*.72,2,5);
    const x = capy ? .567+t*.055 : 1.231+t*.091;
    const y = capy ? .464+.047*h : 1.048+.038*h;
    const a = surface(F,[x,y,0],[0,0,1],.13);
    if (a[2] < .018) continue;
    const l = (capy ? .088 : .073) * (.52+.8*b);
    const shaft = fibre(add(a,[0,0,-.004]), [l*(t-.43),l*(h-.38)*.93,l], [-l*.32,-l*(.22+.36*b),-l*.10], (capy ? .00036 : .00040)*(.7+.6*h), capy ? tone([.42,.32,.24],.54+b) : [.56,.52,.44]);
    both('head','dermis',shaft,a);
  }
}

// 用多條沿嘴部曲線取樣的環構成上下唇，讓張口時各自跟著顎骨。
function lips(F, both, lineY) {
  const {K,id} = F, ape = id === 'chimp', capy = id === 'capy', x0 = K.mouth.from[0];
  const center = [x0, lineY(K,x0), 0], color = ape ? [.255,.187,.165] : capy ? [.208,.128,.085] : [.104,.086,.078];
  for (const side of [1,-1]) {
    const m = new Mesh(), n = 48, steps = 12, rad = ape ? .0045 : capy ? .0023 : .0030;
    for (let i=0;i<=n;i++) {
      const t=i/n, a=t*Math.PI*.5, dir=[Math.sin(a),0,Math.cos(a)];
      const at = d => { const p=add(center,dir,d); p[1]=lineY(K,p[0])+side*rad*.92; return p; };
      let l=0,h=.29;
      for(let j=0;j<17;j++) {
        const mid=(l+h)*.5;
        if(F.eval(...at(mid))<0)l=mid;else h=mid;
      }
      const p = at(l), k = ss(.04,.72,t), w=rad*(.25+.75*k)*(.92+.08*Math.cos(t*15));
      p[1]=lineY(K,p[0])+side*w*.71;
      for(let j=0;j<steps;j++){
        const b=j/steps*Math.PI*2, v=Math.sin(b), q=add(p,dir,w*(Math.cos(b)*(ape?1.1:.91)-.52-.64*(1-k)));
        q[1]+=w*v;
        if (ape) {
          q[1] += .00045 * Math.cos(t*Math.PI*2) - .0007 * bell((t-1)/.090);
          q[0] += .0016 * k * bell((t-.78)/.17);
        }
        m.p.push(...q);
        m.c.push(...tone(color, .32+.65*ss(-.71,.19,v*side)+.09*noise(55*t,v,side)));
        if(!i)continue;
        const ix=(i-1)*steps+j, iy=(i-1)*steps+(j+1)%steps;
        m.i.push(ix,ix+steps,iy,iy,ix+steps,iy+steps);
      }
    }
    m.normals().skin(()=>[[side>0?B.head:B.jaw,1]]);
    both('head','dermis',m,center);
  }
}
export function facialFeatures(F, put, both, lineY) {
  socket(F,both);
  if (F.id === 'eleph') return;
  if (F.id === 'bear') nasalPad(put, F.K.nose);
  lips(F,both,lineY);
  if (F.id !== 'chimp') vibrissae(F,both);
}
