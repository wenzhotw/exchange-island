// 載入時用程式畫出來的貼圖：不佔下載量。尺寸（桌機／手機）：
//   雜訊 256　草地 1024／512　棉花雲 1024x512／512x256　海岸距離場 每單位 1.8／1.2 格　接觸陰影（shade.js）每單位 3／2 格
import * as THREE from 'three';
import { REGIONS } from '../data/geo.js';
import { C } from './palette.js';
import { CONTINENT } from './theme.js';

export const small = Math.min(innerWidth, innerHeight) < 620; // 手機：貼圖減半、海面少一次取樣
const rand = seed => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};

/** 可無縫拼接的雜訊。r＝大塊雲狀，g＝中等，b＝細，a＝橫向刷痕 */
export function noiseTexture(S = 256) {
  const data = new Uint8Array(S * S * 4),
    r = rand(9);
  [
    [4, 4],
    [8, 8],
    [32, 32],
    [6, 48],
  ].forEach(([fx, fy], ch) => {
    const sum = new Float32Array(S * S);
    let amp = 1,
      total = 0;
    for (let o = 0; o < 3; o++, amp *= 0.5) {
      const w = fx << o,
        h = fy << o,
        g = Float32Array.from({ length: w * h }, r);
      total += amp;
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const u = (x / S) * w,
            v = (y / S) * h,
            i = Math.floor(u),
            j = Math.floor(v);
          let a = u - i,
            b = v - j;
          a = a * a * (3 - 2 * a);
          b = b * b * (3 - 2 * b);
          const i1 = (i + 1) % w,
            j1 = ((j + 1) % h) * w,
            j0 = j * w;
          sum[y * S + x] += amp * ((g[j0 + i] * (1 - a) + g[j0 + i1] * a) * (1 - b) + (g[j1 + i] * (1 - a) + g[j1 + i1] * a) * b);
        }
    }
    for (let i = 0; i < S * S; i++) data[i * 4 + ch] = Math.max(0, Math.min(255, ((sum[i] / total - 0.5) * 1.5 + 0.5) * 255));
  });
  const t = new THREE.DataTexture(data, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** 草地：短筆觸、亮點、散落花瓣。一張貼圖鋪 14 單位見方 */
export function grassTexture() {
  const S = small ? 512 : 1024,
    k = S / 1024,
    c = canvas(S, S),
    x = c.getContext('2d'),
    r = rand(41);
  x.scale(k, k);
  const wrap = (px, py, m, draw) => {
    for (const dx of [0, px < m ? 1024 : px > 1024 - m ? -1024 : null])
      for (const dy of [0, py < m ? 1024 : py > 1024 - m ? -1024 : null])
        if (dx !== null && dy !== null) {
          x.save();
          x.translate(px + dx, py + dy);
          draw();
          x.restore();
        }
  };
  x.fillStyle = C.grass;
  x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 46; i++) {
    const R = 60 + r() * 130,
      col = r() < 0.5 ? C.grassDark : '#78e374';
    wrap(r() * 1024, r() * 1024, R, () => {
      const g = x.createRadialGradient(0, 0, 0, 0, 0, R);
      g.addColorStop(0, rgba(col, 0.34));
      g.addColorStop(1, rgba(col, 0));
      x.fillStyle = g;
      x.fillRect(-R, -R, R * 2, R * 2);
    });
  }
  x.lineCap = 'round';
  for (let i = 0; i < 5200; i++) {
    const l = 6 + r() * 10,
      a = -1.57 + (r() - 0.5) * 1.5,
      q = r(),
      col = q < 0.42 ? C.grassDark : q < 0.8 ? '#80e676' : C.grassLight;
    x.strokeStyle = rgba(col, 0.2 + r() * 0.3);
    x.lineWidth = 2 + r() * 3;
    wrap(r() * 1024, r() * 1024, 24, () => {
      x.beginPath();
      x.moveTo(0, 0);
      x.quadraticCurveTo(Math.cos(a) * l * 0.5 + 2, Math.sin(a) * l * 0.5, Math.cos(a) * l, Math.sin(a) * l);
      x.stroke();
    });
  }
  // 橫向的大筆觸：近看像水彩一筆一筆刷出來的
  for (let i = 0; i < 230; i++) {
    const q = r();
    x.fillStyle = rgba(q < 0.45 ? C.grassDark : q < 0.8 ? '#8eec78' : '#d2f58a', 0.13 + r() * 0.17);
    const w = 14 + r() * 34,
      h = 3.5 + r() * 5,
      tilt = (r() - 0.5) * 0.7;
    wrap(r() * 1024, r() * 1024, 50, () => {
      x.rotate(tilt);
      x.beginPath();
      x.ellipse(0, 0, w, h, 0, 0, 7);
      x.fill();
    });
  }
  for (let i = 0; i < 620; i++) {
    x.fillStyle = rgba(r() < 0.6 ? '#c9f27a' : '#e4f99c', 0.3 + r() * 0.4);
    const q = 1.4 + r() * 2;
    wrap(r() * 1024, r() * 1024, 8, () => {
      x.beginPath();
      x.ellipse(0, 0, q * 1.2, q, 0, 0, 7);
      x.fill();
    });
  }
  // 一叢一叢的萊姆色細點：草是翠綠的，亮斑靠這個
  for (let i = 0; i < 40; i++) {
    const R = 26 + r() * 54,
      many = 18 + r() * 22;
    wrap(r() * 1024, r() * 1024, 96, () => {
      const q = rand(i + 7); // 邊緣要接得起來，同一叢每次都畫一樣
      for (let j = 0; j < many; j++) {
        const a = q() * 6.28,
          far = q() ** 0.7 * R;
        x.fillStyle = rgba(q() < 0.6 ? '#c3f27c' : '#e6f990', 0.35 + q() * 0.45);
        x.beginPath();
        x.ellipse(Math.cos(a) * far, Math.sin(a) * far, 1.8 + q() * 2.6, 1.4 + q() * 1.6, q() * 3, 0, 7);
        x.fill();
      }
    });
  }
  const petal = ['#ffe4ee', '#ffc4d8', '#fff0b8', '#ffcf9a', '#ffffff'];
  for (let i = 0; i < 46; i++) {
    x.fillStyle = rgba(petal[Math.floor(r() * 5)], 0.88);
    const q = 4.5 + r() * 5.5;
    wrap(r() * 1024, r() * 1024, 12, () => {
      x.rotate(r() * 6);
      x.beginPath();
      x.ellipse(0, 0, q * 1.5, q * 0.85, 0, 0, 7);
      x.fill();
    });
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = small ? 2 : 4;
  return t;
}

/**
 * 海岸距離場：每一點離最近的陸地多遠（0–RANGE 單位）。海的深淺、白浪、島影都從這裡算，不必每座島多畫兩層。
 * 貼圖的 r＝距離，g＝島投在水面的影子。
 */
function shoreTexture(keys) {
  const RANGE = 32,
    M = 40,
    box = [1e9, 1e9, -1e9, -1e9];
  for (const { pos, box: b } of REGIONS) {
    box[0] = Math.min(box[0], pos[0] + b[0] - M);
    box[1] = Math.min(box[1], pos[1] + b[1] - M);
    box[2] = Math.max(box[2], pos[0] + b[2] + M);
    box[3] = Math.max(box[3], pos[1] + b[3] + M);
  }
  const k = small ? 1.2 : 1.8,
    W = Math.round((box[2] - box[0]) * k),
    Hh = Math.round((box[3] - box[1]) * k),
    c = canvas(W, Hh),
    x = c.getContext('2d', { willReadFrequently: true });
  REGIONS.forEach((R, id) => {
    if (keys && !keys.includes(R.k)) return;
    x.fillStyle = `rgb(${id * 20 + 10},0,0)`; // 紅色值＝島的編號，隨距離一起往外傳
    for (const l of R.lands)
      for (const s of l.shapes) {
        x.beginPath();
        for (const p of s) {
          for (let i = 0; i < p.length; i += 2) x[i ? 'lineTo' : 'moveTo']((p[i] + R.pos[0] - box[0]) * k, (p[i + 1] + R.pos[1] - box[1]) * k);
          x.closePath();
        }
        x.fill('evenodd');
      }
  });
  const px = x.getImageData(0, 0, W, Hh).data,
    d = new Float32Array(W * Hh),
    who = new Uint8Array(W * Hh); // 最近的是哪座島
  for (let i = 0; i < d.length; i++) {
    d[i] = px[i * 4 + 3] > 127 ? 0 : 1e6;
    who[i] = Math.round((px[i * 4] - 10) / 20);
  }
  // 平方距離變換（Felzenszwalb & Huttenlocher），先直後橫
  const N = Math.max(W, Hh),
    f = new Float32Array(N),
    v = new Int32Array(N),
    z = new Float32Array(N + 1),
    w = new Uint8Array(N);
  const line = (n, o, step) => {
    for (let i = 0; i < n; i++) {
      f[i] = d[o + i * step];
      w[i] = who[o + i * step];
    }
    let q = 0;
    v[0] = 0;
    z[0] = -1e9;
    z[1] = 1e9;
    for (let i = 1; i < n; i++) {
      let s;
      do {
        const p = v[q];
        s = (f[i] + i * i - f[p] - p * p) / (2 * (i - p));
      } while (s <= z[q] && --q >= 0);
      q++;
      v[q] = i;
      z[q] = s;
      z[q + 1] = 1e9;
    }
    q = 0;
    for (let i = 0; i < n; i++) {
      while (z[q + 1] < i) q++;
      d[o + i * step] = (i - v[q]) ** 2 + f[v[q]];
      who[o + i * step] = w[v[q]];
    }
  };
  for (let i = 0; i < W; i++) line(Hh, i, W);
  for (let j = 0; j < Hh; j++) line(W, j * W, 1);
  const out = new Uint8Array(W * Hh * 2),
    sx = Math.round(1.7 * k),
    sz = Math.round(-1.5 * k); // 影子往右上偏多少格（太陽在左下前方）
  for (let j = 0; j < Hh; j++)
    for (let i = 0; i < W; i++) {
      const o = j * W + i,
        from = Math.min(Hh - 1, Math.max(0, j - sz)) * W + Math.min(W - 1, Math.max(0, i - sx)),
        t = Math.max(0, 1 - Math.sqrt(d[from]) / k / 1.5);
      out[o * 2] = Math.min(255, (Math.sqrt(d[o]) / k / RANGE) * 255);
      out[o * 2 + 1] = t * t * (3 - 2 * t) * 255;
    }
  const t = new THREE.DataTexture(out, W, Hh, THREE.RGFormat);
  t.unpackAlignment = 1;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  // 八分之一大小的「這裡歸哪座島」，給 revealShores 用
  const w8 = Math.ceil(W / 8),
    h8 = Math.ceil(Hh / 8),
    cells = Uint8Array.from({ length: w8 * h8 }, (_, i) => who[Math.floor(((Math.floor(i / w8) + 0.5) / h8) * Hh) * W + Math.floor((((i % w8) + 0.5) / w8) * W)]),
    soft = new THREE.DataTexture(new Uint8Array(w8 * h8), w8, h8, THREE.RedFormat);
  soft.unpackAlignment = 1;
  soft.magFilter = soft.minFilter = THREE.LinearFilter;
  soft.needsUpdate = true;
  return { texture: t, soft, cells, rect: new THREE.Vector4(box[0], box[1], 1 / (box[2] - box[0]), 1 / (box[3] - box[1])), range: RANGE };
}
/**
 * 島一座一座蓋好時，淺灘和白浪跟著浮現。lit＝每座島 0 到 1。
 * 旁邊的島還沒蓋好的地方要柔柔地淡掉，不然海上會沿著兩島的中線出現一道硬邊。
 */
export function revealShores({ cells, soft }, lit) {
  const { data, width: w, height: h } = soft.image,
    a = Float32Array.from(cells, i => lit[i]),
    b = new Float32Array(a.length),
    R = 2; // 往四周各模糊幾格，一格約 4.4 單位
  const pass = (from, to, n, m, step, jump) => {
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        let s = 0;
        for (let e = -R; e <= R; e++) s += from[j * jump + Math.max(0, Math.min(n - 1, i + e)) * step];
        to[j * jump + i * step] = s / (2 * R + 1);
      }
  };
  pass(a, b, w, h, 1, w);
  pass(b, a, h, w, w, 1);
  for (let i = 0; i < a.length; i++) data[i] = a[i] * 255;
  soft.needsUpdate = true;
}

const shores = {};
/** 距離場只算一次就留著。cont 省略＝全部的島；'asia' 之類＝只算那一洲，直式畫面用，別洲的島才不會在海上留下界線 */
export const shoreMap = (cont = 'all') => (shores[cont] ||= shoreTexture(CONTINENT[cont]));
/** 世界座標 (x, z) 離最近的岸多遠；圖的範圍外回傳最大值 */
export function shoreAt(x, z) {
  const { texture, rect, range } = shoreMap(),
    { data, width, height } = texture.image,
    i = Math.floor((x - rect.x) * rect.z * width),
    j = Math.floor((z - rect.y) * rect.w * height);
  return i < 0 || j < 0 || i >= width || j >= height ? range : (data[(j * width + i) * 2] / 255) * range;
}

/** 棉花雲：用軟體算圖把一堆球疊成雲，亮面白、背光面薰衣草色，邊緣模糊。一張圖四朵（2×2） */
export function cloudTexture() {
  const S = small ? 512 : 1024,
    W = S / 2,
    Hh = S / 4,
    c = canvas(S, S / 2),
    x = c.getContext('2d'),
    r = rand(23),
    k = W / 512;
  const blur = (a, R) => {
    const b = new Float32Array(a.length),
      n = 2 * R + 1;
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < Hh; j++) {
        let s = 0;
        for (let i = -R; i < W + R; i++) {
          s += i + R < W && i + R >= 0 ? a[j * W + i + R] : 0;
          if (i >= 0 && i < W) b[j * W + i] = s / n;
          s -= i - R >= 0 && i - R < W ? a[j * W + i - R] : 0;
        }
      }
      for (let i = 0; i < W; i++) {
        let s = 0;
        for (let j = -R; j < Hh + R; j++) {
          s += j + R < Hh && j + R >= 0 ? b[(j + R) * W + i] : 0;
          if (j >= 0 && j < Hh) a[j * W + i] = s / n;
          s -= j - R >= 0 && j - R < Hh ? b[(j - R) * W + i] : 0;
        }
      }
    }
    return a;
  };
  const shade = [207, 211, 246],
    light = [255, 255, 255];
  for (let n = 0; n < 4; n++) {
    const z = new Float32Array(W * Hh).fill(-1e3),
      lit = new Float32Array(W * Hh),
      al = new Float32Array(W * Hh);
    const ball = (cx, cy, cz, R) => {
      cx *= k;
      cy *= k;
      cz *= k;
      R *= k;
      for (let j = Math.max(0, (cy - R) | 0); j < Math.min(Hh, cy + R + 1); j++)
        for (let i = Math.max(0, (cx - R) | 0); i < Math.min(W, cx + R + 1); i++) {
          const dx = (i - cx) / R,
            dy = (j - cy) / R,
            q = 1 - dx * dx - dy * dy;
          if (q <= 0) continue;
          const nz = Math.sqrt(q),
            h = cz + nz * R,
            o = j * W + i;
          al[o] = 1;
          if (h > z[o]) {
            z[o] = h;
            lit[o] = 0.5 - dy * 0.62 - dx * 0.3 + nz * 0.28 - (j / Hh - 0.5) * 0.7;
          }
        }
    };
    const big = [];
    const N = 7 + n;
    for (let i = 0; i < N; i++) {
      const t = (i / (N - 1)) * 2 - 1,
        up = Math.cos(t * 1.45),
        R = 24 + up * 30 + r() * 10;
      big.push([256 + t * 178, 168 - R * 0.62 - up * r() * 34, up * 20, R]);
    }
    big.forEach(b => ball(...b));
    for (let i = 0; i < 44; i++) {
      const [bx, by, bz, R] = big[Math.floor(r() * N)],
        a = r() * 6.283,
        e = r(),
        q = Math.sqrt(1 - e * e),
        s = 13 + r() * 15;
      const py = by - Math.sin(a) * q * R;
      if (py < 180) ball(bx + Math.cos(a) * q * R, py, bz + e * R, s);
    }
    // 顏色先往外擴散再模糊，邊緣才不會吃到黑
    const cov = blur(Float32Array.from(al), Math.max(1, Math.round(4 * k))),
      col = blur(
        lit.map((v, i) => v * al[i]),
        Math.max(1, Math.round(4 * k)),
      ),
      w = blur(Float32Array.from(al), Math.max(1, Math.round(4 * k)));
    const im = x.createImageData(W, Hh);
    for (let i = 0; i < W * Hh; i++) {
      const v = w[i] > 0.002 ? col[i] / w[i] : 0.5,
        t = Math.max(0, Math.min(1, v * 1.25)),
        e = t * t * (3 - 2 * t),
        a = Math.max(0, Math.min(1, (cov[i] - 0.12) * 1.25));
      for (let q = 0; q < 3; q++) im.data[i * 4 + q] = shade[q] + (light[q] - shade[q]) * e;
      im.data[i * 4 + 3] = a * 255;
    }
    x.putImageData(im, (n % 2) * W, (n >> 1) * Hh);
  }
  const t = new THREE.CanvasTexture(c);
  t.premultiplyAlpha = true;
  return t;
}
