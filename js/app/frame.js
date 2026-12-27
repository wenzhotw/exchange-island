// 取景的算式：要把哪些點放進畫面、鏡頭該在哪裡。不依賴 three，載入中的輪廓圖和 3D 舞台共用，換手時才不會跳動。
import { H } from '../world/level.js';
import { CONTINENT } from '../world/theme.js';

/** 垂直視角（度） */
export const FOV = { wide: 30, tall: 38 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** 越近越平視，越遠越俯瞰 */
export function tilt(d) {
  const t = clamp((Math.log(d) - Math.log(18)) / (Math.log(420) - Math.log(18)), 0, 1);
  return 0.5 + t * 0.5;
}
/** 點相對於鏡頭目標的位置 → [畫面右, 畫面上, 深度]（還沒除以深度） */
function relative({ x, y, z, d, yaw, p }, [ax, ay, az]) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(p), sp = Math.sin(p);
  const dx = ax - x, dz = az - z, f = dx * sy + dz * cy, h = ay - y;
  return [dx * cy - dz * sy, h * cp - f * sp, Math.max(1, d - f * cp - h * sp)];
}

/**
 * 找出能把所有點（[x,y,z]）放進可視區的鏡頭位置。
 * box＝[畫面寬, 畫面高]；pad＝介面蓋住的範圍；fill＝佔可視區的比例，超過 1 會裁到邊緣（tallFill 只管上下）；pitch 省略時依距離決定。
 * lift＝上下置中時移動高度而不是前後，低角度才算得準。
 */
export function fit(pts, { box: [W, Hh], pad, fov, yaw = 0, pitch = null, fill = 1, tallFill = fill, min = 13, max = 1200, lift = false }) {
  const k = Math.tan((fov * Math.PI) / 360), cy = Math.cos(yaw), sy = Math.sin(yaw);
  const hx = (Math.max(70, W - pad.l - pad.r) / Hh) * k * fill, hy = (Math.max(70, Hh - pad.t - pad.b) / Hh) * k * tallFill;
  const g = { x: 0, y: 0, z: 0, d: 160, yaw, p: 1, fov, pad };
  for (const a of pts) {
    g.x += a[0] / pts.length;
    g.z += a[2] / pts.length;
  }
  for (let i = 0; i < 24; i++) {
    g.p = pitch ?? tilt(g.d);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const a of pts) {
      const [u, v, w] = relative(g, a);
      x0 = Math.min(x0, u / w);
      x1 = Math.max(x1, u / w);
      y0 = Math.min(y0, v / w);
      y1 = Math.max(y1, v / w);
    }
    const mx = ((x0 + x1) / 2) * g.d, my = ((y0 + y1) / 2) * g.d, mz = lift ? 0 : -my / Math.sin(g.p);
    g.x += mx * cy + mz * sy;
    g.z += -mx * sy + mz * cy;
    if (lift) g.y += my / Math.cos(g.p);
    g.d = clamp(g.d * clamp(Math.max((x1 - x0) / 2 / hx, (y1 - y0) / 2 / hy), 0.5, 2), min, max);
  }
  return g;
}
/** 世界座標 → 螢幕座標。和 view.js 的 place() 一致 */
export function project(g, a, [W, Hh]) {
  const [u, v, w] = relative(g, a), s = Hh / (2 * Math.tan((g.fov * Math.PI) / 360) * w);
  return [W / 2 + (g.pad.l - g.pad.r) / 2 + u * s, Hh / 2 + (g.pad.t - g.pad.b) / 2 - v * s];
}

// ───────── 各種畫面要框住哪些點
/** 一座島海岸線上的點 */
export function shore(R, y = 0) {
  const out = [];
  for (const land of R.lands)
    for (const [ring] of land.shapes) if (ring.length > 40) for (let i = 0; i < ring.length; i += 8) out.push([R.pos[0] + ring[i], y, R.pos[1] + ring[i + 1]]);
  return out;
}
/** 島名牌子掛在哪裡：島中央正下方的海岸邊。整座島斜著長（日本）也不會離太遠 */
export function sign(R) {
  const x = R.pos[0] + (R.box[0] + R.box[2]) / 2, near = shore(R).filter(p => Math.abs(p[0] - x) < 15);
  return [x, 0, Math.max(...near.map(p => p[2]), R.pos[1])];
}
/** 全景。直式只看一洲：島放大到左右略出界，鏡頭更俯視，海才不會佔掉大半 */
export function world(regions, cont, tall, o) {
  const keys = tall ? CONTINENT[cont] : Object.keys(regions), room = tall ? 4 : 9;
  const pts = keys.flatMap(k => [...shore(regions[k]), sign(regions[k]).map((v, i) => (i === 2 ? v + room : v))]);
  return fit(pts, tall ? { ...o, fill: 1.06, tallFill: 0.99, pitch: 1.22 } : { ...o, fill: 0.97 });
}
export const isle = (R, tall, o) => fit(shore(R, H + 2), { ...o, fill: tall ? 0.95 : 0.9 });
/** 第一次進站的起點：貼近母島 */
export const near = (R, o) => fit(shore(R, H), { ...o, fill: 0.8, pitch: 0.62 });
