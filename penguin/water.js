// 潛水時的散射光。光束沿視線投影，轉鏡頭時水面留在上方，深度增加後逐漸變暗。
import * as THREE from 'three';

export function waterLight(dive) {
  const uniforms = {uDive: dive, uNight: {value: 0}, uSea: {value: new THREE.Color()}};
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(70, 36, 18), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, transparent: true,
    vertexShader: `
      varying vec3 vDir;
      void main(){
        vDir=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uDive, uSea;
      uniform float uNight;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(vDir);
        float depth=uDive.z, t=uDive.y;
        float sun=(1.-.83*uNight)*(1.-smoothstep(.02,.94,depth));
        vec3 top=vec3(.37,.88,.97), low=vec3(.002,.024,.061);
        float slope=smoothstep(-.46,.48,d.y);
        vec3 c=mix(low,uSea,.20+.78*slope);
        c=mix(c,top,.46*sun*pow(slope,3.));
        // 波紋折射出的明暗束，較細的光束在深水裡先消失。
        vec2 p=(d.xz+vec2(.23,-.07))/(1.15-.72*d.y);
        vec2 drift=vec2(.075,-.031)*t;
        float mist=noise(p*7.+drift);
        vec2 beam=d.xz+vec2(.16,-.12)*d.y;
        beam/=max(.14,length(beam));
        float rays=.62*noise(beam*19.+mist*.47+drift)+.28*noise(beam*46.+drift*1.5)+.10*noise(beam*94.+drift*3.);
        c*=.90+.18*mist+(.09+.32*sun)*(.5+slope)*(rays-.5);
        c+=sun*vec3(.20,.35,.35)*pow(rays,3.)*(.04+.64*slope);
        vec2 surf=d.xz/max(d.y,.13)*5.;
        float chop=noise(surf+drift*3.)+.35*noise(surf*3.5-drift*4.);
        float wave=noise(surf*5.+chop*2.+drift);
        c+=vec3(.40,.56,.53)*sun*smoothstep(.14,.76,d.y)*smoothstep(.39,.93,wave+.24*chop);
        c*=mix(vec3(1.),vec3(.19,.29,.44),uNight);
        gl_FragColor=vec4(c,uDive.x);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = -5;
  mesh.userData.update = (camera, color, night) => {
    mesh.position.copy(camera.position);
    uniforms.uSea.value.copy(color);
    uniforms.uNight.value = night;
  };
  return mesh;
}

// 氣泡中心可以看穿，在掠射角反光。
export function bubbles() {
  const m = new THREE.MeshStandardMaterial({color:'#c2efff', roughness:.17, transparent:true, depthWrite:false});
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      float v = clamp(dot(normalize(vViewPosition),normal),0.,1.);
      diffuseColor.a *= .10+.90*pow(1.-v,1.35)+.34*smoothstep(.62,.98,normal.y);
      #include <opaque_fragment>`);
  };
  return m;
}
