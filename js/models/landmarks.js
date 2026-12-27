// 各島地標：依 geo.js 的 marks 擺放。造型在 marks/ 底下，按地區分檔。
// MARKS[代號](k) 把造型畫進 Kit；正面朝 +z，原點在地面中心。sea 的地標站在海面高度。
import * as THREE from 'three';
import { levelY } from '../world/island.js';
import { Kit } from './kit.js';
import { HOME } from './marks/home.js';
import { ASIA_MARKS } from './marks/asia.js';
import { AMERICA_MARKS } from './marks/america.js';
import { EUROPE_MARKS } from './marks/europe.js';
import { LIVE } from './marks/live.js';

export const MARKS = { ...HOME, ...ASIA_MARKS, ...AMERICA_MARKS, ...EUROPE_MARKS };
const SCALE = { eiffel: 1.1, pyramid: 0.75, torii: 0.62 };
const FLOAT = { junk: 1, viking: 1 }, TURN = { bridge: 0.95, junk: -0.5, viking: -0.45, torii: 0.2, mancha: -0.1 };
/** 有刻字的地標不做遠景簡化，否則筆畫會糊掉 */
const KEEP = new Set(['gatestone']);
const movers = [], marks = [];
let eyeY = 0;
/** 一次蓋一個地標，中間可以喘口氣（給 app/stage.js 分段用） */
export function* decorateSteps(R, group) {
  for (const mk of R.marks || []) {
    const f = MARKS[mk.t];
    if (!f) continue;
    const k = new Kit();
    f(k);
    yield;
    const m = k.mesh(), y = mk.sea ? 0 : levelY(mk.lv || 0) + 0.02, sc = SCALE[mk.t] || 1;
    m.name = mk.t;
    m.userData.noLod = KEEP.has(mk.t);
    m.position.set(mk.x, y, mk.z);
    m.rotation.y = TURN[mk.t] || 0;
    m.scale.setScalar(sc);
    group.add(m);
    m.onBeforeRender = (_r, _s, cam) => {
      eyeY = cam.position.y;
    };
    const all = [m];
    if (FLOAT[mk.t]) {
      m.userData.live = true;
      movers.push([
        m,
        (o, t) => {
          o.position.y = y + Math.sin(t * 1.1 + mk.x) * 0.08;
          o.rotation.z = Math.sin(t * 0.8 + mk.x) * 0.03;
        },
      ]);
    }
    for (const [q, x, h, z, fn, s = 1] of LIVE[mk.t]?.() || []) {
      const o = q.mesh(), pv = new THREE.Group();
      pv.position.copy(m.position);
      pv.rotation.y = m.rotation.y;
      pv.scale.setScalar(sc);
      o.castShadow = false;
      o.position.set(x, h, z);
      o.scale.setScalar(s);
      o.userData.live = true;
      pv.add(o);
      group.add(pv);
      all.push(pv);
      movers.push([o, fn]);
    }
    marks.push([all, sc, mk.r]);
    yield;
  }
}
export const decorate = (R, group) => {
  for (const _ of decorateSteps(R, group)) void _;
};
let zoomed = -1;
/** 全景時地標放大（像地圖上的圖示），拉近時回到正常比例 */
export function tick(t) {
  for (const [m, f] of movers) f(m, t);
  const q = Math.min(1, Math.max(0, (eyeY - 90) / 280)), z = q * q * (3 - 2 * q);
  if (Math.abs(z - zoomed) < 0.004) return;
  zoomed = z;
  for (const [all, sc, r] of marks) {
    const s = sc * (1 + z * (r > 4.5 ? 0.3 : r > 3 ? 0.65 : 1));
    for (const m of all) m.scale.setScalar(s);
  }
}
