// 植物：同一種樹只有一份幾何，用 InstancedMesh 種在島上。近景版每棵約 250 到 520 個三角形，
// 島群組的 userData.lod＝[近, 遠]：兩組 InstancedMesh 一一對應，遠的約 30 面，由 app/lod.js 依畫面大小切換。
// 種在哪裡由 tools/build_data.py 決定（樹成叢、花成簇、建築正前方只留矮花），這裡只管長相。
import * as THREE from 'three';
import { C } from '../world/palette.js';
import { toy, leaf } from '../world/materials.js';
import { Kit, Mesher, lite, rng, rgb, mix, TAU } from './kit.js';
import { levelY } from '../world/island.js';
import { shadeAt } from '../world/shade.js';
import { PROPS, NOTHING, furnish } from './props.js';

/**
 * 扇貝形樹冠：下緣一片片圓弧往下垂，底部往內收，往上收成圓頂。
 * y 底部高度、r 半徑、h 高、n 裂片數、cs＝[底, 中, 頂] 三個顏色
 * prof＝側面輪廓 [[半徑, 高], …]，畫的時候會補成平滑曲線；per 每片裂片幾個點；rings 上下幾圈；x、z 位置
 */
const EGG = [[0.6, 0.1], [0.95, 0], [1.05, 0.2], [0.98, 0.45], [0.7, 0.78], [0.36, 0.95]];
const DETAIL = { per: 6, rings: 9 }; // 近景版；中景版由 middle() 暫時調低
/** 沿著折線補成平滑曲線（Catmull-Rom），取 n 個點 */
const curve = (p, n) =>
  Array.from({ length: n }, (_, k) => {
    const t = (k / (n - 1)) * (p.length - 1), i = Math.min(p.length - 2, Math.floor(t)), u = t - i, q = j => p[Math.max(0, Math.min(p.length - 1, j))];
    return [0, 1].map(d => {
      const [a, b, c, e] = [q(i - 1)[d], q(i)[d], q(i + 1)[d], q(i + 2)[d]];
      return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - e) * u * u + (3 * b - a - 3 * c + e) * u ** 3);
    });
  });
export function canopy(k, y, r, h, n, cs, { prof = EGG, drop = 0.13, puff = 0.05, per = DETAIL.per, x = 0, z = 0 } = {}) {
  const seg = n * per, [a, b, c] = cs.map(rgb), line = curve(prof, Math.max(prof.length, DETAIL.rings)), m = line.length, pos = [], idx = [], color = [];
  line.forEach(([q, t], j) => {
    const w = Math.max(0, 1 - Math.max(0, t) * 1.25) * (j ? 1 : 0.6); // 扇貝的起伏往上遞減
    for (let i = 0; i < seg; i++) {
      const an = (i / seg) * TAU, lobe = Math.abs(Math.cos((an * n) / 2)) ** 0.8, rr = r * q * (1 + (lobe - 0.6) * puff * 2 * w);
      pos.push(Math.cos(an) * rr, y + h * t - (lobe - 0.5) * drop * h * w, Math.sin(an) * rr);
      const base = t < 0.35 ? mix(a, b, Math.min(1, 0.15 + Math.max(0, t) * 2.4)) : mix(b, c, Math.min(1, (t - 0.35) / 0.6));
      color.push(...mix(base, a, (1 - lobe) * w * 0.35 + (j ? 0 : 0.35)));
    }
  });
  pos.push(0, y + h, 0);
  color.push(...c);
  const top = m * seg;
  for (let j = 0; j < m; j++)
    for (let i = 0; i < seg; i++) {
      const A = j * seg + i, B = j * seg + ((i + 1) % seg);
      if (j < m - 1) idx.push(A, A + seg, B, B, A + seg, B + seg);
      else idx.push(A, top, B);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.attributes.normal, v = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < N.count; i++) {
    // 法線往「圓球」靠，光影才會軟、看不出折面
    s.set(pos[i * 3] / r, ((pos[i * 3 + 1] - y - h * 0.35) / h) * 1.3, pos[i * 3 + 2] / r).normalize();
    v.fromBufferAttribute(N, i).lerp(s, 0.7);
    v.y += 0.16;
    v.normalize();
    N.setXYZ(i, v.x, v.y, v.z);
  }
  return k.add(g, null, x, 0, z);
}
/** 暫時把樹冠的點數和圈數調低再執行 build；已經更低時維持原樣 */
function coarse(build, per, rings) {
  const keep = { ...DETAIL };
  Object.assign(DETAIL, { per: Math.min(per, keep.per), rings: Math.min(rings, keep.rings) });
  try {
    return build();
  } finally {
    Object.assign(DETAIL, keep);
  }
}
/** 中景版：同一個造型，樹冠減半，其餘零件用省面畫法 */
export const middle = build => lite(() => coarse(build, 2, 5));
/** 樹幹：根部外張 */
const trunk = (k, h, r = 0.15, c = '#c07a4a', c2 = '#9a5a3c') =>
  k.lathe(c, 0, 0, 0, [[r * 2.1, 0], [r * 1.35, 0.14], [r, 0.4], [r * 0.95, h]], 8, { c2 });

/** 胖花：整朵是一片鼓起的五瓣形，朝 +z；中間一顆花心 */
const petalShape = (seg, rings) => {
  const pos = [0, 0, 0.2], nor = [0, 0, 1], idx = [], tone = [1];
  for (const [q, z, t] of rings)
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * TAU + Math.PI / 2, r = (0.6 + 0.4 * Math.abs(Math.cos(a * 2.5 - Math.PI * 1.25)) ** 0.6) * q;
      pos.push(Math.cos(a) * r, Math.sin(a) * r, z);
      const nz = q < 0.6 ? 1 : z > 0 ? 0.55 : -0.2, l = Math.hypot(1, nz), side = q < 0.6 ? 0.25 : 1 / l;
      nor.push(Math.cos(a) * side, Math.sin(a) * side, nz / l);
      tone.push(t);
    }
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    idx.push(0, 1 + i, 1 + j);
    for (let q = 1; q < rings.length; q++) {
      const s = 1 + (q - 1) * seg;
      idx.push(s + i, s + i + seg, s + j, s + j, s + i + seg, s + j + seg);
    }
  }
  return { pos, nor, idx, tone };
};
const BIG = petalShape(20, [[0.55, 0.3, 0.55], [1, 0.04, 0], [0.94, -0.12, -0.2], [0.3, -0.24, -0.38]]), SMALL = petalShape(20, [[1, 0.04, 0.1]]);
/** r 大小、c 花色、ctr 花心色；a＝往上仰的角度（0 朝鏡頭、1.57 朝天）、b＝方位角。小於 .24 的花用簡單版 */
export function bloom(k, x, y, z, r, c, ctr = '#ffd257', a = 0.7, b = 0) {
  const S = r < 0.24 || k.lite ? SMALL : BIG, lo = rgb(c), hi = mix(lo, [1, 1, 1], 0.55), g = new THREE.BufferGeometry(), col = [];
  S.tone.forEach(t => col.push(...(t < 0 ? lo.map(v => v * (1 + t)) : mix(lo, hi, t)))); // 負值＝比原色深
  g.setAttribute('position', new THREE.Float32BufferAttribute(S.pos.map(v => v * r), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(S.nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(S.idx);
  return k.at(x, y, z, q => {
    q.add(g, null);
    q.bud(ctr, 0, 0, r * 0.2, r * 0.3, { sz: 0.6 });
    if (S === BIG) q.cone('#56bd60', 0, -r * 0.2, -r * 0.24, r * 0.36, r * 0.4, 6, { rx: Math.PI / 2 }); // 花萼
  }, b, 1, -a);
}
/** 根部的胖葉子：尖端往外翻 */
function leaves(k, n, s, c = '#4cbf5c', a0 = 0.4) {
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU;
    k.at(
      Math.sin(a) * s * 0.34, s * 0.22, Math.cos(a) * s * 0.34, q => q.ball(c, 0, 0, 0, s * 0.5, { sx: 0.42, sy: 0.22, sz: 1, q: 6, c2: '#93e07a' }), a, 1,
      -0.55,
    );
  }
}
/** 花叢：3 到 4 朵朝鏡頭的大花，短粗的莖，底下胖葉 */
const clump = cs => () => {
  const k = new Kit();
  [[0, 0.74, -0.08, 0.36], [0.42, 0.5, 0.16, 0.31], [-0.42, 0.54, 0.14, 0.32], [0.06, 0.3, 0.4, 0.26]].forEach(([x, y, z, r], i) => {
    k.rod('#56bd60', [x * 0.35, 0, z * 0.3 - 0.06], [x, y, z - 0.08], 0.05, 5);
    bloom(k, x, y, z, r, cs[i % cs.length], cs[i % cs.length] === C.yellow ? '#ff9d4d' : C.yellow, 0.78, x * 0.5);
  });
  leaves(k, 4, 0.52);
  return k;
};
/** 花台球：籐籃裡一大球葉子，表面開小花 */
function basket(cs) {
  const k = new Kit(), R = 0.66, cy = 0.62;
  k.lathe('#eda65c', 0, 0, 0, [[0.42, 0], [0.56, 0.28], [0.6, 0.34], [0.5, 0.36]], 10, { c2: '#ffdc93' });
  canopy(k, 0.2, 0.7, 0.92, 6, ['#2f9d57', '#4dbd58', '#93df66'], {
    drop: 0.1,
    per: 4,
    prof: [[0.8, 0.1], [1.02, 0.06], [1, 0.4], [0.72, 0.78], [0.36, 0.95]],
  });
  [[0, 0.95], [0.75, 0.5], [-0.75, 0.5], [0.35, 0.05], [-0.42, 0.1], [2.2, 0.7], [-2.2, 0.7]].forEach(([a, e], i) => {
    const n = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
    bloom(k, n[0] * R * 1.04, cy + n[1] * R * 0.72, n[2] * R * 1.04, 0.17, cs[i % cs.length], C.yellow, e, a);
  });
  return k;
}

const G = ['#2f9d63', '#48bb5e', '#8fe277'], G2 = ['#38ab5e', '#5cc866', '#a8ee80'], G3 = ['#2d9966', '#42b86a', '#86dd80'];
const PK = ['#f58ab6', '#ffa9ca', '#ffe0ec'], PK2 = ['#fb9cc1', '#ffb9d4', '#fff0f6'], MP = ['#ea6a35', '#fb8f48', '#ffcf66'],
  PN = ['#1f8560', '#34a872', '#82d898'];
const CONE = [[0.62, 0.08], [1, 0], [1, 0.16], [0.72, 0.45], [0.38, 0.8]], DOME = [[0.7, 0.08], [1, 0], [1.03, 0.25], [0.86, 0.6], [0.5, 0.9]];
/** 棕櫚的中景葉子：七片下垂的長葉，每片中間一條稜，正反面都有 */
function frond(k, c0, c1) {
  const m = new Mesher(), lo = rgb(c0), hi = rgb(c1), up = [0, 1, 0], side = s => [s * 0.6, 0.8, 0], down = [0, -1, 0];
  const line = [[0.12, 0, 0.1], [0.16, 0.5, 0.24], [0.02, 0.98, 0.21], [-0.42, 1.36, 0.03]]; // [高, 往外, 半寬]
  for (let i = 0; i < 3; i++) {
    const [[y0, z0, w0], [y1, z1, w1]] = [line[i], line[i + 1]];
    for (const s of [-1, 1]) m.quad([0, y0, z0], [0, y1, z1], [s * w1, y1 - 0.07, z1], [s * w0, y0 - 0.07, z0], up, up, side(s), side(s), hi, hi, lo, lo);
    m.quad([-w0, y0 - 0.07, z0], [w0, y0 - 0.07, z0], [w1, y1 - 0.07, z1], [-w1, y1 - 0.07, z1], down, down, down, down, lo, lo, lo, lo);
  }
  const g = m.geometry();
  for (let i = 0; i < 7; i++) k.at(0.02, 2, 0, q => q.add(g, null), (i / 7) * TAU);
}
export const SPECIES = {
  // 圓樹：上下兩層蘑菇形
  round: () => {
    const k = new Kit();
    trunk(k, 1);
    canopy(k, 0.74, 1.1, 1.1, 6, G);
    canopy(k, 1.42, 0.84, 1.02, 6, G2, { prof: DOME });
    return k;
  },
  // 橡實形：高一點的蛋形
  acorn: () => {
    const k = new Kit();
    trunk(k, 1, 0.17);
    canopy(k, 0.72, 1.04, 1.2, 7, G3);
    canopy(k, 1.36, 0.96, 1.25, 7, G, { prof: DOME });
    return k;
  },
  pine: () => {
    const k = new Kit();
    trunk(k, 0.5, 0.14);
    canopy(k, 0.4, 0.92, 1.0, 5, PN, { prof: CONE });
    canopy(k, 0.98, 0.7, 0.95, 5, PN, { prof: CONE });
    canopy(k, 1.52, 0.5, 1.0, 5, ['#2a9566', '#4aba7e', '#a9eab2'], { prof: CONE });
    return k;
  },
  // 櫻花：樹幹露出來，樹冠是幾團蓬鬆的花球，底色只比頂色深一點
  sakura: () => {
    const k = new Kit(), t = '#b06f4e';
    trunk(k, 1.05, 0.14, t, '#8f5540');
    k.rod('#8f5540', [0, 0.8, 0], [0.42, 1.3, 0.1], 0.08, 5);
    k.rod('#8f5540', [0, 0.8, 0], [-0.42, 1.28, 0.05], 0.08, 5);
    canopy(k, 1.06, 1.12, 0.95, 7, PK, { drop: 0.08 });
    canopy(k, 1.56, 0.82, 0.86, 6, PK2, { prof: DOME, drop: 0.08 });
    return k;
  },
  maple: () => {
    const k = new Kit();
    trunk(k, 1.05);
    canopy(k, 0.76, 1.05, 1.08, 6, MP);
    canopy(k, 1.42, 0.8, 1.05, 6, ['#f2773c', '#ffa353', '#ffe07c'], { prof: DOME });
    return k;
  },
  cypress: () => {
    const k = new Kit();
    trunk(k, 0.35, 0.11);
    canopy(k, 0.24, 0.52, 2.75, 5, ['#23895f', '#3dac6b', '#94e09a'], {
      drop: 0.03,
      prof: [[0.7, 0.03], [0.96, 0], [1.05, 0.22], [0.86, 0.55], [0.5, 0.82], [0.22, 0.95]],
    });
    return k;
  },
  palm: () => {
    const k = new Kit(), c0 = '#38a860', c1 = '#93e470';
    k.rod('#d39a62', [0, 0, 0], [0.1, 1, 0], 0.16, 7, 0.12);
    k.rod('#dcaa74', [0.1, 1, 0], [0.02, 2, 0], 0.12, 7, 0.1);
    if (k.lite) {
      frond(k, c0, c1);
      return k;
    }
    for (let i = 0; i < 7; i++) {
      // 葉子＝壓扁的弧形，兩段
      const a = (i / 7) * TAU;
      k.at(0.02, 2, 0, q => {
        q.ball(c0, 0, 0.06, 0.5, 0.46, { sx: 0.5, sy: 0.2, sz: 1.15, q: 7, c2: c1, rx: 0.12 });
        q.ball(c0, 0, -0.16, 1.02, 0.36, { sx: 0.46, sy: 0.2, sz: 1.1, q: 6, c2: c1, rx: 0.85 });
      }, a);
    }
    for (const [x, z] of [[0.14, 0.12], [-0.12, 0.1], [0, -0.14]])
      k.ball('#e08a4a', x, 1.9, z, 0.12, { q: 6 });
    return k;
  },
  bush: () => basket(['#ff9cc4', '#ffffff', C.pink]),
  bushB: () => basket(['#a9c8ff', '#ffffff', '#9fc0ff']),
  flower: clump([C.pink, '#ffffff', '#ffa9cb']),
  flowerB: clump(['#9fc0ff', '#ffffff', '#c9b2ff']),
  flowerY: clump([C.yellow, '#ffb08a', '#fff0b0']),
  tulip: () => {
    const k = new Kit();
    [[0, -0.06, 0.62, '#ff5f72'], [0.32, 0.1, 0.5, '#ffc93d'], [-0.32, 0.1, 0.54, '#ff86b8'], [0.1, 0.34, 0.4, '#ff7a3a']].forEach(([x, z, h, c]) => {
      k.rod('#56bd60', [x * 0.5, 0, z * 0.5], [x, h, z], 0.045, 5);
      k.lathe(c, x, h - 0.05, z, [[0.04, 0], [0.17, 0.1], [0.16, 0.22], [0.1, 0.32]], 7, { c2: '#ffc9d6' });
    });
    leaves(k, 4, 0.56);
    return k;
  },
  cactus: () => {
    const k = new Kit(),
      c = '#4cc07a',
      c2 = '#9be79a',
      arm = (s, y) => {
        k.rod(c, [s * 0.15, y, 0], [s * 0.42, y + 0.06, 0], 0.1, 7);
        k.lathe(c, s * 0.42, y - 0.04, 0, [[0.06, 0], [0.12, 0.06], [0.12, 0.36], [0.07, 0.47], [0, 0.5]], 8, { c2 });
      };
    k.lathe(c, 0, 0, 0, [[0.2, 0], [0.25, 0.5], [0.23, 1.05], [0.14, 1.24], [0, 1.3]], 10, { c2 });
    arm(1, 0.5);
    arm(-1, 0.36);
    bloom(k, 0, 1.3, 0.03, 0.2, C.pink, C.yellow, 1.1);
    return k;
  },
};
/** 嵌在地標裡的植物：比路邊的樹省一半面數 */
export const sprig = name => coarse(SPECIES[name], 4, 6).geometry();
// 遠景用：一小坨帶漸層的錐體；花是兩三個色點
const lump = (y0, y1, r, a, b, tk = '#b06f4e') => {
  const k = new Kit();
  if (y0 > 0.3) k.cyl(tk, 0, 0, 0, 0.16, 0.13, y0 + 0.1, 4);
  k.lathe(a, 0, y0, 0, [[r, 0], [r * 0.84, (y1 - y0) * 0.55], [0, y1 - y0]], 7, { c2: b });
  return k;
};
const dots = (a, b) => {
  const k = new Kit();
  [[0, -0.05, 0.55, 0.3, a], [0.38, 0.2, 0.36, 0.25, b], [-0.38, 0.18, 0.4, 0.26, a]].forEach(([x, z, y, r, c]) => k.bud(c, x, y, z, r, { sy: 0.6 }));
  return k;
};
const FAR = {
  round: () => lump(0.74, 2.4, 1.08, G[1], G[2]),
  acorn: () => lump(0.72, 2.6, 1.02, G3[1], G[2]),
  pine: () => lump(0.4, 2.45, 0.84, PN[1], PN[2]),
  sakura: () => lump(1.02, 2.4, 1.1, PK[1], PK[2]),
  maple: () => lump(0.76, 2.45, 1.02, MP[1], MP[2]),
  cypress: () => lump(0.25, 2.95, 0.5, PN[1], PN[2]),
  palm: () => lump(1.6, 2.3, 1.3, '#45b85c', '#8fe26c', '#d39a62'),
  bush: () => lump(0.05, 1.1, 0.68, '#45b657', '#a8e87c'),
  bushB: () => lump(0.05, 1.1, 0.68, '#45b657', '#a8e87c'),
  cactus: () => lump(0.05, 1.3, 0.3, '#4cc07a', '#9be79a'),
  flower: () => dots('#ff8fbb', '#ffffff'),
  flowerB: () => dots('#9fc0ff', '#d3bcff'),
  flowerY: () => dots('#ffd257', '#ffb08a'),
  tulip: () => dots('#ff6f7d', '#ffc93d'),
};
// 各地區的植物比例：[樹, 花草]
const MIX = {
  home: ['round,acorn,palm,round', 'flower,bush,flowerY'],
  japan: ['sakura,sakura,pine,round', 'flower,bush,flowerB'],
  korea: ['pine,round,sakura,maple', 'flower,bush,flowerB'],
  seasia: ['palm,palm,round', 'flowerY,bush,flower'],
  namerica: ['maple,pine,round,pine', 'flowerY,bushB,flowerB'],
  latam: ['palm,cactus,round', 'flowerY,flower,bush'],
  weurope: ['round,acorn,round', 'tulip,flower,bush,flowerB'],
  german: ['pine,round,acorn', 'bush,flowerB,flower'],
  nordic: ['pine,pine,acorn', 'flowerB,bushB'],
  ceurope: ['round,maple,acorn,pine', 'tulip,bush,flower'],
  med: ['cypress,round,cypress,palm', 'flower,bush,flowerY'],
};
for (const k in MIX) MIX[k] = MIX[k].map(s => s.split(','));
const geo = {},
  far = {},
  PLAIN = new Set(['bush', 'bushB']),
  LEAFY = new Set(['round', 'acorn', 'pine', 'sakura', 'maple', 'cypress', 'palm', 'bush', 'bushB']); // 有手繪葉片筆觸的材質
const prop = s => {
  const k = new Kit();
  PROPS[s](k);
  return k;
};

/** 照 geo.js 的 deco 種植物。樹可以任意轉，花一律朝南（鏡頭那邊） */
export function plant(R, group, density = 1) {
  const r = rng(R.k.length * 977 + 13), [T, F] = MIX[R.k], bag = {};
  for (let i = 0; i < R.deco.length; i += 3) {
    const [x, z, kind] = [R.deco[i], R.deco[i + 1], R.deco[i + 2]], l = kind % 10, tree = kind < 10, a = r(), b = r(), c = r();
    if (a > density) continue;
    let s = tree ? T[Math.floor(c * T.length)] : F[Math.floor(c * F.length)];
    if (l === 2 && s === 'palm') s = 'round';
    const size = tree ? 1.12 + b * 0.5 + l * 0.08 : PLAIN.has(s) ? 0.95 + b * 0.3 : 0.9 + b * 0.35, turn = tree ? (c * 97) % TAU : (b - 0.5) * 0.9;
    (bag[s] ||= []).push([x, levelY(l), z, size, turn]);
    if (tree || PLAIN.has(s)) shadeAt(R.pos[0] + x, R.pos[1] + z, size * (tree ? 0.42 : 0.55), tree ? 0.5 : 0.35, tree ? 1.3 : 0.8); // 接觸陰影
  }
  for (const [name, x, z, a, l] of furnish(R)) {
    (bag[name] ||= []).push([x, levelY(l), z, 1, a]);
    shadeAt(R.pos[0] + x, R.pos[1] + z, 0.45, 0.4, 0.8);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), near = new THREE.Group(), away = new THREE.Group();
  for (const s in bag) {
    if (!geo[s]) {
      const make = SPECIES[s] || (() => prop(s));
      geo[s] = make().geometry();
      far[s] = FAR[s] ? FAR[s]().geometry() : NOTHING;
      geo[s].userData.mid = PROPS[s] ? geo[s] : middle(make).geometry(); // 小物本來就省面，中景照用同一份
    }
    const mat = LEAFY.has(s) ? leaf : toy, im = new THREE.InstancedMesh(geo[s], mat, bag[s].length), fr = new THREE.InstancedMesh(far[s], mat, bag[s].length);
    im.castShadow = im.receiveShadow = fr.castShadow = true;
    im.name = fr.name = s;
    bag[s].forEach(([x, y, z, k, a], i) => {
      im.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, a), new THREE.Vector3(k, k, k)));
      fr.setMatrixAt(i, m);
    });
    im.computeBoundingSphere();
    fr.computeBoundingSphere();
    near.add(im);
    away.add(fr);
  }
  away.visible = false;
  group.add(near, away);
  group.userData.lod = [near, away];
}
