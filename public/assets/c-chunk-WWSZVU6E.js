import{$ as le,C as P,D as oe,E as ae,F as S,I as _,J as re,K as z,L as M,M as ne,P as se,Q as V,Qa as pe,S as ce,W as w,Z as ie,aa as T,e as W,f as te,ha as fe,ma as ve,na as ue,oa as he,qa as me,ta as H,ya as N,za as k}from"/assets/c-chunk-QKUY2LN7.js";var D=a=>()=>(a=a*16807%2147483647)/2147483647,y=new _,Y=new ae,J=new re,m=new S,ee=new S,F=new M;function I(a,c,s,o,e){let t=D(e*991+7),n=6,f=new ve;for(let v=0;v<n;v++){let u=(v+t()*.6)/n*6.283,l=s*(.75+t()*.35);f[v?"lineTo":"moveTo"](Math.cos(u)*l,Math.sin(u)*l*.75)}f.closePath();let r=new ue(f,{depth:o*.55,bevelEnabled:!0,bevelSize:.05,bevelThickness:.05,bevelSegments:3});r.rotateX(-Math.PI/2);let i=new w(r,new k({color:"#d3e9f5",roughness:.42}));return i.position.set(a,-.02,c),i.rotation.set((t()-.5)*.35,t()*6,.12+t()*.16),i.castShadow=i.receiveShadow=!0,i}function be(a,c=2,s=.7){let o=c>2?new H(1,40,26):new he(1,c),e=o.attributes.position,t=[1.7+a,2.3,1.1+a*.7];for(let n=0;n<e.count;n++){m.fromBufferAttribute(e,n);let f=1+.16*Math.sin(m.x*t[0]+a*3)*Math.cos(m.z*t[1])+.12*Math.sin(m.y*3.1+m.x*t[2]*2);e.setXYZ(n,m.x*f,m.y*f*s,m.z*f)}return o.computeVertexNormals(),o}function Q(a,c,s){let o=new T(be(1.3,1),new k({roughness:.95}),a.length),e=D(s);return a.forEach(([t,n,f,r],i)=>{o.setMatrixAt(i,y.compose(m.set(t,n,f),Y.setFromEuler(J.set(e()*.7,e()*6,e()*.7)),ee.set(r*(.8+e()*.5),r,r*(.8+e()*.4)))),o.setColorAt(i,F.set(c[e()*c.length|0]).multiplyScalar(.8+e()*.35))}),o.castShadow=o.receiveShadow=!0,o.frustumCulled=!1,o}function we(a){return a.onBeforeCompile=c=>{c.vertexShader=`varying vec3 vRk;
`+c.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
 vRk = (modelMatrix * vec4(transformed, 1.0)).xyz;`),c.fragmentShader=`varying vec3 vRk;
      float r3(vec3 p){ p = fract(p * 0.1031 + 0.11); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float rn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(r3(i), r3(i + vec3(1,0,0)), f.x), mix(r3(i + vec3(0,1,0)), r3(i + vec3(1,1,0)), f.x), f.y), mix(mix(r3(i + vec3(0,0,1)), r3(i + vec3(1,0,1)), f.x), mix(r3(i + vec3(0,1,1)), r3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float rh(vec3 p){ return rn(p * 3.0) * 0.10 + rn(p * 9.0) * 0.035 + rn(p * 30.0) * 0.010; }
      `+c.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        diffuseColor.rgb *= 0.62 + 0.38 * rn(vRk * 2.2) + 0.30 * rn(vRk * 11.0) + 0.22 * (rn(vRk * 55.0) - 0.4);`).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
        { float e = 0.02, h = rh(vRk); vec3 g = vec3(rh(vRk + vec3(e, 0, 0)) - h, rh(vRk + vec3(0, e, 0)) - h, rh(vRk + vec3(0, 0, e)) - h) / e;
          g = (viewMatrix * vec4(g, 0.0)).xyz; normal = normalize(normal - (g - dot(g, normal) * normal) * 0.9); }`)},a.customProgramCacheKey=()=>"rocky",a}var de=.8;function xe(a,c,s,o,e){let t=D(o),n=[];for(;n.length<a;){let f=t()*6.283,r=c+(s-c)*Math.sqrt(t()),i=e[0]+(e[1]-e[0])*t()**2,v=Math.sin(f)*r;n.push([Math.cos(f)*r,i*.35,Math.abs(v)<de?Math.sign(v)*(de+t()*.6):v,i])}return n}function O(a,c,s){let e=new ce,t=D(s);e.setAttribute("position",new V([-.5,0,0,.5,0,0,-.36,.5,.05,.36,.5,.05,0,1,.28],3)),e.setAttribute("normal",new V([0,1,.3,0,1,.3,0,1,.3,0,1,.3,0,1,.3],3)),e.setIndex([0,1,2,1,3,2,2,3,4]);let n=new T(e,new k({roughness:1,side:te}),a.length*26),f=0;for(let[r,i,v]of a)for(let u=0;u<26;u++){let l=t()*6.283,E=t()*.13*v,d=v*(.55+t()*.55);n.setMatrixAt(f,y.compose(m.set(r+Math.cos(l)*E,0,i+Math.sin(l)*E),Y.setFromEuler(J.set(.15+t()*.6,Math.PI/2-l,0,"YXZ")),ee.set(.035*(.7+v),d,d))),n.setColorAt(f++,F.set(c[t()*c.length|0]).multiplyScalar(.8+t()*.4))}return n.castShadow=!0,n.frustumCulled=!1,n}var A=(a,c,s,o,e,t)=>{let n=new w(be(e,4,t),we(new k({color:o,roughness:.95})));return n.scale.setScalar(s),n.position.set(a,s*.32,c),n.rotation.y=e*2,n.castShadow=n.receiveShadow=!0,n};var j=["#6d7278","#868a8c","#575c62","#9a9891","#7b7568"],Re={ice:()=>[I(-2.3,2.2,.85,.5,1),I(-3,1.1,.5,.32,2),I(-2.6,-1.3,.7,.4,3),I(-1.5,3.1,.42,.26,4)],gravel:()=>[Q(xe(150,.95,3.6,21,[.05,.16]),j,8),O([[-2.3,1.9,.75],[-2.7,1.2,.6],[-1.7,2.6,.7],[-2.5,-1.5,.5]],["#7d8b46","#94a052","#6b7a3c"],9)],snow:()=>[A(-2.1,2.3,.8,"#f4f9fd",1.1,.42),A(-2.7,-1,.62,"#eef5fa",2.2,.4),Q(xe(38,1.1,3.2,33,[.05,.12]),j,8)],sand:()=>[A(-2.4,1.7,.95,"#b3a28c",.6,.72),A(-1.7,2.9,.62,"#a5937d",1.7,.7),A(-2.7,-1.1,.42,"#bdac96",2.6,.7),O([[-1.7,1,.36],[-3.1,.4,.42],[-2.5,2.8,.45]],["#5f7f43","#75924e","#8aa05f"],11)],dune:()=>[O([[-1.9,1.6,.8],[-2.4,.8,.95],[-1.4,2.4,.75],[-2.5,2.3,1],[-2.4,-1.3,.7],[-3,-.4,.8],[-1.6,-2,.55]],["#8f9d58","#a9b06a","#77894a","#c0b87a"],13)]},Se={feet:()=>[],stones:()=>{let a=D(77),c=[];for(let s=0;s<230;s++){let o=a()*6.283,e=a(),t=.92+(e-.5)*.5,n=.055+a()*.045;c.push([.42+Math.cos(o)*t*1.02,Math.max(.02,(.15-Math.abs(e-.5)*.26)*(.4+a()*.8)),Math.sin(o)*t,n])}for(let s=0;s<70;s++){let o=a()*6.283,e=Math.sqrt(a())*.75;c.push([.42+Math.cos(o)*e,.005,Math.sin(o)*e,.045])}return[Q(c,j,5)]},burrow:a=>{let c=a==="sand"?"#d9ccb4":"#cdb98e",s=new z,o=new H(1,48,28),e=o.attributes.position;for(let i=0;i<e.count;i++){m.fromBufferAttribute(e,i);let v=1+.05*Math.sin(m.x*5+1)*Math.cos(m.y*6)+.04*Math.sin(m.z*7),u=Math.hypot(m.x/.5,(m.y-.26)/.42),l=m.z>0?1-P.smoothstep(u,.72,1):0;e.setXYZ(i,m.x*v,m.y*v,m.z*v-l*1.15)}o.computeVertexNormals();let t=new Float32Array(e.count*3),n=new M(c),f=new M("#1c130b");for(let i=0;i<e.count;i++){m.fromBufferAttribute(e,i);let v=Math.hypot(m.x/.5,(m.y-.26)/.42);F.copy(n).lerp(f,v<1.05&&m.z<.72&&m.z>-.6?1-P.smoothstep(v,.75,1.05):0).toArray(t,i*3)}o.setAttribute("color",new se(t,3));let r=new w(o,we(new k({vertexColors:!0,roughness:1})));return r.scale.set(1.5,1.35,1.2),r.castShadow=r.receiveShadow=!0,s.add(r,O([[-.75,-.2,.5],[.85,-.1,.55],[-1.3,.5,.45],[1.35,.45,.4]],["#7f8f4c","#95a25c","#6d7f42"],17)),s.position.set(-.7,-.05,2),s.rotation.y=2.35,[s]}},X=8,q=5,R=X*q,Ee=a=>((a+R/2)%R+R)%R-R/2,ge=a=>1-P.smoothstep(Math.abs(a),R/2-5,R/2-1);function ze(a){let c=[];if(a.isInstancedMesh){let s=a.count,o=new T(a.geometry,a.material,s*q);for(let e=0;e<q;e++)for(let t=0;t<s;t++)a.getMatrixAt(t,y),y.elements[12]+=e*X,Math.abs(y.elements[14])<.62&&(y.elements[14]+=1.2),e&&(y.elements[14]*=1+.25*Math.sin(e*5+1)),o.setMatrixAt(e*s+t,y),a.getColorAt(t,F),o.setColorAt(e*s+t,F);o.castShadow=a.castShadow,o.receiveShadow=a.receiveShadow,o.frustumCulled=!1,o.userData.src=o.instanceMatrix.array.slice(),c.push(o)}else for(let s=0;s<q;s++){let o=s?a.clone():a;o.position.x+=s*X+(s?Math.sin(s*7)*1.5:0),s&&(o.rotation.y+=s*1.7,o.position.z*=1+.3*Math.sin(s*3)),o.position.z=Math.max(1.6,Math.abs(o.position.z)),o.userData={...a.userData,px:o.position.x},c.push(o)}return c}function Ae(){let c=new me(1,1).rotateX(-Math.PI/2),s=new Float32Array(48),o=new le(s,1);c.setAttribute("aK",o);let e=new N({transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-3,uniforms:{uC:{value:new M("#6f8aa3")},uK:{value:0}},vertexShader:"attribute float aK; varying float vK; varying vec2 vQ; void main(){ vK = aK; vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",fragmentShader:`varying float vK; varying vec2 vQ; uniform vec3 uC; uniform float uK;
      float cap(vec2 p, vec2 a, vec2 b, float r){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)) - r; }
      void main(){
        vec2 h = vec2(-0.26, 0.0);
        float d = min(min(cap(vQ, h, vec2(0.34, 0.0), 0.075), cap(vQ, h, vec2(0.24, 0.24), 0.07)), cap(vQ, h, vec2(0.24, -0.24), 0.07));
        float web = smoothstep(0.05, -0.08, cap(vQ, h, vec2(0.12, 0.0), 0.17));
        float a = max(smoothstep(0.035, -0.03, d), 0.45 * web) * vK * uK;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uC, a);
        #include <colorspace_fragment>
      }`}),t=new T(c,e,48);t.frustumCulled=!1,t.renderOrder=-3,t.userData.noAO=!0,t.raycast=()=>{};let n=Array.from({length:48},()=>({x:0,z:0,r:0,k:0})),f=0;return{mesh:t,clear:()=>n.forEach(r=>r.k=0),add:(r,i,v)=>n[f++%48]={x:r,z:i,r:v,k:1},update(r,i,v,u){e.uniforms.uK.value=v,e.uniforms.uC.value.copy(u),t.visible=v>.01&&n.some(l=>l.k>0),t.visible&&(n.forEach((l,E)=>{l.k=Math.max(0,l.k-i/14),t.setMatrixAt(E,y.compose(m.set(l.x-r,.0012,l.z),Y.setFromEuler(J.set(0,l.r,0)),ee.setScalar(.58))),v&&(o.array[E]=Math.min(1,l.k*2.5))}),t.instanceMatrix.needsUpdate=o.needsUpdate=!0)}}}function Fe(){let a=new z,c={},s=(t,n)=>c[t]||=(()=>{let f=new z;for(let r of n())f.add(...t[0]==="l"?ze(r):[r]);return f.visible=!1,a.add(f),f})(),o=null,e=null;return{root:a,set(t,n){o&&(o.visible=!1),e&&(e.visible=!1),o=s("l"+t,()=>Re[t]()),e=s("n"+n+(n==="burrow"?t:""),()=>Se[n](t))},update(t,n,f=0){if(o){if(o.userData.walk!==f){o.userData.walk=f;for(let r of o.children){if(!r.isInstancedMesh){let u=Ee(r.userData.px-f),l=ge(u);r.position.x=u,r.scale.x=r.scale.z=(r.userData.sx||=r.scale.x)*Math.max(.001,l),r.userData.e=l;continue}let i=r.userData.src,v=r.instanceMatrix.array;for(let u=0;u<v.length;u+=16){let l=Ee(i[u+12]-f),E=ge(l);for(let d=0;d<12;d++)v[u+d]=i[u+d]*E;v[u+12]=l}r.instanceMatrix.needsUpdate=!0}}o.visible=t>.01,o.children.forEach(r=>{r.scale.y=(r.userData.sy||=r.scale.y)*Math.max(.001,t*(r.userData.e??1)),r.position.y=(r.userData.py??=r.position.y)*t-(1-t)*.02,r.visible=t>.02}),e.visible=n>.01,e.visible&&e.scale.setScalar(n)}}}}var $=a=>new M(a),He={ice:{top:"#5b9bd3",hor:"#d9e8f2",a:"#eef4f8",b:"#cfdfec",seaN:"#5d8ea6",seaF:"#3f6f8c",shore:999,peb:0,grain:.05,rip:1,far:"#c3d7e6",hill:.05,block:1,cloud:.5},gravel:{top:"#6f9dc4",hor:"#dbe4e8",a:"#94938d",b:"#6f726f",seaN:"#7da5a8",seaF:"#46707f",shore:21,peb:1,grain:.12,rip:0,far:"#8d9c92",hill:.085,block:0,cloud:.8},snow:{top:"#5f9ed2",hor:"#dbe9f2",a:"#f1f5f8",b:"#d3e0ea",seaN:"#5f93a8",seaF:"#376784",shore:24,peb:.12,grain:.05,rip:.8,far:"#c9dae7",hill:.06,block:1,cloud:.55},sand:{top:"#4f97d6",hor:"#d6e6ef",a:"#efe6d6",b:"#dccfb8",seaN:"#5fb7bb",seaF:"#23708c",shore:17,peb:0,grain:.16,rip:.25,far:"#93a6b0",hill:.03,block:0,cloud:.35},dune:{top:"#6a9fcd",hor:"#e3e6e4",a:"#ecdfc0",b:"#d3c198",seaN:"#6fb2b0",seaF:"#2f7388",shore:20,peb:0,grain:.16,rip:.6,far:"#92a18f",hill:.05,block:0,cloud:.55}},L=["top","hor","a","b","seaN","seaF","far"],G=["shore","peb","grain","rip","hill","block","cloud","wood","leaf"],Ne=new oe(-.45,.893);function ke(){let c=t=>t-Math.floor(t),s=new Uint8Array(262144),o=new Uint8Array(256*256*4),e=(t,n)=>{let f=c((t&255)*.1031+.137),r=c((n&255)*.103+.137),i=f*(r+33.33)+r*(f+33.33);return f+=i,r+=i,c((f+r)*f*7.13+r)};for(let t=0;t<256;t++)for(let n=0;n<256;n++){let f=(t*256+n)*4,r=Math.round(e(n,t)*255)/255;[e(n,t),e(n+1,t),e(n,t+1),e(n+1,t+1)].forEach((i,v)=>s[f+v]=Math.round(i*255)),[Math.sin(r*41)*.5+.5,Math.cos(r*57)*.5+.5,r,1].forEach((i,v)=>o[f+v]=Math.round(i*255))}return[s,o].map(t=>{let n=new ie(t,256,256);return n.needsUpdate=!0,n})}var Me=`
  uniform sampler2D tN, tC;
  float h21(vec2 p){ return texelFetch(tN, ivec2(p) & 255, 0).r; }
  float vn(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); vec4 h = texelFetch(tN, ivec2(i) & 255, 0); vec2 m = mix(h.xz, h.yw, f.x); return mix(m.x, m.y, f.y); }
  float fbm(vec2 p){ return 0.5 * vn(p) + 0.27 * vn(p * 2.03 + 7.1) + 0.15 * vn(p * 4.1 + 3.7) + 0.08 * vn(p * 8.3 + 1.9); }
`,Te=`uniform vec3 top, hor, a, b, seaN, seaF, far; uniform float shore, peb, grain, rip, hill, block, cloud, wood, leaf, uK, uN, uT, uZoom, uDip, uWalk; uniform vec2 uSea; uniform vec3 uSun, uNc;
  vec3 night(vec3 c){ return mix(c, c * uNc, uN); }
`;function $e(a,c="ice",s=[.04,.062,.115]){let o={...He,...a},e={uNc:{value:new S(...s)},uK:{value:0},uN:{value:0},uT:{value:0},uZoom:{value:1},uDip:{value:0},uWalk:{value:0},uSea:{value:Ne},uSun:{value:new S(.6,.6,.3)}};for(let h of L)e[h]={value:$(o[c][h])};for(let h of G)e[h]={value:o[c][h]??0};let[t,n]=ke();Object.assign(e,{tN:{value:t},tC:{value:n}});let f={uniforms:e,transparent:!0,depthWrite:!1},r=new N({...f,polygonOffset:!0,polygonOffsetFactor:-1,polygonOffsetUnits:-2,vertexShader:"varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",fragmentShader:`varying vec3 vW; ${Te} ${Me}
      // \u5C0F\u77F3\u982D\uFF1A\u6BCF\u4E00\u683C\u4E00\u9846\uFF0C\u56DE\u50B3\uFF08\u9AD8\u5EA6\u3001\u54EA\u4E00\u9846\uFF09
      vec2 cells(vec2 p){ vec2 i = floor(p), f = fract(p); float d = 9.0, id = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); vec3 t = texelFetch(tC, ivec2(i + g) & 255, 0).xyz; float r = t.z; vec2 o = g + 0.5 + 0.36 * (t.xy * 2.0 - 1.0) - f; o *= 1.0 + 0.35 * vec2(r - 0.5, 0.5 - r); float q = dot(o, o); if (q < d) { d = q; id = r; } } return vec2(1.0 - smoothstep(0.0, 0.42, d), id); }
      float height(vec2 p, float fine){
        float w = rip > 0.08 ? vn(vec2(p.x * 0.9 + p.y * 0.35, p.y * 3.2 - p.x * 0.9) + 1.6 * vn(p * 0.45)) : 0.0; // \u98A8\u5439\u51FA\u4F86\u7684\u9577\u689D
        float h = 0.0;
        if (rip > 0.0) h += rip * (0.55 * w + 0.25 * fbm(p * 1.3));
        if (rip < 1.0) h += (1.0 - rip) * 0.45 * fbm(p * 0.9);
        if (fine > 0.0) h += fine * (0.10 * vn(p * 9.0) + 0.05 * vn(p * 23.0)); // \u9060\u7684\u5730\u65B9\u770B\u4E0D\u5230\u7D30\u7D0B\uFF0C\u4E0D\u7528\u7B97
        return h;
      }
      void main(){
        vec2 p = (vW.xz + vec2(uWalk, 0.0)) / uZoom; // \u8D70\u8DEF\u6642\u5730\u9762\u5F80\u5F8C\u9000\uFF1B\u6D77\u5CB8\u7684\u9060\u8FD1\u4E0D\u8B8A
        float dc = distance(vW.xz, cameraPosition.xz), px = max(fwidth(p.x), fwidth(p.y));
        float fine = 1.0 - smoothstep(0.01, 0.06, px);
        float e = 0.035 + px, h0 = height(p, fine), hx = height(p + vec2(e, 0.0), fine), hz = height(p + vec2(0.0, e), fine);
        float slope = dot(vec2(h0 - hx, h0 - hz) / e, normalize(uSun.xz));
        float big = fbm(p * 0.22 + 3.0);
        vec3 c = mix(a, b, smoothstep(0.25, 0.75, big * 0.75 + 0.3 * (1.0 - h0)));
        // \u51B0\u96EA\u7684\u6697\u8655\u5E36\u85CD\uFF0C\u6C99\u7684\u6697\u8655\u5E36\u6696
        c *= 1.0 + clamp(slope, -1.0, 1.0) * mix(0.10, 0.13, rip) * (1.0 - peb);
        c = mix(c, c * vec3(0.86, 0.95, 1.03), rip * block * smoothstep(0.1, -0.5, slope));
        // \u9846\u7C92\uFF1A\u9060\u4E86\u5C31\u770B\u4E0D\u5230
        float g1 = px < 0.018 ? vn(p * 55.0) - 0.5 : 0.0, g2 = px < 0.008 ? vn(p * 130.0 + 9.0) - 0.5 : 0.0;
        c *= 1.0 + grain * 2.0 * (g1 * (1.0 - smoothstep(0.004, 0.018, px)) + g2 * (1.0 - smoothstep(0.002, 0.008, px)));
        if (leaf > 0.01) { // \u843D\u8449\u3001\u67AF\u679D\u548C\u6FD5\u6CE5\uFF1A\u8FD1\u770B\u4E00\u7247\u4E00\u7247\uFF0C\u9060\u770B\u662F\u6DF1\u6DFA\u7684\u6591
          float md = smoothstep(0.42, 0.66, fbm(p * 0.55 + 11.0));
          float nk = 1.0 - smoothstep(0.02, 0.11, px);
          vec2 lf = nk > 0.0 ? cells(p * 7.0 + 3.0 * vn(p * 1.3)) : vec2(0.0), l2 = vec2(0.0);
          float mk = smoothstep(0.45, 0.8, fbm(p * 1.1 + 21.0));
          if (mk > 0.0) l2 = cells(p * 15.0 + 9.0);
          vec3 dead = mix(vec3(0.20, 0.125, 0.065), vec3(0.42, 0.29, 0.15), fract(lf.y * 7.0)), moss = mix(vec3(0.13, 0.16, 0.06), vec3(0.24, 0.27, 0.10), fract(l2.y * 5.0));
          c = mix(c, c * vec3(0.62, 0.58, 0.55), md * leaf * 0.75);
          c = mix(c, dead * (0.5 + 0.7 * lf.x), smoothstep(0.12, 0.5, lf.x) * step(0.52, lf.y) * nk * leaf * 0.85);
          c = mix(c, moss * (0.6 + 0.6 * l2.x), mk * smoothstep(0.02, 0.5, l2.x) * leaf * mix(0.45, 0.85, nk));
        }
        if (peb > 0.01 && px < 0.14) {
          float nearK = 1.0 - smoothstep(0.03, 0.14, px);
          float cover = peb > 0.5 ? 1.0 : smoothstep(0.55, 0.66, fbm(p * 0.8 + 2.2 * fbm(p * 1.7) + 5.0)) * peb * 5.0;
          if (cover > 0.0) {
          vec2 s1 = cells(p * 5.5), s2 = cells(p * 13.0 + 4.0);
          float k1 = step(0.45, s1.y) * smoothstep(0.05, 0.3, s1.x), k2 = smoothstep(0.02, 0.35, s2.x);
          vec3 stone = mix(vec3(0.115, 0.125, 0.135), vec3(0.36, 0.345, 0.315), fract(s2.y * 7.0)) * (0.55 + 0.6 * s2.x);
          stone = mix(stone, mix(vec3(0.10, 0.11, 0.12), vec3(0.40, 0.385, 0.36), fract(s1.y * 9.0)) * (0.55 + 0.65 * s1.x), k1);
          c = mix(c, mix(c * 0.55, stone, max(k1, k2)), nearK * clamp(cover, 0.0, 1.0) * 0.9);
          }
        }
        // \u6D77\uFF1A\u5CB8\u908A\u6FD5\u6FD5\u7684\u4E00\u5708\u3001\u767D\u8272\u7684\u6D6A\u3001\u9060\u8655\u8D8A\u4F86\u8D8A\u6DF1
        float s = dot(vW.xz / uZoom, uSea) - shore / uZoom + 2.6 * (fbm(vec2(dot(p, vec2(uSea.y, -uSea.x)) * 0.16, 2.0)) - 0.5) * 2.0 / uZoom;
        float wash = 0.45 * sin(uT * 0.55) + 0.25 * sin(uT * 0.31 + 1.0), z = s * uZoom;
        c *= 1.0 - 0.34 * smoothstep(-2.6, -0.3, z + wash) * (1.0 - 0.6 * block);
        if (z > -1.5) {
          vec2 wv = vec2(dot(p, vec2(uSea.y, -uSea.x)) * 0.5, s * 2.2) * uZoom;
          float wn = vn(wv * 0.8 + vec2(uT * 0.25, -uT * 0.6)) * 0.6 + vn(wv * 2.1 - vec2(uT * 0.3, uT * 0.8)) * 0.4;
          float calm = 1.0 - smoothstep(20.0, 110.0, dc);
          vec3 w = mix(seaN, seaF, smoothstep(0.0, 26.0, z)) * (0.82 + 0.36 * mix(0.5, wn, 0.35 + 0.65 * calm));
          w = mix(w, hor, 0.16 + 0.22 * smoothstep(0.62, 0.9, wn) * calm);
          float line = fbm(vec2(wv.x * 0.7, uT * 0.12)) * 2.4;
          float foam = smoothstep(0.75, 0.15, abs(z + wash - 0.35 - line * 0.25)) + 0.75 * smoothstep(0.55, 0.1, abs(z + wash * 1.6 - 3.0 - line)) + 0.5 * smoothstep(0.6, 0.1, abs(z + wash * 2.0 - 7.5 - line * 1.8));
          foam *= 0.35 + 0.9 * vn(wv * 3.3 + uT * 0.15);
          w = mix(w, vec3(0.93, 0.96, 0.97), clamp(foam, 0.0, 0.92));
          c = mix(c, w, smoothstep(-0.25, 0.25, z + wash));
        }
        float haze = max((1.0 - exp(-dc * 0.0045)) * 0.9, smoothstep(168.0, 179.5, dc) * 0.55);
        c = mix(c, hor, clamp(haze, 0.0, 1.0));
        gl_FragColor = vec4(night(c), uK);
      }`});Object.assign(r,{tN:t,tC:n});let i=new w(new fe(180,72),r);i.rotation.x=-Math.PI/2,i.renderOrder=-4;let v=new N({...f,side:W,vertexShader:"varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",fragmentShader:`varying vec3 vD; ${Te} ${Me}
      void main(){
        vec3 d = normalize(vD);
        float el = d.y + uDip, az = atan(d.z, d.x), edge = fwidth(el) * 1.2;
        if (uK > 0.999 && el < -0.02) { gl_FragColor = vec4(night(hor), uK); return; } // \u5730\u5E73\u7DDA\u4EE5\u4E0B\u4E00\u5B9A\u88AB\u5730\u9762\u84CB\u4F4F
        vec3 c = mix(hor, top, 1.0 - exp(-max(el, 0.0) * 3.4));
        float sun = max(dot(d, normalize(uSun)), 0.0);
        c += vec3(1.0, 0.9, 0.72) * (0.10 * pow(sun, 8.0) + 0.35 * pow(sun, 180.0)) * (1.0 - uN);
        // \u96F2\uFF1A\u8584\u8584\u7684\u3001\u62C9\u9577\u7684
        vec2 q = d.xz / (max(el, 0.0) + 0.16);
        float cl = el > 0.0 ? fbm(vec2(q.x * 0.55 + uT * 0.004, q.y * 1.15) + 1.3 * vn(q * 0.4)) : 0.0;
        c = mix(c, vec3(0.95, 0.97, 0.98), smoothstep(0.62 - 0.28 * cloud, 0.86, cl) * 0.72 * smoothstep(0.0, 0.10, el));
        // \u9060\u5C71\uFF0F\u51B0\u5C71\uFF1A\u6D77\u7684\u90A3\u4E00\u908A\u4F4E\u4E00\u9EDE\uFF08\u6700\u9AD8\u4E0D\u5230 0.13\uFF0C\u4E0A\u9762\u7684\u5929\u7A7A\u4E0D\u7528\u7B97\uFF09
        float m = 0.0;
        if (el < 0.14 + edge) {
        float seaside = shore > 900.0 ? 0.0 : smoothstep(-0.25, 0.35, dot(normalize(d.xz), uSea));
        vec2 ring = vec2(cos(az), sin(az));
        float soft = 0.35 + 0.65 * fbm(ring * 3.1 + 5.0) + 0.16 * vn(ring * 21.0);
        float n1 = vn(ring * 6.5 + 2.0), flatTop = smoothstep(0.50, 0.54, n1) * (0.55 + 0.35 * vn(ring * 2.3)) + 0.05 * vn(ring * 60.0);
        float hh = hill * mix(soft, max(flatTop, 0.35 * soft), block) * (1.0 - seaside * mix(0.86, 0.35, block));
        if (wood > 0.01) { // \u4E00\u6392\u6A39\uFF1A\u9AD8\u9AD8\u4F4E\u4F4E\u3001\u5713\u7684\u548C\u5C16\u7684
          float t1 = vn(ring * 46.0 + 3.0), t2 = vn(ring * 120.0 + 8.0), t3 = vn(ring * 330.0), sp = az * 95.0, cone = (1.0 - abs(fract(sp) - 0.5) * 2.0) * step(0.62, h21(vec2(floor(sp), 3.0))) * (0.6 + 0.6 * h21(vec2(floor(sp), 9.0)));
          hh = max(hh, wood * (0.034 + 0.020 * t1 + 0.012 * t2 + 0.005 * t3 + 0.034 * pow(cone, 1.4)) * (1.0 - 0.45 * seaside));
        }
        m = smoothstep(hh + edge, hh - edge, el) * step(0.0008, hh);
        float shade = 0.86 + 0.24 * vn(vec2(az * 26.0, el * 120.0)) - 0.12 * (1.0 - smoothstep(0.0, max(hh, 0.001), el));
        shade *= mix(1.0, 0.72 + 0.55 * vn(vec2(az * 160.0, el * 260.0)), wood);
        c = mix(c, mix(far * shade, hor, 0.28 + 0.14 * (1.0 - smoothstep(0.0, 0.03, el))), m);
        }
        c = mix(c, hor, (1.0 - smoothstep(-0.004, 0.004, el)) * (1.0 - m * 0.6));
        c = night(c);
        // \u661F\u661F
        if (uN > 0.01 && el > 0.02) { vec2 g = vec2(az * 60.0, el * 95.0), id = floor(g); float r = h21(id); vec2 o = fract(g) - 0.5 - 0.3 * vec2(sin(r * 60.0), cos(r * 91.0)); c += uN * step(0.93, r) * smoothstep(0.12, 0.0, length(o)) * (0.25 + 0.55 * fract(r * 37.0)) * (1.0 - m) * smoothstep(0.02, 0.2, el); }
        gl_FragColor = vec4(c, uK);
      }`}),u=new w(new H(188,48,32),v);u.renderOrder=-5;for(let h of[i,u])h.frustumCulled=!1,h.userData.noAO=!0,h.raycast=()=>{};let l=new z;l.add(u,i);let E={},d=(h,p)=>E[p]||=(()=>{let g=o[p],C=new ne,K=new pe(h),B=new N({side:W,uniforms:{t:{value:$(g.top)},h:{value:$(g.hor)},g:{value:$(g.a)}},vertexShader:"varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",fragmentShader:`uniform vec3 t, h, g; varying vec3 v; void main(){ vec3 d = normalize(v); vec3 c = d.y > 0.0 ? mix(h * 1.1, mix(t, h, 0.45), smoothstep(0.0, 0.7, d.y)) : g * mix(0.95, 0.55, smoothstep(0.0, 0.9, -d.y));
        c += vec3(1.0, 0.94, 0.84) * 9.0 * smoothstep(0.955, 0.985, dot(d, normalize(vec3(0.66, 0.66, 0.33)))); gl_FragColor = vec4(c, 1.0); }`});C.add(new w(new H(5,32,20),B));let U=K.fromScene(C,.02).texture;return K.dispose(),U})(),x={},b={},Z=h=>{for(let p of L)h[p]=e[p].value.clone();for(let p of G)h[p]=e[p].value;h.zoom=e.uZoom.base??1};return Z(x),Z(b),{root:l,u:e,lightMap:d,set(h,p){Z(x);for(let g of L)b[g]=$(o[h][g]);for(let g of G)b[g]=o[h][g]??0;b.zoom=p},mix(h){for(let p of L)e[p].value.lerpColors(x[p],b[p],h);for(let p of G)e[p].value=x[p]+(b[p]-x[p])*h;e.shore.value=1/(1/x.shore+(1/b.shore-1/x.shore)*h),e.uZoom.base=x.zoom*(b.zoom/x.zoom)**h},update({k:h,night:p,t:g,camera:C,dolly:K,sun:B,walk:U}){e.uWalk.value=U,e.uK.value=h,e.uN.value=p,e.uT.value=g,e.uZoom.value=e.uZoom.base*K,e.uSun.value.copy(B),l.visible=h>.004,u.position.copy(C.position),e.uDip.value=Math.max(0,C.position.y)/180}}}var Ce=`
  vec3 h3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    #define N(a) h3(i + a).x
    return mix(mix(mix(N(vec3(0,0,0)), N(vec3(1,0,0)), f.x), mix(N(vec3(0,1,0)), N(vec3(1,1,0)), f.x), f.y), mix(mix(N(vec3(0,0,1)), N(vec3(1,0,1)), f.x), mix(N(vec3(0,1,1)), N(vec3(1,1,1)), f.x), f.y), f.z); }
`;function Pe(a,{n:c,dens:s,lay:o=.5,long:e=1,root:t=.56,tip:n=1.06,curl:f=2.6,crown:r=0,back:i=!1}){let v=a.onBeforeCompile,u=Object.prototype.hasOwnProperty.call(a,"customProgramCacheKey")?a.customProgramCacheKey():"",l=d=>d.toFixed(4),E={value:c};return a.alphaToCoverage=!0,a.onBeforeCompile=(d,x)=>{v.call(a,d,x),d.uniforms.uN=E,d.vertexShader=`uniform float uN; attribute float aLen; attribute vec3 aRest; varying float vT, vFL; varying vec3 vR;
`+d.vertexShader.replace("#include <begin_vertex>",`
      vT = (float(gl_InstanceID) + 1.0) / uN;
      vR = aRest;
      vFL = aLen;
      vec3 lay = ${r?`mix(vec3(-0.25, -1.0, 0.0), vec3(-1.0, -0.3, 0.0), smoothstep(${l(r-.08)}, ${l(r+.05)}, aRest.y))`:i?"vec3(-1.0, -0.22, 0.0)":"vec3(-0.25, -1.0, 0.0)"}; lay -= normal * dot(lay, normal);
      vec3 transformed = position + (normal * vT * ${l(1-o*.45)} + lay * vT * vT * ${l(o)}) * aLen;`),d.fragmentShader=`varying float vT, vFL; varying vec3 vR;
`+Ce+d.fragmentShader.replace("#include <alphatest_fragment>",`
      {
        if (vFL < 0.0002) discard;
        // \u4E00\u5C0F\u64AE\u4E00\u5C0F\u64AE\u9760\u5728\u4E00\u8D77\uFF1A\u8D8A\u5F80\u6BDB\u5C16\uFF0C\u8D8A\u5F80\u90A3\u4E00\u64AE\u7684\u4E2D\u9593\u6536
        ${r?`float hd = smoothstep(${l(r-.08)}, ${l(r+.05)}, vR.y); vec3 R = vec3(vR.x, vR.y - ${l(r)}, vR.z) * mix(vec3(1.0, ${l(1/e)}, 1.0), vec3(${l(1/e)}, 1.0, 1.0), hd) + 1.0;`:i?`vec3 R = vR * vec3(${l(1/e)}, 1.0, 1.0);`:`vec3 R = vR * vec3(1.0, ${l(1/e)}, 1.0);`}
        float tuft = n3(R * ${l(s*.26)}), big = n3(R * ${l(s*.076)} + 7.0), k = ${l(s*.34)};
        vec3 q = R * ${l(s)} + (vec3(n3(R * k + 3.0), n3(R * k + 19.0), n3(R * k + 41.0)) - 0.5) * ${l(f)} * vT;
        vec3 rn = h3(floor(q));
        float d = length(fract(q) - 0.5 - (rn - 0.5) * 0.3), tall = (0.45 + 0.55 * rn.y) * (0.62 + 0.55 * tuft);
        float hair = smoothstep(0.0, 0.16, tall * (1.25 - d * 1.1) - vT);
        float mean = 1.0 - smoothstep(0.25, 0.95, vT * (1.25 - 0.45 * tuft)); // \u96E2\u5F97\u9060\u770B\u4E0D\u5230\u4E00\u6839\u4E00\u6839\uFF1A\u7528\u5E73\u5747\u7684\u758F\u5BC6
        float far = smoothstep(0.55, 1.5, max(length(dFdx(q)), length(dFdy(q))));
        float a = mix(hair, mean, far);
        ${i?"float few = smoothstep(0.0, 0.055, vFL); a *= mix(step(rn.x, few), few, far); // \u6BDB\u77ED\u7684\u5730\u65B9\u4E5F\u8B8A\u7A00\uFF0C\u908A\u754C\u624D\u4E0D\u6703\u662F\u4E00\u689D\u7DDA":""}
        if (a < 0.06) discard;
        diffuseColor.a = a;
        diffuseColor.rgb *= mix(${l(t)}, ${l(n)}, vT) * (0.90 + 0.20 * big) * mix(0.92 + 0.16 * rn.z, 1.0, far);
      }`)},a.customProgramCacheKey=()=>u+"fur"+[c,s,o,e,t,n,f,r,i],a.userData.setLayers=(d,x)=>d.count=E.value=x,a}function _e(a,c,s){let o=new T(a,c,s),e=new _;for(let t=0;t<s;t++)o.setMatrixAt(t,e);return o.receiveShadow=!0,Object.defineProperty(o,"castShadow",{get:()=>!1,set(){}}),o.raycast=()=>{},o.userData.noAO=!0,o.frustumCulled=!1,o.renderOrder=1,o}export{Pe as a,_e as b,be as c,Q as d,we as e,Ae as f,Fe as g,$e as h};
