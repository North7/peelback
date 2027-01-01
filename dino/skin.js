// 恐龍的表面：鱗片和皺褶的貼圖（網頁打開時算出來）、皮膚、眼睛、羽毛、角、骨頭、肌肉的材質。
import * as THREE from 'three';
import {furry} from '../penguin/fur.js';
import {offload} from '../kit/work.js';

// 可平鋪的高度場。鱗片用不等大的圓頂，皮褶用拉長的多層噪聲，兩者的走向分開控制。
// RG 保存坡度，B 保存高度，A 保存角質色差或細粒。縮小時讓 mipmap 一起濾掉微小凹凸。
const N = 512;
/** 只算數字，不碰 three.js：可以搬到背後去算（kit/work.js） */
function relief(scales, seed, N) {
  let r=seed;
  const rnd=()=> (r=r*16807%2147483647)/2147483647;
  const noise=Float32Array.from({length:N*N},rnd);
  const fade=x=>x*x*(3-2*x);
  const mix=(a,b,t)=>a+(b-a)*t;
  function sample(x,y,w,h=w) {
    const u=x*w, v=y*h, i=Math.floor(u), j=Math.floor(v);
    const a=(i+w)%w,b=(a+1)%w,c=(j+h)%h*N,d=(j+1+h)%h*N;
    return mix(mix(noise[a+c],noise[b+c],fade(u-i)),mix(noise[a+d],noise[b+d],fade(u-i)),fade(v-j))-.5;
  }
  const n=19, sites=Array.from({length:n*n},()=>[.09+.82*rnd(),.09+.82*rnd(),.72+.45*rnd(),rnd()]);
  const H=new Float32Array(N*N), D=new Uint8Array(N*N*4);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const X=x/N,Y=y/N,k=y*N+x;
    const grain=sample(X,Y,186), pits=noise[k]-.5, fine=sample(X,Y,67);
    let height, tone;
    if(scales){
      const u=n*(X+.029*sample(X,Y,9)+.005*sample(X,Y,36)+.0015*grain);
      const v=n*(Y+.031*sample(Y,X,8)+.006*sample(Y,X,32)+.0015*fine);
      const i=Math.floor(u), j=Math.floor(v);
      let a=9,b=9,id=0;
      for(let q=-1;q<=1;q++)for(let p=-1;p<=1;p++){
        const c=sites[((j+q+n)%n)*n+(i+p+n)%n];
        const dx=i+p+c[0]-u,dy=j+q+c[1]-v;
        const dist=(dx*dx+dy*dy)/(c[2]*c[2]);
        if(dist<a){ b=a; a=dist; id=c[3]; } else if(dist<b)b=dist;
      }
      const gap=Math.sqrt(b)-Math.sqrt(a);
      const crown=1-Math.exp(-gap*(6+5*id));
      const rim=Math.exp(-110*(gap-.14)*(gap-.14));
      height=.10+(.57+.21*id)*crown*(1-.62*a)+.074*rim+.135*fine+.093*grain+.042*pits;
      tone=id*.75+.125+.19*grain+.12*pits;
    }else{
      // 彎曲的深摺、分岔的小摺和表層顆粒，讓溝槽能在中途消失。
      const u=X+.076*sample(X,Y,4)+.022*sample(Y,X,12)+.006*fine+.0017*grain;
      const v=Y+.031*sample(Y,X,7);
      const broad=sample(u,v,11,3), narrow=sample(u+.013*broad,v,33,7);
      const cut=Math.exp(-Math.abs(broad)*17)*(.71+.68*sample(X,Y,7));
      const line=Math.exp(-Math.abs(narrow)*23);
      height=.67-.51*cut-.21*line+.33*broad+.13*narrow+.095*fine+.052*grain+.019*pits;
      tone=.5+.47*sample(X,Y,26)+.55*grain+.35*pits;
    }
    H[k]=Math.min(1,Math.max(0,height));
    D[k*4+3]=Math.min(255,Math.max(0,tone*255));
  }
  for(let i=0;i<H.length;i++){
    const row=i-(i%N), left=row+(i+N-1)%N, right=row+(i+1)%N;
    const dx=H[left]-H[right],dy=H[(i+H.length-N)%H.length]-H[(i+N)%H.length];
    const s=126/Math.sqrt(.17+dx*dx+dy*dy);
    D[4*i]=Math.round(128+dx*s); D[4*i+1]=Math.round(128+dy*s); D[4*i+2]=255*H[i];
  }
  return D;
}
function texOf(D) {
  const t=new THREE.DataTexture(D,N,N);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.magFilter=THREE.LinearFilter;
  t.minFilter=THREE.LinearMipmapLinearFilter;
  t.generateMipmaps=true;
  t.anisotropy=4;
  t.needsUpdate=true;
  return t;
}

/** 全部材質共用的數值（換種類、眨眼時改這裡就好） */
export const U = {
  uScales: {value: null}, uFolds: {value: null},
  uTile: {value: 0.62}, // 鱗片貼圖一張蓋多大
  uMix: {value: 0.2}, // 0 鱗片、1 皺褶
  uBump: {value: 1}, uBig: {value: 0.5}, // 凹凸多明顯、大鱗片占幾成
  uIris: {value: new THREE.Color('#c98a2b')}, uLid: {value: new THREE.Color('#6b523c')}, uBlink: {value: 0}, uGaze: {value: new THREE.Vector2()},
  uFace: {value: new THREE.Vector3(90, 91, 2)}, uBeak: {value: new THREE.Vector3(90, 0, 0)}, // 臉從哪裡到哪裡，鱗片慢慢變小
};
export function textures() {
  U.uScales.value ||= texOf(relief(true, 11, N));
  U.uFolds.value ||= texOf(relief(false, 29, N));
}
/** 下載 3D 資料的同時先在背後算好，打開時就不會停住 */
export const warmTextures = () => U.uFolds.value || Promise.all([offload(relief, true, 11, N), offload(relief, false, 29, N)]).then(([a, b]) => { U.uScales.value ||= texOf(a); U.uFolds.value ||= texOf(b); });

export const patch = (m, key, {vert = '', vbegin = '', frag = '', color = '', normal = '', rough = '', uni = {}, end = ''}) => {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = `attribute vec3 aCol; varying vec3 vC; ${vert}\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vC = aCol; ${vbegin}`);
    sh.fragmentShader = `varying vec3 vC; ${frag}\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb *= pow(max(vC, vec3(0.0)), vec3(2.05)); ${color}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${normal}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n ${rough}`)
      .replace('#include <opaque_fragment>', `${end}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'dino-' + key;
  return m;
};
export const std = (o) => new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.8, ...o});

// 三個方向各貼一次，再照法線混起來：不用攤平貼圖，接縫和拉長都看不到
export const TRI = {
  vert: 'varying vec3 vR, vRn, vAx, vAy, vAz;',
  vbegin: `vR = position; vRn = normal;
    #ifdef USE_SKINNING
      mat3 sk3 = normalMatrix * mat3(skinMatrix);
    #else
      mat3 sk3 = normalMatrix;
    #endif
    vAx = sk3[0]; vAy = sk3[1]; vAz = sk3[2];`,
  frag: `varying vec3 vR, vRn, vAx, vAy, vAz; uniform sampler2D uScales, uFolds; uniform float uTile, uMix, uBump, uBig; uniform vec3 uFace, uBeak; float beakK, skinRough;
    vec4 T3(sampler2D t, vec3 p, vec3 w, out vec3 g){
      vec4 x = texture2D(t, p.zy), y = texture2D(t, p.xz), z = texture2D(t, p.xy);
      g = vec3(0.0, x.y - 0.502, x.x - 0.502) * w.x + vec3(y.x - 0.502, 0.0, y.y - 0.502) * w.y + vec3(z.x - 0.502, z.y - 0.502, 0.0) * w.z;
      return x * w.x + y * w.y + z * w.z;
    }
    vec3 gSkin; float hSkin, idSkin;
    float hn(vec3 p){ p = fract(p * 0.1031 + 0.11); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hn(i), hn(i + vec3(1,0,0)), f.x), mix(hn(i + vec3(0,1,0)), hn(i + vec3(1,1,0)), f.x), f.y), mix(mix(hn(i + vec3(0,0,1)), hn(i + vec3(1,0,1)), f.x), mix(hn(i + vec3(0,1,1)), hn(i + vec3(1,1,1)), f.x), f.y), f.z); }`,
};
const SKIN = (k) => `{
    vec3 n = normalize(vRn);
    vec3 w = pow(abs(n),vec3(6.0)); w /= w.x+w.y+w.z;
    vec3 p = vR / uTile;
    float face = smoothstep(uFace.x,uFace.y,vR.x);
    float mottle = vn3(p * 1.75 + vec3(.3,1.7,2.4)), broken = vn3(p * 5.1);
    float grain = vn3(p * 12.7 + 2.3*mottle);
    vec3 warp = vec3(mottle,broken,vn3(p*2.8+9.0))-.5;
    p += vec3(.10,.036,.076)*warp + .012*grain;
    float strain = ${k===1 ? 'vStrain' : '0.0'};
    float joint = smoothstep(.02,.65,abs(strain));
    float soft = clamp(.18 + uMix + .45*(mottle-.5) + joint*.38,0.,1.)*(1.-.74*face);
    vec3 g1,g2,g3,g4;
    // 頸、肩和腹側的方向不同。小圓鱗之間穿插較大的角質片。
    vec3 q=p;
    q.x+=.23*sin(1.97*p.y+.62*p.x)+.055*sin(3.6*p.z);
    q.y+=.17*cos(1.5*p.x-1.7*p.z);
    vec4 a=T3(uScales,p*vec3(2.28,2.66,2.40),w,g1);
    vec4 b=T3(uScales,q*vec3(1.04,1.31,1.22)+.37,w,g2);
    vec4 f=T3(uFolds,q*vec3(.62,.72,.73)+.11,w,g3);
    vec4 small=T3(uScales,p*max(4.6,uFace.z*.75)+.24,w,g4);
    float islands=smoothstep(.50,.73,.62*broken+.38*mottle+.22*(b.a-.5)+.24*(uBig-.4));
    float big=islands*(1.-face*.77)*(1.-soft*.52);
    float tiny=smoothstep(.40,.82,.59*face+.24*soft+.45*grain);
    vec4 scales=mix(mix(a,b,big),small,tiny);
    vec3 grad=mix(mix(g1,g2*1.18,big),g4,tiny);
    float wrinkle=(.36+1.62*soft)*clamp(1.+1.1*strain,.34,2.);
    float furrow=max(.0,.67-f.z)*wrinkle;
    // 鱗片之下還有沿拉力方向的長褶。角度隨位置緩變，屈曲時在褶谷加深陰影。
    float ang=.45*sin(vR.x*3.1+1.4*vR.y);
    float track=p.x+.27*sin(2.2*p.y+.8*p.x)+.16*warp.z+.18*ang;
    float arc=track*27.+1.05*sin(15.*track)+1.4*broken+.84*grain;
    float flex=(.105+soft*.32+max(0.,strain)*.88)*(1.-face*.94)
      *smoothstep(.29,.71,mottle+.34*(broken-.5))*(1.-smoothstep(.16,1.45,fwidth(arc)));
    float line=exp(-3.9*(1.+cos(arc)));
    furrow+=flex*.62*line;
    gSkin=grad*(1.38-.35*soft) + g3*wrinkle + g4*.51;
    gSkin+=vec3(1.,.60*cos(2.2*p.y+.8*p.x),0.)*(1.76*flex*line*sin(arc));
    hSkin=clamp(scales.z-.5*furrow,0.,1.); idSkin=scales.a;
    beakK=smoothstep(-.02,.03,dot(vR.xy,vec2(cos(uBeak.y),sin(uBeak.y)))-uBeak.x)*step(.001,uBeak.z);
    gSkin*=1.-.95*beakK;
    hSkin=mix(hSkin,.72,beakK); idSkin=mix(idSkin,.5,beakK);
    // 色素和砂塵跨過鱗片，細節在小於像素前淡出，避免移動時閃爍。
    float px=length(fwidth(p));
    float fine=1.-smoothstep(.005,.035,px);
    float pigment=vn3(p*.83+warp*.30+1.6);
    float spots=smoothstep(.60,.79,grain+.26*(mottle-.5)+.18*(f.w-.5));
    float k=${k.toFixed(2)}*(1.-beakK);
    float shade=(.60+.81*hSkin)*(1.+.36*(idSkin-.5))*(1.-.57*min(furrow,.85));
    shade*=1.+.45*(mottle-.5)+.23*(broken-.5)+.40*(pigment-.5);
    shade*=1.+.23*(grain-.5)-.25*spots*(1.-smoothstep(.03,.12,px))+.40*fine*(f.a-.5);
    vec3 tint=mix(vec3(.89,.82,.76),vec3(1.11,1.16,1.25),.6*pigment+.4*broken);
    diffuseColor.rgb*=mix(vec3(1.),tint*shade,k);
    float dust=(1.-smoothstep(.07,.64,vR.y))*(.15+.5*mottle+.23*grain);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.126,.077),dust*.47*k);
    float stria=vn3(vR*vec3(152.,18.,148.));
    diffuseColor.rgb*=1.+beakK*(.52*stria-.26);
    skinRough=mix(clamp(.86-.38*hSkin+.19*(f.a-.5)+.13*(mottle-.5)+.14*dust,.46,.98),.54,beakK);
  }`;
const BUMP = (k) => `{
    vec3 restN=normalize(vRn);
    vec3 g=gSkin-restN*dot(gSkin,restN);
    vec3 delta=vAx*g.x+vAy*g.y+vAz*g.z;
    normal=normalize(normal+(delta-normal*dot(normal,delta))*uBump*${k.toFixed(2)});
  }`;
export const uS = {uScales: U.uScales, uFolds: U.uFolds, uTile: U.uTile, uMix: U.uMix, uBump: U.uBump, uBig: U.uBig, uFace: U.uFace, uBeak: U.uBeak};

export function materials() {
  textures();
  const tri = (key, m, col, bump, rough, extra = {}) => patch(m, key, {...TRI, uni: uS, color: SKIN(col), normal: BUMP(bump), rough, ...extra});
  const M = {
    // 皮膚：溝裡比較粗，鱗片頂端有一點點油光
    skin: tri('skin', std({roughness: .82}), 1, 1.04, 'roughnessFactor = skinRough;', {
      vert: TRI.vert + ' attribute vec3 aRest, aBindN; attribute float aStrain; varying float vStrain;',
      vbegin: TRI.vbegin + ' vR = aRest; vRn = aBindN; vStrain = aStrain;',
      frag: TRI.frag + ' varying float vStrain;',
    }),
    scute: tri('scute', std({roughness: 0.75}), 0.6, 0.8, 'roughnessFactor = 0.86 - 0.24 * hSkin;'),
    plate: tri('plate', std({roughness: 0.7}), 0.55, 0.65, 'roughnessFactor = 0.84 - 0.22 * hSkin;'),
    horn: patch(std({roughness: 0.42}), 'horn', {...TRI, uni: uS, color: 'float gr = .54 * vn3(vR * 22.0) + .46 * vn3(vR * vec3(94.,81.,163.)); diffuseColor.rgb *= 0.57 + 0.75 * gr;', rough: 'roughnessFactor = 0.36 + 0.26 * gr;'}),
    tooth: patch(std({roughness: 0.39}), 'tooth', {...TRI, color: 'diffuseColor.rgb *= .80 + .32 * vn3(vR * 142.0);'}),
    flesh: patch(std({roughness: 0.34}), 'flesh', {...TRI, uni: uS, color: 'diffuseColor.rgb *= 0.86 + 0.28 * vn3(vR * 26.0);'}),
    eye: patch(std({roughness: 0.16, envMapIntensity: .32}), 'eye', {
      frag: 'uniform vec3 uIris, uLid; uniform float uBlink; uniform vec2 uGaze; float gLid;',
      uni: {uIris: U.uIris, uLid: U.uLid, uBlink: U.uBlink, uGaze: U.uGaze},
      color: `{
        vec3 l = normalize(vC * 2.0 - 1.0);
        vec2 irisXY = l.xy - uGaze * l.z;
        float r = length(irisXY), a = atan(irisXY.y, irisXY.x);
        float aa = clamp(fwidth(r), .006, .08);
        float grain = sin(a * 13.0 + 2.1 * sin(a * 9.0) + r * 11.0);
        float fibre = sin(a * 74.0 + grain * 3.0 + r * 14.0) * sin(a * 39.0 - r * 7.0);
        float ray = .66 + (.21 * grain + .32 * fibre) * (1.0 - smoothstep(.01, .065, aa));
        vec3 iris = uIris * .62 * ray * (1.0 - .68 * smoothstep(.36, .62, r));
        iris += uIris * vec3(.45,.31,.09) * (1.0 - smoothstep(.31,.44, r + .025 * grain));
        vec3 c = mix(vec3(.002,.0014,.001), iris, smoothstep(.295-aa, .295+aa, r));
        c = mix(c, vec3(.009,.005,.003), smoothstep(.52,.67,r));
        float edge = pow(max(0.0, 1.0 - 1.49 * l.x * l.x), .68);
        float upper = mix(.56,-.12,uBlink)*edge, lower = mix(-.55,-.12,uBlink)*edge;
        float d = min(upper-l.y,l.y-lower);
        gLid = max(smoothstep(.96,1.0,uBlink),1.0-smoothstep(-.025,.005,d));
        c *= .24 + .76 * smoothstep(.04,.46,upper-l.y);
        float fold = abs(l.y-upper+.017*sin(l.x*11.0));
        vec3 lid = uLid * (.29 + .54*smoothstep(0.0,.13,fold)) * (1.0+.09*sin(64.0*fold));
        diffuseColor.rgb = mix(c, lid,gLid);
      }`,
      rough: 'roughnessFactor = mix(.15, .85, gLid);',
      end: `{
        vec3 ray = reflect(-normalize(vViewPosition), normal);
        float glint = dot(ray, normalize(vec3(-.36,.53,.76)));
        outgoingLight += vec3(1.0,.96,.87) * (1.0-gLid) *
          (.25*smoothstep(.981,.999,glint) + .06*smoothstep(.85,.99,glint));
      }`,
    }),
    bone: patch(std({roughness: 0.62}), 'bone', {...TRI, uni: uS, color: 'float bn = vn3(vR * 30.0) * 0.6 + vn3(vR * 75.0) * 0.4; diffuseColor.rgb *= 0.88 + 0.22 * bn;', normal: '{ vec3 g = vec3(vn3(vR * 40.0 + 1.0), vn3(vR * 40.0 + 7.0), vn3(vR * 40.0 + 13.0)) - 0.5; normal = normalize(normal + (vAx * g.x + vAy * g.y + vAz * g.z) * 0.16); }'}),
    muscle: patch(std({roughness: 0.40}), 'muscle', {...TRI, uni: uS, color: 'diffuseColor.rgb *= 0.84 + 0.32 * vn3(vR * vec3(9.0, 34.0, 34.0));'}),
    organ: patch(std({roughness: 0.32}), 'organ', {...TRI, uni: uS, color: 'diffuseColor.rgb *= 0.86 + 0.28 * vn3(vR * 20.0);'}),
    feather: patch(std({roughness: 0.78, side: THREE.DoubleSide, alphaTest: 0.5}), 'feather', {
      vert: 'attribute vec2 aUv; varying vec2 vU;', vbegin: 'vU = aUv;', frag: 'varying vec2 vU;',
      color: `{ float s = abs(vU.x - 0.5) * 2.0, barb = fract(vU.y * 34.0 + s * 3.2), w = fwidth(vU.y * 34.0);
        diffuseColor.rgb *= mix(0.80 + 0.36 * smoothstep(0.1, 0.5, barb) * smoothstep(1.0, 0.7, barb), 0.98, clamp(w, 0.0, 1.0));
        diffuseColor.rgb = mix(diffuseColor.rgb * 0.45, diffuseColor.rgb, smoothstep(0.02, 0.09, s));
        float edge = 0.96 - 0.10 * step(0.86, fract(vU.y * 9.0 + (vU.x > 0.5 ? 0.3 : 0.0)));
        diffuseColor.a *= step(s, edge); }`,
    }),
  };
  return M;
}

/** 伶盜龍身上的絨毛：一層一層往外疊，順著身體往後長 */
export function fuzz(n) {
  const m = patch(std({roughness: 1}), 'fuzz', {});
  return furry(m, {n, dens: 112, lay: 0.75, long: 2.45, root: 0.70, tip: 1.14, curl: 1.25, back: true});
}
