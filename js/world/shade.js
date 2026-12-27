// 接觸陰影：一張俯視的單色圖，記錄「地面這一點被多暗的東西貼著」。
// 草地和步道的著色器讀它，所以整張地圖只多一次貼圖取樣，沒有額外的繪製，也不用全螢幕後製。
import * as THREE from 'three';
import { REGIONS } from '../data/geo.js';

const small = Math.min(innerWidth, innerHeight) < 620;
const K = small ? 2 : 3; // 每單位幾格
const REACH = 1.15; // 陰影從物件邊緣往外散多遠
const box = [1e9, 1e9, -1e9, -1e9];
for (const {
  pos: [x, z],
  box: b,
} of REGIONS) {
  box[0] = Math.min(box[0], x + b[0] - 4);
  box[1] = Math.min(box[1], z + b[1] - 4);
  box[2] = Math.max(box[2], x + b[2] + 4);
  box[3] = Math.max(box[3], z + b[3] + 4);
}
const W = Math.ceil((box[2] - box[0]) * K),
  D = Math.ceil((box[3] - box[1]) * K),
  data = new Uint8Array(W * D);
const texture = new THREE.DataTexture(data, W, D, THREE.RedFormat);
texture.unpackAlignment = 1;
texture.magFilter = texture.minFilter = THREE.LinearFilter;
texture.needsUpdate = true;

export const uShade = { value: texture };
export const uShadeRect = { value: new THREE.Vector4(box[0], box[1], 1 / (box[2] - box[0]), 1 / (box[3] - box[1])) };

/** 走過圓形範圍內的每一格，算出這塊接觸陰影在那一格的濃度（0 到 255） */
function each(x, z, r, k, reach, fn) {
  const cx = (x - box[0]) * K,
    cz = (z - box[1]) * K,
    R = (r + reach) * K,
    r0 = r * K * 0.92;
  for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(D - 1, cz + R); j++) {
    for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(W - 1, cx + R); i++) {
      const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz);
      if (d >= R) continue;
      const t = d <= r0 ? 1 : 1 - (d - r0) / (R - r0);
      fn(j * W + i, Math.floor(255 * k * t * t * (3 - 2 * t)));
    }
  }
  texture.needsUpdate = true;
}
/**
 * 在地面印一塊柔和的接觸陰影。
 * x, z：世界座標；r：物件底部半徑；k：濃度 0..1；reach：往外散的距離
 */
export function shadeAt(x, z, r = 1, k = 0.5, reach = REACH) {
  each(x, z, r, k, reach, (o, v) => {
    if (v > data[o]) data[o] = v;
  });
}
/** 學校圓盤的接觸陰影：半徑、濃度、往外散多遠 */
export const DISC = [2.15, 0.85, 1.2];

let log = []; // 臨時改過的格子：[位置, 改成多少, 原本多少]
/**
 * 選到學校時的臨時接觸陰影。每次呼叫都先還原上一次，再處理這一次；兩個都給空陣列就是全部還原。
 * guests：迎賓佈置 [{ x, z, r }]，印上影子；bare：被收起來的學校 [{ x, z }]，擦掉它們留在地上的影子
 */
export function shadeScene(guests = [], bare = []) {
  if (!guests.length && !bare.length && !log.length) return;
  for (const [o, now, was] of log.reverse()) if (data[o] === now) data[o] = was; // 倒著還原，重疊的地方才會回到最初的值
  log = [];
  texture.needsUpdate = true;
  const put = (o, v) => {
    log.push([o, v, data[o]]);
    data[o] = v;
  };
  for (const { x, z } of bare) each(x, z, ...DISC, (o, v) => v && data[o] && data[o] <= v && put(o, 0)); // 比它深的是別人的影子，留著
  for (const { x, z, r } of guests) each(x, z, r * 0.8, 0.5, 0.9, (o, v) => v > data[o] && put(o, v));
}
