// 肌腹在未擺姿勢的座標裡定義。同一位置的身體、腿和絨毛用同一個位移，交界才不會裂開。
// 每個作用區以關節間的長度為單位。出力、輪廓和皮褶都是動畫推想。
import * as THREE from 'three';

export function tissueAttributes(A) {
  A.aRest = A.position;
  A.aBindN = A.normal;
  A.position = A.position.clone().setUsage(THREE.DynamicDrawUsage);
  A.normal = A.normal.clone().setUsage(THREE.DynamicDrawUsage);
  A.aStrain = new THREE.BufferAttribute(new Int8Array(A.position.count), 1, true).setUsage(THREE.DynamicDrawUsage);
}

// 在兩個關節之間定方向，正值往外鼓、負值收進去。先算好位移和梯度，每幀只需要混合。
// x 是從骨頭往前的距離，t 沿骨頭由近端走到遠端。斜率讓各束肌肉不平行。
function fields(d, fore) {
  const J = d.joints, j = fore ? 26 : 18, out = [];
  const add = (bone, channel, x, t, width, length, slope, amount, crease = 0) => {
    const a = J[bone], b = J[bone+1], h = a[1]-b[1], l = Math.hypot(h,b[0]-a[0]);
    const scale = fore ? Math.min(l*1.12, d.u*.74) : Math.min(l,d.u);
    const radius = scale * (d.id === 'raptor' ? .66 : d.id === 'ankylo' ? 1.21 : 1);
    const cy = a[1]-t*h, cx = a[0]+t*(b[0]-a[0])+x*radius;
    out.push({channel,cx,cy,ax:1/(width*radius),ay:1/(length*h),
      skew:(b[0]-a[0]+slope*radius)/h,amount:amount*radius,crease,lat:1/Math.max(.1,a[2])});
  };
  // 0 靜止時的輪廓，1 承重，2 後蹬，3 收腿，4 膝或肘彎曲，5 著地。
  if (!fore) {
    add(j,0,-.17,.31,.32,.63,-.27,.042);
    add(j,0,.155,.39,.092,.51,-.26,-.022);
    add(j,0,.33,.44,.19,.47,-.37,.033);
    // 大腿與腹部的交界會在抬腿時擠出幾道不等長的皮褶。
    add(j,0,.53,.19,.091,.34,-.06,-.023);
    add(j,0,.64,.25,.065,.29,-.09,.012);
    add(j,3,.71,.31,.065,.25,-.13,-.017,.71);
    add(j,3,.80,.31,.063,.25,-.21,.014);
    add(j,1,-.42,.29,.11,.52,-.14,-.019,.54);
    add(j,1,.23,.37,.29,.54,-.34,.078,-.36);
    add(j,1,-.06,.46,.13,.45,-.28,-.031,.63);
    add(j,1,.52,.23,.085,.38,-.12,-.019,.85);
    add(j,2,-.26,.36,.32,.48,-.22,.089,-.5);
    add(j,2,-.55,.07,.58,.28,.48,.045,-.24);
    add(j,2,.21,.32,.31,.48,-.36,-.035);
    add(j,3,.35,.24,.29,.47,-.17,.063,-.3);
    add(j,3,.61,.19,.095,.37,-.03,-.023,.96);
    add(j,3,-.23,.4,.38,.46,-.33,-.038);
    add(j,5,.86,.35,.43,.37,-.46,.023,.43);
  } else {
    // 肩胛從胸側往後上方滑過，前緣鼓起的同時後緣放鬆。
    add(j,0,-.22,-.19,.38,.92,.34,.042);
    add(j,0,-.59,-.12,.13,.76,.30,-.027);
    add(j,0,-.77,.14,.12,.65,.38,.024);
    add(j,0,-.94,.13,.135,.62,.35,-.017);
    add(j,1,-.91,.22,.11,.54,.41,-.018,.79);
    add(j,2,-.85,.27,.12,.47,.44,.027,.53);
    add(j,1,-.34,-.14,.47,1.0,.29,.096,-.43);
    add(j,1,.17,-.15,.21,.79,.40,-.038,.7);
    add(j,2,-.29,.46,.36,.69,.25,.084,-.35);
    add(j,2,-.69,.28,.117,.52,.37,-.034,.9);
    add(j,3,.23,.12,.36,.79,.46,.089,-.43);
    add(j,3,-.28,-.09,.37,.83,.28,-.051,.37);
    add(j,5,-.72,-.03,.48,.75,.31,.031,.45);
  }
  const side = fore ? 1 : -1;
  add(j+1,0,.13*side,.28,.24,.49,-.22*side,.028);
  add(j+1,2,.17*side,.32,.24,.39,-.25*side,.061,-.28);
  add(j+1,4,.13*side,.21,.22,.37,-.1*side,.063,-.4);
  add(j+1,4,-.16*side,.04,.19,.16,.08,-.032,.95);
  add(j,4,.04,.88,.23,.23,.1,.034,.41);
  return out;
}

function makeTissue(d, A, inner) {
  const P = A.aRest.array, N = A.aBindN.array, dst = A.position.array, norm = A.normal.array;
  const ids = [], data = [], starts = [0], sites = [];
  const groups = [fields(d,false)];
  if (!d.free) groups.push(fields(d,true));
  // 每個頂點只留下有作用的項。把各肌束的斜率投影到皮膚切平面，光影才會跟著輪廓動。
  const coeff = new Float32Array(12*4);
  for(let i=0;i<P.length/3;i++){
    const x=P[3*i], y=P[3*i+1], z=P[3*i+2], nz=Math.abs(N[4*i+2])/127;
    if(y<.12 || Math.abs(z)<.025 || x<d.joints[18][0]-1.6*d.u || x>d.joints[26][0]+d.u) continue;
    coeff.fill(0);
    for(let g=0;g<groups.length;g++) for(const f of groups[g]){
      const dy=y-f.cy, u=(x-f.cx+f.skew*dy)*f.ax, v=dy*f.ay, r=u*u+v*v;
      if(r>4)continue;
      const a=Math.min(1,Math.max(0,(Math.abs(z)*f.lat-.18)/.79));
      const k=a*a*(3-2*a)*(.24+.76*nz)*Math.exp(-1.63*r);
      const h=f.amount*k*(inner ? .53 : 1), j=(6*g+f.channel)*4;
      coeff[j]+=h;
      coeff[j+1]-=3.26*h*u*f.ax;
      coeff[j+2]-=3.26*h*(v*f.ay+u*f.ax*f.skew);
      coeff[j+3]+=k*f.crease;
    }
    const before=ids.length;
    for(let j=0;j<12;j++){
      const o=j*4;
      if(Math.abs(coeff[o])<.00005 && Math.abs(coeff[o+3])<.004)continue;
      ids.push(j+(z<0?12:0));
      data.push(coeff[o],coeff[o+1],coeff[o+2],coeff[o+3]);
    }
    if(before!==ids.length){sites.push(i);starts.push(ids.length)}
  }
  const point=Uint32Array.from(sites), off=Uint32Array.from(starts), type=Uint8Array.from(ids), weights=Float32Array.from(data);
  const state=new Float32Array(24);
  let moving=true;
  return (legs,rig)=>{
    let active=false;
    for(let k=0;k<4;k++){
      const l=legs[k], b=[18,26,22,30][k], j=k*6;
      const exertion=Math.min(1,l.load+l.swing+l.drive+l.plant);
      state[j]=inner ? 0 : 1; state[j+1]=l.load*.89; state[j+2]=l.drive*.85; state[j+3]=l.swing;
      state[j+4]=exertion*Math.min(1,rig.rot[b].angleTo(rig.rot[b+1])*1.63);
      state[j+5]=l.plant;
      if(exertion>0)active=true;
    }
    if(!active&&!moving)return;
    moving=active;
    for(let n=0;n<point.length;n++){
      let h=0,dx=0,dy=0,fold=0;
      for(let k=off[n];k<off[n+1];k++){
        const w=state[type[k]], o=k*4;
        h+=weights[o]*w; dx+=weights[o+1]*w; dy+=weights[o+2]*w; fold+=weights[o+3]*w;
      }
      const i=point[n], p=i*3, q=i*4, x=N[q]/127,y=N[q+1]/127,z=N[q+2]/127;
      dst[p]=P[p]+x*h; dst[p+1]=P[p+1]+y*h; dst[p+2]=P[p+2]+z*h;
      const t=1+dx*x+dy*y, a=x*t-dx, b=y*t-dy, c=z*t, s=127/Math.sqrt(a*a+b*b+c*c);
      norm[q]=Math.round(a*s); norm[q+1]=Math.round(b*s); norm[q+2]=Math.round(c*s);
      A.aStrain.array[i]=Math.round(Math.max(-1,Math.min(1,fold))*127);
    }
    A.position.needsUpdate=A.normal.needsUpdate=A.aStrain.needsUpdate=true;
  };
}

// 透視時讓皮下肌肉和外皮使用同一組步態訊號。每個肌束的位移沿自己的表面法線。
export const limbMuscles = ['thighMuscle', 'calfMuscle', 'armMuscle'];
export function prepareTissue(B) {
  const patches = [makeTissue(B.d, B.A.skin, false)];
  for (const name of limbMuscles) {
    const mesh = B.A[name + '/muscle'];
    if (mesh && !(B.d.free && name === 'armMuscle')) patches.push(makeTissue(B.d, mesh, true));
  }
  return (legs, rig) => { for (const update of patches) update(legs, rig); };
}
