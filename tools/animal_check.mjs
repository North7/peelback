// node tools/animal_check.mjs（Node 22.15 以上）。使用和網站相同的模型、步態和骨架。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
import {openBin} from '../animal/bin.js';
import {GAIT, walkAt, stride} from '../animal/moves.js';

const deps = process.env.TEARDOWN_DEPS || process.env.HOME + '/.claude/skills/teardown/node_modules';
const hooks = registerHooks({
  resolve(name, ctx, next) {
    return next(name === 'three' ? pathToFileURL(deps + '/three/build/three.module.js').href : name, ctx);
  },
});
const {Rig, pose0} = await import('../animal/rig.js');
hooks.deregister();

const load = id => openBin(inflateSync(readFileSync(new URL('../animal/sk/' + id + '.bin', import.meta.url))));
const frames = 240;
for (const [id, gait] of Object.entries(GAIT)) {
  const d = load(id), rig = new Rig(), h = d.joints[11][1];
  rig.set(d.joints, {earUp: d.earUp, hang: id === 'eleph'});
  const feet = [14, 23, 18, 28], contacts = feet.map(() => 0);
  for (let i = 0; i < frames; i++) {
    const phase = i / frames, pose = pose0();
    walkAt(pose, phase, gait, h, 1, id);
    rig.solve(pose);
    const tag = id + ' 第 ' + i + ' 幀';
    assert(rig.M.every(m => m.elements.every(Number.isFinite)), tag + ' 骨架含無效值');
    for (const [k, joint] of feet.entries()) {
      const local = (phase + gait.ph[k]) % 1;
      if (local >= gait.duty) continue;
      contacts[k]++;
      // 將向後移動的地面扣掉，量測腳趾定位點和著地瞬間的差距。
      const dx = rig.pos[joint].x - rig.fx(k) + (stride(gait) * local - gait.s / 2) * h;
      const dy = rig.pos[joint].y - d.joints[joint][1];
      assert(Math.hypot(dx, dy) / d.S < .001, tag + ' 著地偏差超過 1 毫米，關節 ' + joint);
    }
  }
  assert(contacts.every(n => n > 0 && n < frames), id + ' 缺少著地或抬腿階段');
  console.log(id, frames + ' 幀通過');
}
