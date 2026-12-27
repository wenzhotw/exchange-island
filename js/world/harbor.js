// 海邊的小碼頭：靠牆的木板平台、爬上岸的梯子、停在旁邊的小船。全部併進島的小物網格，不多花繪製次數。
import * as THREE from 'three';

const PLANK = ['#ffc684', '#f7b56d', '#ffd19a'],
  PIPE = '#b5dcf7',
  PIPE2 = '#e2f3ff';
const HULL = new THREE.SphereGeometry(1, 14, 5, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.42),
  RIM = new THREE.TorusGeometry(1, 0.1, 5, 18).rotateX(Math.PI / 2),
  DECK = new THREE.CircleGeometry(0.97, 14).rotateX(-Math.PI / 2);

function boat(k, x, z, ry, [deep, light]) {
  k.at(
    x,
    0.34,
    z,
    b => {
      b.add(HULL, light, 0, 0, 0, { sx: 1.35, sy: 0.55, sz: 0.62, c2: '#fffaf0' });
      b.add(RIM, deep, 0, 0.02, 0, { sx: 1.36, sy: 0.8, sz: 0.63 });
      b.add(DECK, '#e8a869', 0, -0.13, 0, { sx: 1.22, sz: 0.53 });
      for (const s of [-0.55, 0.45]) b.brick('#ffd9a3', s, -0.06, 0, 0.26, 0.07, 1.02);
      b.rod('#ffe3b5', [-0.2, 0.06, -0.95], [0.25, 0.12, 0.95], 0.035, 5);
      b.ball(deep, 1.36, 0.1, 0, 0.13, { q: 7 });
    },
    ry,
  );
}
function dock(k, W, H, rim, flip) {
  const top = 0.92,
    N = 6;
  for (let i = 0; i < N; i++) k.box(PLANK[i % 3], ((i + 0.5) / N - 0.5) * W, top - 0.14, 1.15, (W / N) * 0.93, 0.14, 1.9 + ((i * 7) % 3) * 0.07, 0.05);
  k.brick('#dd9a58', 0, top - 0.3, 1.85, W * 0.96, 0.16, 0.14);
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.2);
    k.cyl(PIPE, x, -0.6, 1.95, 0.11, 0.1, 1.95, 7);
    k.ball(rim[0], x, 1.4, 1.95, 0.17, { q: 8, c2: rim[1] });
  }
  // 梯子：兩根扶手在頂端彎進草地
  const lx = flip * (W / 2 - 0.85),
    z = 0.42;
  for (const s of [-0.34, 0.34]) {
    k.rod(PIPE, [lx + s, top, z + 0.08], [lx + s, H + 0.42, z], 0.06, 6);
    k.rod(PIPE2, [lx + s, H + 0.4, z], [lx + s, H + 0.62, z - 0.24], 0.06, 6);
    k.rod(PIPE2, [lx + s, H + 0.62, z - 0.24], [lx + s, H + 0.52, z - 0.62], 0.06, 6);
    k.rod(PIPE, [lx + s, H + 0.52, z - 0.62], [lx + s, H, z - 0.7], 0.06, 6);
  }
  for (let y = top + 0.4; y < H + 0.3; y += 0.46) k.rod(PIPE2, [lx - 0.34, y, z + 0.04], [lx + 0.34, y, z + 0.04], 0.05, 5);
}

/**
 * 在朝南、夠直、前面是開闊海面的岸邊蓋碼頭，每座島最多 max 處。
 * lines＝海岸輪廓線，gap(x, z)＝離岸多遠（0＝在陸地上），avoid(x, z) 為真＝太靠近樓梯或橋
 */
export function harbors(kit, lines, gap, theme, H, max, avoid) {
  const spots = [];
  for (const { p } of lines) {
    const n = p.length;
    p.forEach((q, i) => {
      if (q.off || q.nz < 0.72) return;
      let bend = 0;
      for (let d = -6; d <= 6 && bend < 0.5; d++) {
        const o = p[(i + d + n) % n],
          along = Math.abs((o.x - q.x) * q.nz - (o.z - q.z) * q.nx);
        if (along < 2.3) bend = Math.max(bend, o.off ? 9 : Math.abs((o.x - q.x) * q.nx + (o.z - q.z) * q.nz));
      }
      if (bend < 0.5) spots.push({ q, cost: bend - q.nz * 0.3 });
    });
  }
  spots.sort((a, b) => a.cost - b.cost);
  const open = q => [3, 5, 8].every(d => [-2.5, 0, 2.5].every(s => gap(q.x + q.nx * d + q.nz * s, q.z + q.nz * d - q.nx * s) > 0.5));
  const used = [];
  for (const { q } of spots) {
    if (used.length >= max) break;
    if (used.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 26) || avoid(q.x, q.z) || !open(q)) continue;
    used.push(q);
    const flip = used.length % 2 ? 1 : -1;
    kit.at(q.x, 0, q.z, k => (dock(k, 3, H, theme.rim, flip), boat(k, -flip * 0.7, 3.15, flip * 0.12, theme.rim)), Math.atan2(q.nx, q.nz));
  }
  return used;
}
