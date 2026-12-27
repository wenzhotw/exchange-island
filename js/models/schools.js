// 決定一所學校長什麼樣：有專屬代表建築就用它，否則用符合當地的小校舍。
import { SCHOOLS } from '../data/schools.js';
import { HEROES } from './heroes.js';
import { house, look } from './houses.js';
import { Kit, lite } from './kit.js';

export const isHero = s => s.zh in HEROES;

/** 替一座島上的每所學校配一套造型：和附近鄰居差越多越好，而且全島不重複 */
const plan = {};
/** 指定屋瓦（STYLE 裡的序號）：身後的地標同色時用，才分得出誰是主角 */
const ROOF = { 荷榭大學: 3 }; // 後面是藍紫屋頂的法國古堡，改用珊瑚紅
function dress(region) {
  const done = [], used = new Set();
  SCHOOLS.filter(s => s.r === region && !isHero(s)).forEach((s, i) => {
    const n = look(s.c);
    let best = null;
    for (let t = 0; t < n.t; t++)
      for (let c = 0; c < n.c; c++) {
        if (s.zh in ROOF && c !== ROOF[s.zh]) continue;
        let cost = ((t * 7 + c * 3 + i * 5) % 11) * 0.02; // 沒有鄰居時也輪著用
        for (const o of done) {
          const d = Math.hypot(o.x - s.x, o.z - s.z), same = o.name === n.name(t);
          cost += same * (o.c === c ? 0.7 : 0.25); // 整座島平均分配，同款又同色的更要避開
          if (d < 16) cost += ((same * (d < 10 ? 3.2 : 1.4) + (o.c === c) * 1.5) * (16 - d)) / 16;
        }
        if (!best || cost < best.cost) best = { cost, t, c, name: n.name(t) };
      }
    // 其餘細節照順序輪，撞到一樣的就往下一組換
    for (let j = i; ; j++) {
      Object.assign(best, { w: (j * 5 + best.c) % n.w, a: (j + best.t) % n.a, f: (j * 3 + best.t) % n.f, b: (j * 2 + best.c) % n.b, m: (j >> 1) % 2 });
      const key = [best.name, best.f, best.b, best.m].join();
      if (!used.has(key) || j > i + 60) {
        used.add(key);
        break;
      }
    }
    done.push((plan[s.id] = { ...best, x: s.x, z: s.z }));
  });
}
/** 一所學校的網格。userData.mid＝中景用的省面版本 */
export function school(s) {
  if (!isHero(s) && !plan[s.id]) dress(s.r);
  const build = () => {
    if (!isHero(s)) return house(s.c, plan[s.id]);
    const k = new Kit();
    HEROES[s.zh].build(k);
    return k;
  };
  const m = build().mesh();
  m.userData.mid = lite(build).geometry(); // 中景版，給 app/lod.js 用
  return m;
}
