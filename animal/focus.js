// 使用主鏡頭已有的深度，讓遠處的植被失焦。近景、毛尖和腳下的地面保持清楚。
import * as THREE from 'three';

export function wildlifeFocus(pass, camera) {
  const u = pass.uniforms;
  u.sceneDepth = {value: null};
  u.focus = {value: new THREE.Vector4()};
  u.groundRay = {value: new THREE.Vector4()};
  u.pixel = {value: new THREE.Vector2()};
  const m = pass.material;
  m.fragmentShader = m.fragmentShader.replace('void main() {', `
    uniform highp sampler2D sceneDepth;
    uniform vec4 focus, groundRay;
    uniform vec2 pixel;
    float distanceAt(vec2 uv) {
      float z = texture2D(sceneDepth, uv).x;
      // 天空和地表沒有寫入深度，以視線和地面的交點補出距離。
      float rayY = dot(groundRay.xyz,vec3(uv*2.-1.,1.));
      float floorD = groundRay.w / max(.0001,-rayY);
      return min(floorD, focus.x * focus.y / (focus.y - z*(focus.y-focus.x)));
    }
    void main() {`).replace('gl_FragColor = texture2D( tDiffuse, vUv );', `
      vec4 base = texture2D(tDiffuse,vUv);
      gl_FragColor = base;
      if (focus.w>.01) {
        float radius = focus.w * smoothstep(1.8,10.,distanceAt(vUv)-focus.z);
        if(radius>.38) {
          vec2 spiral = vec2(0.,1.);
          float count = 1.;
          for(int i=0;i<16;i++){
            spiral = mat2(-.73737,.67549,-.67549,-.73737)*spiral;
            vec2 uv = vUv+spiral*pixel*radius*sqrt((float(i)+.5)/16.);
            float k = smoothstep(.7,1.85,distanceAt(uv)-focus.z);
            base += k*texture2D(tDiffuse,uv);
            count += k;
          }
          gl_FragColor = base/count;
        }
      }`);
  const at = new THREE.Vector3();
  return (depth, S, model) => {
    u.sceneDepth.value = depth;
    camera.updateMatrixWorld();
    const p = camera.projectionMatrix.elements, v = camera.matrixWorld.elements;
    u.groundRay.value.set(v[1]/p[0],v[5]/p[5],v[1]*p[8]/p[0]+v[5]*p[9]/p[5]-v[9],Math.max(.01,v[13]));
    u.pixel.value.set(1/depth.image.width, 1/depth.image.height);
    at.set(0,model.B.d.height*.5,0).applyMatrix4(model.root.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    const radius = Math.min(7, depth.image.height*.007) * THREE.MathUtils.clamp(14/Math.max(1,-at.z),.58,1.55);
    u.focus.value.set(camera.near,camera.far,-at.z, S.layer || S.xray || S.exploded || !model.root.visible ? 0 : radius);
  };
}
