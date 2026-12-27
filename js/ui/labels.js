// 地圖上的牌子：遠看是地區名牌；進到島上是立在圓盤前緣的學校招牌；地標名稱在指到或靠近時出現
import { H } from '../world/level.js';
import { GROUP } from '../world/palette.js';
import { ISLE } from './theme.js';

const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const FRONT = 2.2; // 招牌立在圓盤前緣
const TALL = 3.8; // 一般校舍高度

export class Labels {
  constructor(root, { regions, schools, isHero, sign }) {
    this.root = root;
    this.hover = null;
    root.setAttribute('aria-hidden', 'true'); // 同樣的內容在按鈕和清單裡，報讀器不用再唸一次
    this.isles = Object.values(regions).map(r => {
      const e = this.make('isle go', `<b>${r.zh}</b>${r.n ? `<i>${r.n}</i>` : ''}`), [x, , z] = sign(r);
      e.style.setProperty('--c', ISLE[r.k]);
      return { e, r, num: e.querySelector('i'), x, z: z + 1 };
    });
    this.tags = schools.map(s => {
      const e = this.make('tag', ''), [x, z] = regions[s.r].pos;
      e.textContent = s.zh;
      e.style.setProperty('--c', GROUP[s.p[0].g]);
      return { e, s, id: s.id, x: x + s.x, z: z + s.z, w: s.zh.length * 14 + 26, hero: isHero(s), dim: false };
    });
    this.spots = [];
    document.fonts?.ready.then(() => this.isles.forEach(t => (t.w = 0)));
  }
  make(kind, html) {
    const e = document.createElement('span');
    e.className = `lb off ${kind}`;
    e.innerHTML = html;
    this.root.append(e);
    return e;
  }
  /** 主角名牌大約多大：[寬, 從圓盤前緣往下多高]（像素），取景時用來避開鄰居 */
  size(id) {
    const zoom = this.zoom || 1;
    return [Math.min(innerWidth - 12, this.tags.find(t => t.id === id).w * 1.42 * zoom), 54 * zoom];
  }
  /** 這幾所的名牌多寬（像素） */
  widths(ids) {
    return Object.fromEntries(this.tags.filter(t => ids.includes(t.id)).map(t => [t.id, t.w * (this.zoom || 1)]));
  }
  /** 地標名稱，蓋好一座島就更新一次 */
  marks(list) {
    for (const m of list.slice(this.spots.length)) {
      const e = this.make('mark', '');
      e.textContent = m.name;
      this.spots.push({ ...m, e, w: m.name.length * 13 + 16 });
    }
  }
  /** 篩選時，地區名牌改顯示符合的校數；ids 是符合的學校 */
  filter(ids, count) {
    for (const t of this.tags) t.dim = !!ids && !ids.has(t.id);
    for (const t of this.isles) {
      if (!t.num) continue;
      const n = ids ? count(t.r.k) : t.r.n;
      t.num.textContent = ids ? `${n}／${t.r.n}` : n;
      t.e.classList.toggle('none', !n);
      t.w = 0;
    }
  }
  /** 滑鼠指到的島，名牌亮起來 */
  glow(region) {
    if (region === this.lit) return;
    this.lit = region;
    for (const t of this.isles) t.e.classList.toggle('hov', t.r.k === region);
  }
  /** 螢幕座標上有沒有牌子：點招牌等於點那棟樓 */
  at(x, y) {
    const on = (t, m) => t.box && x > t.box[0] - m && x < t.box[2] + m && y > t.box[1] - m && y < t.box[3] + m;
    const tag = this.tags.find(t => on(t, 4)), isle = this.isles.find(t => on(t, 5)); // 島名加上邊緣約 44 像素高，手指好按
    return tag ? { id: tag.id } : isle ? { region: isle.r.k } : null;
  }

  update(o) {
    this.hover = o.hover;
    this.zoom = o.zoom;
    const { view, pad } = o, far = view.d > (view.home || 1e9) * 0.72;
    const area = [pad.l + 6, 6, innerWidth - pad.r - 6, innerHeight - pad.b - 4];
    this.showIsles(o, far, area);
    this.showTags(o, far, area);
    this.showMarks(o, far, area);
  }
  /** 放到螢幕上。介面整體放大（zoom）時，座標要先除回來 */
  put(t, box, zoom) {
    t.box = box;
    t.e.classList.toggle('off', !box);
    if (box) t.e.style.transform = `translate3d(${(box[0] / zoom).toFixed(1)}px,${(box[1] / zoom).toFixed(1)}px,0)`;
  }

  showIsles({ project, zoom, isles, huds }, far, [L, T, R, B]) {
    const shown = [];
    for (const t of this.isles) {
      if (far && !t.w) [t.w, t.h] = [t.e.offsetWidth * zoom, t.e.offsetHeight * zoom];
      const own = far && (!isles || isles.includes(t.r.k)), [x, y] = own ? project(t.x, 0, t.z) : [];
      if (!own || x < L - 40 || x > R + 40 || y < T || y > B + 40) {
        this.put(t, null);
        continue;
      }
      const cx = Math.max(L + t.w / 2, Math.min(R - t.w / 2, x)), top = Math.min(B - t.h, y);
      t.box = [cx - t.w / 2, top, cx + t.w / 2, top + t.h];
      shown.push(t);
    }
    for (let i = 0; i < 6; i++) for (const a of shown) for (const b of shown) if (a !== b && hit(a.box, b.box)) push(a.box, b.box);
    for (const t of shown) for (const h of huds) if (hit(t.box, h)) aside(t.box, h);
    for (const t of shown) this.put(t, t.box, zoom);
  }

  /** 一棟校舍在畫面上的範圍；在鏡頭後面的回傳 null */
  house(t, { project, tall }) {
    const h = tall?.(t.id) || TALL, [x, y, depth] = project(t.x, H, t.z), [, top, high] = project(t.x, H + 0.3 + h, t.z), half = ((y - top) / h) * 2.1;
    if (depth > 1 || high > 1) return null;
    return [x - half, top, x + half, y + half * 0.4];
  }
  showTags(o, far, area) {
    const { state, hover, built, hidden, near } = o, card = !!state.school, show = [];
    for (const t of this.tags) {
      const mine = card ? t.id === state.school || t.id === hover || near.includes(t.id) : t.s.r === state.region || (!state.region && this.inFrame(t, o, area));
      if ((far && t.id !== hover) || !(mine || t.id === hover) || !built.has(t.s.r) || hidden.has(t.id)) this.put(t, null);
      else show.push(t);
    }
    const rank = t => (t.id === state.school ? 1e6 : 0) + (t.id === hover ? 1e5 : 0) - (t.dim ? 1e4 : 0) + (t.hero ? 300 : 0) + t.z;
    show.sort((a, b) => rank(b) - rank(a));
    const taken = [], houses = far ? [] : this.tags.filter(t => t.s.r === state.region && !hidden.has(t.id)).map(t => [t, this.house(t, o)]).filter(([, box]) => box);
    taken.push(...o.huds);
    if (card) taken.push(this.guideBox(o), ...o.decks.map(d => this.deckBox(d, o)).filter(Boolean));
    for (const t of show) this.put(t, this.fitTag(t, o, area, taken, houses), o.zoom);
  }
  inFrame(t, { project }, [L, T, R, B]) {
    const [x, y, z] = project(t.x, H, t.z);
    return z < 1 && x > L && x < R && y > T && y < B;
  }
  /** 迎賓佈置在畫面上的範圍，鄰居的名牌要避開 */
  deckBox({ x, z, set: { r, h } }, { project }) {
    const [u, low, depth] = project(x, H, z), [, top] = project(x, H + h, z), half = ((low - top) / h) * r;
    return depth > 1 ? null : [u - half, top, u + half, low + half * 0.3];
  }
  guideBox({ project, guide }) {
    const [x, y] = project(guide.x, guide.y, guide.z), [, top] = project(guide.x, guide.y + 1.7, guide.z), half = (y - top) * 0.5;
    return [x - half, top, x + half, y];
  }
  /**
   * 找一個不壓到其他牌子的位置：圓盤前緣 → 屋頂上方 → 左右兩側。看學校時完全不能壓到別棟，看整座島時最多壓三成。
   * 都不行就先不顯示，拉近後有空位會再出現；主角和被指到的一定顯示。
   */
  fitTag(t, { view, state, hover, project, zoom, huds }, [L, T, R, B], taken, houses) {
    const on = t.id === state.school, hov = t.id === hover, must = on || hov, room = R - L;
    const w = Math.min(room, t.w * (on ? 1.42 : 1) * zoom), h = (on ? 40 : 27) * zoom;
    t.e.style.fontSize = on ? `${Math.min(19, (w / zoom - 32) / t.s.zh.length)}px` : ''; // 校名太長時縮小字，不切字
    const s = Math.sin(view.yaw), c = Math.cos(view.yaw), [x, y, depth] = project(t.x + s * FRONT, H, t.z + c * FRONT);
    t.e.classList.toggle('on', on);
    t.e.classList.toggle('hov', hov && !on);
    t.e.classList.toggle('dim', t.dim);
    if (depth > 1) return null;
    const fit = m => Math.max(L, Math.min(R - w, m - w / 2)), own = houses.find(([o]) => o === t)?.[1], limit = state.school ? 0 : 0.3;
    const spots = [[x, y + 8 * zoom, '']];
    if (own) spots.push([(own[0] + own[2]) / 2, own[1] - h - 9 * zoom, 'above']);
    if (own && !state.school) {
      const mid = (own[1] + own[3]) / 2 - h * 0.2, gap = w / 2 + 3 * zoom;
      spots.push([own[2] + gap, mid, 'side'], [own[0] - gap, mid, 'side']);
    }
    for (const [mid, low, where] of spots) {
      const by = must ? Math.max(T, Math.min(low, B - h - 4)) : low, side = on && huds.find(q => q[0] < innerWidth / 2 && hit([fit(mid), by, fit(mid) + w, by + h], q));
      const bx = side ? Math.min(R - w, side[2] + 8) : fit(mid); // 主角的名牌讓開左下角的按鈕
      const box = [bx, by, bx + w, by + h], out = by < T || by + h > B || Math.abs(bx - (mid - w / 2)) > w * 0.3;
      const most = where === 'side' ? 0 : limit; // 放在旁邊時完全不能碰到隔壁那棟，才不會認錯
      if (!must && (out || taken.some(b => hit(b, box)) || houses.some(([o, b]) => o !== t && covers(box, b) > most))) continue;
      taken.push([box[0] - 3, box[1] - 7, box[2] + 3, box[3] + 3]);
      t.e.style.width = `${w / zoom}px`;
      t.e.style.setProperty('--ax', `${(mid - bx) / zoom}px`);
      t.e.classList.toggle('above', where === 'above');
      t.e.classList.toggle('side', where === 'side');
      return box;
    }
    return null;
  }

  showMarks({ view, state, hover, project, zoom }, far, [L, T, R, B]) {
    const taken = this.tags.filter(t => t.box).map(t => t.box), close = 1 / view.unit > 7 * zoom && !state.school;
    for (const t of this.spots) {
      const want = t.name && !far && t.objs[0]?.visible && (t.key === hover || (close && t.region === state.region));
      const [x, , depth] = want ? project(t.x, H + t.top, t.z) : [], w = t.w * zoom, h = 22 * zoom;
      const y = want ? Math.min(...[t.back, t.z].map(z => project(t.x, H + t.top, z)[1])) - 3 * zoom : 0; // 掛在屋頂最高處的上面，不蓋住建築
      const box = want && depth < 1 ? [x - w / 2, y - h, x + w / 2, y] : null;
      const bad = !box || box[0] < L || box[2] > R || box[1] < T || box[3] > B || (t.key !== hover && taken.some(b => hit(b, box)));
      if (!bad) taken.push(box);
      this.put(t, bad ? null : box, zoom);
      t.e.classList.toggle('hov', t.key === hover);
    }
  }
}
/** 牌子蓋住一棟校舍的幾成 */
const covers = (a, b) => {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  return w > 0 && h > 0 ? (w * h) / ((b[2] - b[0]) * (b[3] - b[1])) : 0;
};
/** 兩塊牌子重疊時，上下各讓一半 */
function push(a, b) {
  const d = Math.min(a[3] - b[1], b[3] - a[1]) / 2 + 2, s = a[1] + a[3] <= b[1] + b[3] ? -1 : 1;
  for (const i of [1, 3]) {
    a[i] += d * s;
    b[i] -= d * s;
  }
}
/** 島名壓到標誌或按鈕時，往畫面中間讓開 */
function aside(a, hud) {
  const d = hud[1] < innerHeight / 2 ? hud[3] + 4 - a[1] : hud[1] - 4 - a[3];
  a[1] += d;
  a[3] += d;
}
