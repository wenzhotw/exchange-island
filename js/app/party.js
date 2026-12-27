// 迎賓佈置：選到學校時，在它周圍擺幾組花圃、旗串、小攤，離開就收起。
// 造型在 js/models/welcome.js（每座島一套主題），這裡只管放哪裡、怎麼進出場。
import * as THREE from 'three';
import { toy } from '../world/materials.js';
import { H } from '../world/level.js';

const ON = true; // 整個關掉就改成 false；網址 ?party=0 也能關
const FEW = 3; // 手機和精簡模式最多幾組
const SIDE = 2; // 主角同一側最多幾組
const WANT = 3; // 少於這個數就把佈置縮小再試
const SMALLER = [0.82, 0.68];
const IN = 0.5, OUT = 0.22, WAVE = 0.08; // 彈出、收起、每組間隔幾秒
/** 每一區最理想的位置：[離主角左右多遠, 往鏡頭多遠]，單位同場景。實際位置從附近挑空的 */
const ZONES = { side: [4.4, 0.2], front: [4.3, 4.4], back: [5, -3.8] };
/** 候選位置：左右 2.8 到 10、前後 -8 到 6.4。正前方留給名牌，所以靠中間的只有前景才用 */
const SPOTS = [];
for (let u = 2.8; u < 10.1; u += 0.6) for (let f = -8; f < 7; f += 0.8) for (const sign of [1, -1]) if (u > 3.3 || f > 3.9) SPOTS.push([u, f, sign]);
const scaled = (set, size) => ({ ...set, r: set.r * size, h: set.h * size, size, from: set });

/** 兩個範圍疊在一起的面積，佔小的那個幾成 */
function overlap(a, b) {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]), size = r => (r[2] - r[0]) * (r[3] - r[1]);
  return w > 0 && h > 0 ? (w * h) / Math.min(size(a), size(b)) : 0;
}

export class Party {
  constructor(scene) {
    this.scene = scene;
    this.live = []; // 在場上的：{ mesh, at 進場時間, gone 開始收起的時間 }
    this.on = ON && new URLSearchParams(location.search).get('party') !== '0';
    this.sets = {};
    this.make = null;
  }
  /** 造型檔另外載入，沒有或壞掉就不放佈置 */
  async load() {
    if (!this.on) return;
    try {
      this.make = (await import('../models/welcome.js')).welcomeSets;
    } catch (e) {
      this.on = false;
      console.warn('沒有迎賓佈置', e.message);
    }
  }
  /** 某座島的佈置，第一次用到才做 */
  of(region) {
    if (!this.make) return [];
    return (this.sets[region] ||= this.make(region).map(s => {
      const geometry = s.geometry || s.mesh.geometry;
      geometry.computeBoundingBox();
      return { geometry, material: s.mesh?.material || toy, r: s.r, where: s.w || 'any', h: geometry.boundingBox.max.y, size: 1 };
    }));
  }

  /**
   * 決定每一組放哪裡，放不下就少放。
   * free(x, z, r)：地面空不空；ok(x, z, r, h)：在畫面上會不會切邊、擋到別的東西；seen(x, z, r, h)：看不看得清楚；rect(x, z, r, h)：在畫面上的範圍；crowd(x, z, r)：要請幾樣原有的東西讓位。
   */
  arrange(region, { s, yaw, small, free, ok, seen, rect, crowd, depth }) {
    const c = Math.cos(yaw), n = Math.sin(yaw), placed = [], sets = this.of(region), most = small ? FEW : sets.length;
    const put = set => {
      const list = [];
      for (const [side, front, sign] of SPOTS) {
        if (placed.filter(p => p.sign === sign).length >= SIDE) continue;
        const u = sign * (side + Math.max(0, set.r - 0.9)), x = s.x + u * c + front * n, z = s.z - u * n + front * c;
        const zone = front > 2.4 ? 'front' : front < -2 ? 'back' : 'side', [a, b] = ZONES[zone];
        let cost = Math.hypot(side - a, front - b) * 0.22 + (set.where === 'any' || set.where === zone ? 0 : 0.9) + (zone === 'back' ? 0.4 : 0);
        for (const p of placed) {
          const gap = Math.hypot(p.x - x, p.z - z) - p.set.r - set.r;
          if (gap < 0.3) cost += 99;
          cost += Math.max(0, 1.5 - gap) * 0.3 + (p.zone === zone ? 0.35 : 0) + (p.sign === sign ? 0.5 : 0);
        }
        cost += Math.min(4, crowd(x, z, set.r)) * 0.15;
        if (cost < 90) list.push({ set, x, z, zone, sign, cost, yaw: yaw - sign * (zone === 'front' ? 0.35 : 0.25) });
      }
      // 從最理想的開始試，第一個空得下又不擋到人的就是它
      const best = list.sort((p, q) => p.cost - q.cost).find(p => {
        p.box = rect(p.x, p.z, set.r, set.h);
        p.depth = depth(p.x, p.z);
        if (placed.some(q => overlap(p.box, q.box) > 0.05) || !ok(p.x, p.z, set.r, set.h)) return false; // 快的先查
        return free(p.x, p.z, set.r) && seen(p.x, p.z, set.r, set.h);
      });
      if (best) placed.push(best);
      return !!best;
    };
    const rest = sets.filter(set => placed.length >= most || !put(set)), want = Math.min(most, WANT);
    // 原尺寸放不下，就把還沒放的縮小再試；還是太少，矮的那幾組可以再用一次
    for (const size of SMALLER) for (const set of rest) if (placed.length < want && !placed.some(p => p.set.from === set)) put(scaled(set, size));
    for (const set of [...sets].sort((p, q) => p.r - q.r)) if (placed.length < 2 && set.h < 1.8) put(scaled(set, SMALLER[1]));
    return placed;
  }

  /** 換一批：舊的收起，新的等鏡頭到了再彈出（now 省略＝直接出現） */
  set(placed, now = null) {
    this.clear(now);
    this.next = placed;
    if (now === null) this.enter(-9);
  }
  enter(now) {
    (this.next || []).forEach((p, i) => {
      const mesh = new THREE.Mesh(p.set.geometry, p.set.material);
      mesh.position.set(p.x, H, p.z);
      mesh.rotation.y = p.yaw;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.scale.setScalar(now < 0 ? p.set.size : 0.001);
      this.scene.add(mesh);
      this.live.push({ mesh, r: p.set.r, size: p.set.size, at: now + i * WAVE, gone: null });
    });
    this.next = null;
  }
  clear(now = null) {
    this.next = null;
    for (const t of this.live) t.gone ??= now ?? -9;
    if (now === null) this.tick(0);
  }
  /** 回傳 true＝還在動 */
  tick(now) {
    let moving = false;
    this.live = this.live.filter(({ mesh, size: full, at, gone }) => {
      if (gone !== null) {
        const a = gone < 0 ? 1 : (now - gone) / OUT;
        if (a >= 1) return void mesh.removeFromParent();
        mesh.scale.setScalar(Math.max(0.001, (1 - a * a) * full));
        return (moving = true);
      }
      const a = at < 0 ? 1 : Math.min(1, Math.max(0, (now - at) / IN)), b = a - 1;
      const size = a >= 1 ? full : Math.max(0.001, (1 + 2.7 * b ** 3 + 1.7 * b ** 2) * full); // 稍微衝過頭再回來
      if (mesh.scale.x !== size) moving = true;
      mesh.scale.setScalar(size);
      return true;
    });
    return moving;
  }
}
