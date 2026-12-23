// 頭部用頭骨座標（沿嘴向前、向上、向外）。嘴尖的斷面保持平行，避免沿曲線轉彎時，
// 最後幾圈翻過來。眼窩要等後腦和脖子的皮膚抹平後才雕，眼皮才會和臉接在一起。
import {Mesh, mix, ss, noise} from './geo.mjs';
import {add, sub, nrm, cross, lerp3} from './bones.mjs';

const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const bell = x => Math.exp(-x*x);
const rad = a => a * Math.PI / 180;
// 朝前轉角、眼裂半寬、上眼皮高度、下眼皮高度、眼球埋入深度。軟組織是推想。
const ORBIT = {
  trex: [47, .83, .33, .36, .82], trike: [22, .78, .48, .43, .85],
  stego: [18, .76, .49, .45, .84], brachio: [16, .78, .50, .46, .84],
  raptor: [34, .80, .47, .45, .83], ankylo: [19, .76, .39, .39, .88],
};

export function face(id, K, body, eye, relief) {
  const L = K.headL;
  const [yaw, hw, hu, hl, depth] = ORBIT[id], er = K.eye[2], nr = K.nostril[2];
  const axis = nrm([Math.sin(rad(yaw)), .055, Math.cos(rad(yaw))]);
  const right = nrm(cross([0, 1, 0], axis)), vertical = cross(axis, right), tilt = rad(K.lid - K.pitch);
  const rt = add(right.map(v => v*Math.cos(tilt)), vertical, Math.sin(tilt));
  const up = cross(axis, rt);
  const world = (x,y,z) => add(add(add(eye, rt, x*er), up, y*er), axis, z*er);
  const [eu,eh] = K.uv(...K.eye), [nu,nh] = K.uv(...K.nostril);
  const start = K.headAt + .35, last = body.f(body.st.length - 3);
  const section = f => {
    const r = body.at(f), [u,h] = K.uv(...r);
    return {u, line: h - r[13]/L, top: h + r[12]/L, width: r[14]/L};
  };
  const at = u => {
    let a = body.f(start), b = last;
    for(let i=0;i<16;i++) {
      const m = (a+b)*.5;
      if(section(m).u < u) a=m; else b=m;
    }
    return section((a+b)*.5);
  };
  const cheek = section(body.f(K.mouth)).u;
  const atEye = at(eu), t = (eh-atEye.line)/(atEye.top-atEye.line);
  // 以顳部的寬度定位，眼球的前端留在眉骨下方。
  eye[2] = L*atEye.width*Math.pow(1-Math.pow(Math.max(0,(t-.27)/.73),2.65),1/2.65) - depth*er/axis[2];

  function sculpt(Q, fs, nv, tube, lower, weights, shades) {
    for(let i=0;i<fs.length;i++) {
      const r = tube.at(fs[i]), [u,h] = K.uv(...r);
      if(!lower && fs[i] < body.f(start)) continue;
      const blend = lower ? ss(cheek-.20,cheek-.02,u) : ss(.065,Math.min(eu-.04,.245),u);
      if(!blend) continue;
      const a = lower ? at(u) : section(fs[i]);
      const lip = a.line, top = a.top;
      const scale = id==='raptor' ? .56 : 1;
      const grain = noise(u*43,4,7);
      const nearLip = ss(cheek-.05,cheek+.11,u) * ss(.99,.9,u);
      const width = lower ? Math.min(a.width*.965, r[14]/L*1.09) : a.width;
      const bottom = Math.min(lip-.002,h-r[13]/L);
      const chin = ss(.82,1,u);
      const tip = lower ? ss(tube.f(tube.st.length-3),tube.M,fs[i]) : ss(last,body.M,fs[i]);
      const keratin = K.beak && u>K.beak[0];
      for(let j=0;j<=nv/2;j++) {
        const k=i*nv+j, angle=j*2*Math.PI/nv, ca=Math.cos(angle), sa=Math.sin(angle);
        const inner = lower ? ca>0 : ca<0;
        // 內側往口腔折回，外側留出一圈厚唇。閉口時下唇在上唇裡面一點。
        const power = inner ? 4.8 : lower ? 2.4 : id==='trex' ? 2.75 : 2.48;
        let z = width*Math.pow(sa,2/power);
        const q = Math.pow(Math.abs(ca),2/power);
        const height = lower ? lip-bottom : top-lip;
        const edge = lower ? lip+.018*scale*(1-chin*.35) : lip-.006*scale;
        const center = lower ? mix(edge,bottom,.24) : mix(lip,top,.27);
        let y = mix(center,inner ? edge : lower ? bottom : top,q);
        if(lower) y -= tip*height*.55;
        const flank = ss(.25,.93,z/width);
        const fold = Math.abs(y-lip);
        const [x0,y0] = K.at(u,y);
        const feature = relief(x0,y0,z*L)/L * (1-tip) * (keratin ? .15 : .74);
        z += flank*feature*ss(.003,.034,fold);
        y += feature*(lower ? -1 : 1)*(1-flank)*(inner ? 0 : .55);
        const seam = ss(cheek-.035,cheek+.045,u)*(1-tip);
        const lipBand = bell((fold/scale-.025)/.017)*flank*nearLip;
        const reliefNoise = noise(u*77, y*82, z*56);
        z += .009*scale*lipBand*(grain-.30);
        y += .007*scale*(grain-.5)*nearLip*(inner ? 1 : 0);

        z += seam*flank*scale*(.007*bell((fold/scale-.025)/.012)-.004*bell((fold/scale-.049)/.009));
        let shade = 1-.64*seam*bell(fold/(.019*scale)) + .34*(grain-.5)*lipBand;
        shade *= 1-.32*flank*bell((fold/scale-.057)/.009)*nearLip*(.3+.7*reliefNoise);
        if(inner) shade *= 1 - .55*(1-flank)*seam;
        if(!lower) {
          const dx=(u-nu)*L/nr, dy=(y-nh)*L/nr;
          const d=Math.hypot(dx*.86,(dy+.2*dx)*1.45);
          const nose=ss(.15,.55,z/width);
          z += nose*nr/L*(.38*bell((d-1.14)/.33)-.83*bell(d/.72));
          shade *= 1-.94*nose*(1-ss(.44,1.04,d));
          // 鼻骨雙稜，眼前有凹面，顴骨到下頜有飽滿的咬肌。
          const crown = ss(.54,.96,(y-lip)/height);
          const orbit = bell((u-eu-.006)/.095);
          const side = ss(.09,.60,z/width);
          const ridge = orbit*crown*side;
          const crag = noise(u*38,z*41,7);
          y += ridge*(.018+.023*crag)*K.brow;
          z += side*.014*orbit*bell((y-eh-.077)/.036);
          shade *= 1 + ridge*(crag-.1)*.26;
          if(id==='trike') {
            y += .041*bell((u-.444)/.095)*crown*bell((z-.14)/.082);
            z += .042*bell((u-.34)/.1)*bell((y-.093)/.09)*flank;
          }
          if(id==='trex') {
            // 眉脊在眼前、眼後分開隆起。鼻骨的稜向吻尖漸漸消失。
            const crest = (bell((u-.394)/.052)+.76*bell((u-.249)/.054))*bell((z-.163)/.082)*crown;
            y += (.041+.024*(crag-.5))*crest;
            z += .026*crest;
            const foldY = y-.156+.23*(u-.33);
            const jowl = bell((u-.32)/.17)*flank;
            z += jowl*(.017*bell(foldY/.033)-.012*bell((foldY+.043)/.018));
            shade *= 1-.24*bell((foldY+.043)/.022)*jowl;
            const muzzle = ss(.4,.55,u)*ss(.99,.85,u)*flank;
            const pit = bell((y-.244+.23*(u-.55))/.068)*bell((u-.599)/.139);
            z += muzzle*(.017*bell((y-.32+.14*(u-.5))/.038)-.018*pit);
            shade *= 1-.22*pit*muzzle;
            y += crown*.012*ss(.38,.55,u)*ss(.98,.89,u)*(crag-.45);
            y += .025*bell((z-.069)/.042)*ss(.34,.52,u)*ss(.94,.8,u)*ss(.66,.99,(y-lip)/height);
            z += flank*(.028*bell((u-.24)/.116)*bell((y-.10)/.14)-.013*bell((u-.59)/.17)*bell((y-.245)/.092));
          }
          if(id==='ankylo') y+=.024*bell((z-.18)/.115)*ss(.16,.28,y);
        }
        // 從嘴角往後散開的皮褶和唇緣小凹點。
        const fan = bell((u-cheek+.101)/.145)*bell((y-lip)/(.117*scale))*flank;
        const phase = Math.sin((y-lip)/scale*161 + (u-cheek)*28 + 1.6*reliefNoise);
        z += fan*phase*.0045*scale;
        shade *= 1+.17*phase*fan;
        const freckles = bell((fold/scale-.071-.014*grain)/.012)*nearLip*flank;
        const pore = Math.pow(Math.max(0, Math.sin(149*u+grain*3)),4)*freckles;
        shade *= 1-.62*pore;
        z -= .006*pore*scale;
        let p = [...K.at(u,y),z*L];
        if(!lower && Math.abs(u-eu)<4*er/L && Math.abs(y-eh)<4*er/L) {
          // 在眼睛的切平面上雕出眶緣。眼皮外圈和臉共用同一套深度。
          const delta=sub(p,eye), X=dot(delta,rt)/er, Y=dot(delta,up)/er, Z=dot(delta,axis)/er;
          const d=Math.hypot(X*.84,Y), w=ss(2.12,1.16,d)*ss(-1.8,-.6,Z);
          const arch=K.brow*bell((Y-1.19+.115*X*X)/.52)*bell(X/2.16);
          const bag=.16*bell((Y+1.48-.07*X*X)/.34)*bell(X/1.63);
          const crease=bell((Y+.93-.10*X*X)/.135)*bell(X/1.35);
          const socket=depth-.49*ss(1.02,.50,d)+arch+bag-.085*crease;
          shade *= 1-.26*crease;
          p=add(p,axis,er*((socket-Z)*w+(1-w)*(arch+bag)*ss(-.8,0,Z)));
          shade*=1-.35*ss(1.94,.75,d);
        }
        Q[k]=lerp3(Q[k],p,blend);
        weights[k]=blend;
        shades[k]=mix(1,shade,blend);
      }
    }
  }
  function eyes() {
    const globe = new Mesh(), lids = new Mesh(), n=64, rows=18;
    for(let i=0;i<=24;i++) for(let j=0;j<n;j++) {
      const a=i*Math.PI/24, b=j*2*Math.PI/n;
      const x=Math.sin(a)*Math.cos(b), y=Math.sin(a)*Math.sin(b), z=Math.cos(a), p=world(x,y,z);
      globe.p.push(...p); globe.n.push(...nrm(sub(p,eye))); globe.c.push(.5+.5*x,.5+.5*y,.5+.5*z);
    }
    for(let i=0;i<=rows;i++) for(let j=0;j<n;j++) {
      const b=j*2*Math.PI/n, a=Math.cos(b), v=Math.sin(b), k=i/rows;
      const x0=hw*a,y0=(v>0?hu:hl)*v*Math.abs(v)**.38*(1-.14*a);
      const x=mix(x0,a*1.62,k), y=mix(y0,v*1.21,k);
      const globeZ=Math.sqrt(Math.max(0,1-x*x-y*y));
      const rim=.062*bell((k-.13)/.095)-.023*bell((k-.38)/.073);
      const z=mix(globeZ-.018,depth-.096-.35*ss(.50,1,k),ss(0,.57,k)) + rim + .024*Math.sin(23*k+1.4*a)*ss(.3,.6,k);
      // 即使在掠射角看，眼球也不能從眼皮和眼窩之間穿出來。
      const cover = globeZ + .033*ss(0,.10,k) - .015*ss(.06,0,k);
      lids.p.push(...world(x,y,Math.max(z,cover)));
    }
    for(const [m,ns] of [[globe,24],[lids,rows]]) for(let i=0;i<ns;i++) for(let j=0;j<n;j++) {
      const q=i*n+j, r=i*n+(j+1)%n;
      m.i.push(q,q+n,r,r,q+n,r+n);
    }
    lids.normals();
    return {globe,lids,n,rows};
  }
  return {sculpt,eyes};
}
