// 介面總管：標題牌、工具列、地區按鈕、看板的開關與手勢。看板內容在 list.js、card.js、welcome.js
import { ISLE, ICON } from './theme.js';
import { Finder } from './search.js';
import { listHead, listBody, filters, results, count } from './list.js';
import { cardHead, cardBody, cardNav } from './card.js';
import { welcomeHead, welcomeBody } from './welcome.js';
import { GROUP } from '../world/palette.js';

const $ = s => document.querySelector(s);
const CONTS = {
  europe: ['歐洲', ['weurope', 'german', 'nordic', 'ceurope', 'med']],
  asia: ['亞洲', ['japan', 'korea', 'seasia']],
  america: ['美洲', ['namerica', 'latam']],
};

export class UI {
  constructor({ regions, schools, go, onCont, onPoint, kiosk }) {
    Object.assign(this, { regions, schools, go, onCont, onPoint, color: ISLE, map: null, built: new Set(), moved: true });
    this.byId = Object.fromEntries(schools.map(s => [s.id, s]));
    this.finder = new Finder(schools);
    this.state = {};
    this.mode = '';
    this.kept = {}; // 每個看板捲到哪裡
    this.panel = $('#panel');
    document.body.classList.toggle('kiosk', kiosk);
    this.resize();
    this.buildNav();
    this.listen();
    this.drag();
  }
  buildNav() {
    const live = Object.values(this.regions).filter(r => r.n), places = new Set(this.schools.map(s => s.c)).size;
    $('#intro').innerHTML = `<h1>政大姐妹校</h1><p><span><b>${this.schools.length}</b> 所學校</span><span><b>${places}</b> 個國家與地區</span></p>`;
    $('#swap').innerHTML = `${ICON.isle}<span>換一座島</span>`;
    $('#isles .row').innerHTML = live.map(r => `<button data-r="${r.k}" style="--c:${ISLE[r.k]}">${r.zh}</button>`).join('');
    const total = keys => keys.reduce((n, k) => n + this.regions[k].n, 0);
    $('#conts').innerHTML = Object.entries(CONTS).map(([k, [t, keys]]) => `<button data-c="${k}">${t}<small>${total(keys)}</small></button>`).join('');
    this.cont('asia');
  }
  listen() {
    const p = this.panel, on = (s, f) => ($(s).onclick = e => (e.preventDefault(), f(e)));
    on('#logo', () => this.go(null));
    on('#open', () => this.find());
    on('#help', () => this.go('home'));
    on('.skip', () => this.find());
    on('#isles', e => {
      const b = e.target.closest('button');
      if (b?.id === 'swap') this.swap(!$('#isles').classList.contains('show'));
      else if (b?.dataset.c) this.onCont(b.dataset.c);
      else if (b) this.go(b.dataset.r);
    });
    addEventListener('keydown', e => {
      const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName);
      if (e.key === 'Escape') $('#isles').classList.contains('show') ? this.swap(false) : this.close();
      else if (e.key === '/' && !typing) {
        e.preventDefault();
        this.find();
      }
    });
    p.addEventListener('click', e => this.click(e));
    p.addEventListener('input', e => {
      if (e.target.id !== 'q') return;
      this.finder.f.q = e.target.value;
      this.results();
    });
    p.addEventListener('change', e => {
      const { name, value } = e.target, { f } = this.finder;
      if (name === 'ex') Object.assign(f, { ex: value, sc: '' });
      else if (name === 'sc') f.sc = value;
      else return;
      this.refilter();
      p.querySelector(`[name=${name}]`)?.focus();
    });
    // 指到（或鍵盤走到）清單上的學校，地圖上那一棟亮起來；觸控沒有「指到」，改看清單捲到哪一所
    const aim = e => this.point(e.target.closest('.ls button')?.dataset.a || null);
    p.addEventListener('pointerover', e => e.pointerType === 'mouse' && aim(e));
    p.addEventListener('pointerleave', e => e.pointerType === 'mouse' && this.point(null));
    p.addEventListener('focusin', aim);
    p.addEventListener('scroll', () => this.scrolled(), { capture: true, passive: true });
    p.addEventListener('submit', e => {
      e.preventDefault();
      p.querySelector('.ls button')?.click();
    });
  }

  // ───────── 動作
  /** 看學校時，地區按鈕收成一顆「換一座島」，點了才展開 */
  swap(open) {
    $('#isles').classList.toggle('show', open);
    $('#swap').setAttribute('aria-expanded', open);
    if (open) $('#isles .row [aria-current=true]')?.focus({ preventScroll: true });
  }
  find() {
    this.go(null, null, undefined, { list: true });
    $('#q')?.focus({ preventScroll: true });
  }
  point(id) {
    if (id === this.pointed || this.state.school) return;
    this.panel.querySelector('.ls .at')?.classList.remove('at');
    if (id) this.panel.querySelector(`.ls [data-a="${id}"]`)?.classList.add('at');
    this.pointed = id;
    this.onPoint(id);
  }
  /** 觸控：清單捲動時，指向可視範圍裡第一所完整露出的學校 */
  scrolled() {
    if (!this.tall || !this.state.region || this.state.school || matchMedia('(hover: hover)').matches || this.waiting) return;
    this.waiting = setTimeout(() => {
      this.waiting = 0;
      const bd = this.panel.querySelector('.bd'), top = bd?.getBoundingClientRect().top;
      const row = bd && [...bd.querySelectorAll('.ls button')].find(b => b.getBoundingClientRect().top >= top - 4);
      if (row && !this.state.school) this.point(bd.scrollTop < 8 ? null : row.dataset.a);
    }, 90);
  }
  /** 退一層：學校 → 島或搜尋結果 → 全景 */
  close() {
    const { school, region, list } = this.state;
    if (school && this.from === 'list') this.go(null, null, undefined, { list: true });
    else if (school) this.go(region);
    else if (region || list) this.go(null);
  }
  click(e) {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const { a, v } = b.dataset, { f } = this.finder;
    const acts = {
      close: () => this.go(null),
      back: () => this.close(),
      home: () => this.go('home'),
      find: () => this.find(),
      share: () => this.share(b),
      grip: () => this.sheet(this.size === 'full' ? 'half' : 'full'),
      more: () => {
        e.preventDefault();
        const to = this.panel.querySelector(`#pg-${v}`);
        to?.scrollIntoView({ block: 'center' });
        to?.animate?.([{ backgroundColor: '#ffe28a' }, { backgroundColor: '#fff' }], 1600);
      },
      g: () => {
        f.g.has(v) ? f.g.delete(v) : f.g.add(v);
        this.refilter();
      },
      lv: () => {
        f.lv = f.lv === v ? '' : v;
        this.refilter();
      },
      clear: () => {
        this.finder.clear();
        $('#q').value = '';
        this.refilter();
      },
    };
    if (acts[a]) {
      acts[a]();
      if (v && a !== 'more') this.panel.querySelector(`[data-a="${a}"][data-v="${v}"]`)?.focus({ preventScroll: true });
    } else if (a.startsWith('r:')) this.go(a.slice(2));
    else if (this.byId[a]) this.visit(a);
  }
  visit(id) {
    if (this.state.list) this.from = 'list';
    else if (!this.state.school) this.from = 'isle';
    this.kept[this.mode] = this.panel.querySelector('.bd')?.scrollTop || 0;
    this.go(this.byId[id].r, id);
  }
  async share(b) {
    const { zh } = this.byId[this.state.school], url = `${location.href.split(/[?#]/)[0]}#${this.state.school}`, label = b.lastElementChild;
    try {
      if (navigator.share && matchMedia('(pointer:coarse)').matches) return await navigator.share({ title: `${zh}｜交換島`, url });
      await navigator.clipboard.writeText(url);
      label.textContent = '已複製';
    } catch (e) {
      if (e.name === 'AbortError') return;
      label.textContent = '請複製網址列';
    }
    setTimeout(() => (label.textContent = '分享'), 1800);
  }

  // ───────── 載入與展場
  progress(i, n) {
    const e = $('#tide');
    e.hidden = i >= n;
    e.querySelector('u').style.width = `${(i / n) * 100}%`;
    e.querySelector('span').textContent = `島嶼陸續浮出海面 ${i}／${n}`;
  }
  ready() {
    document.body.classList.add('ready');
  }
  plain() {
    const p = Object.assign(document.createElement('p'), { id: 'nogl', textContent: '這台裝置無法顯示 3D 地圖，改用文字清單，學校資訊完整相同。' });
    $('#top').after(p);
  }
  /** 展場自動巡島中的小牌子 */
  touring(on, stop) {
    $('#tour').hidden = !on;
    $('#tour button').onclick = stop;
  }

  // ───────── 版面
  resize() {
    const w = innerWidth, h = innerHeight;
    this.tall = w / h <= 20 / 21 || w <= 700; // 直式：手機、平板、直立看板
    this.zoom = Math.max(1, this.tall ? Math.min(w / 600, h / 1080) : Math.min(w / 1560, h / 860)); // 大螢幕整體放大
    document.body.classList.toggle('tall', this.tall);
    document.body.classList.toggle('short', !this.tall && h < 520);
    document.documentElement.style.setProperty('--zoom', this.zoom);
    this.moved = true;
  }
  /** 上緣按鈕列的下緣（像素），氣球會避開 */
  bar() {
    return $('#acts').getBoundingClientRect().bottom;
  }
  /** 介面蓋住的範圍，鏡頭會把主角放在剩下的區域中央 */
  pad() {
    const p = this.panel, open = !p.hidden, z = this.zoom, h = innerHeight, box = p.getBoundingClientRect(), nav = $('#isles').getBoundingClientRect().height;
    if (this.tall) return { l: 0, r: 0, t: (open ? 62 : 128) * z, b: open ? Math.min(h - box.top, h * 0.56) : nav + 6 };
    return { l: 0, r: open ? innerWidth - box.left : 0, t: 22 * z, b: this.state.region && nav > 10 ? nav + 6 : 18 * z };
  }
  /** 按鈕和標誌在畫面上的範圍 [左, 上, 右, 下] */
  huds() {
    const all = ['#brand', '#acts', '#swap', '#tour'].map(q => $(q).getBoundingClientRect());
    return all.filter(b => b.width).map(b => [b.left, b.top, b.right, b.bottom]);
  }
  contOf(region) {
    return Object.keys(CONTS).find(k => CONTS[k][1].includes(region));
  }
  cont(c) {
    for (const b of document.querySelectorAll('#conts button')) b.setAttribute('aria-pressed', b.dataset.c === c);
    this.moved = true;
  }
  sheet(size) {
    this.size = this.panel.dataset.size = size;
    const grip = this.panel.querySelector('.grip');
    grip?.setAttribute('aria-expanded', size === 'full');
    grip?.setAttribute('aria-label', size === 'full' ? '縮小看板' : '展開看板');
  }
  /** 直式：拖看板上緣可以拉高或收起 */
  drag() {
    const p = this.panel;
    let y = 0, on = false;
    p.addEventListener('pointerdown', e => {
      if (!this.tall || !e.target.closest('.hd') || e.target.closest('button:not(.grip),input,select,a')) return;
      on = true;
      y = e.clientY;
    });
    addEventListener('pointermove', e => {
      if (on) p.style.translate = `0 ${Math.max(0, (e.clientY - y) / this.zoom)}px`;
    });
    const up = e => {
      if (!on) return;
      on = false;
      p.style.translate = '';
      const d = e.clientY - y;
      if (Math.abs(d) < 30) return;
      if (d < 0) this.sheet('full');
      else if (this.size === 'full') this.sheet('half');
      else this.close();
    };
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }

  // ───────── 看板內容
  show(state) {
    this.state = { ...state };
    this.moved = true;
    this.pointed = null;
    const p = this.panel, s = this.byId[state.school], r = this.regions[state.region], was = this.mode, focused = p.contains(document.activeElement);
    const kind = s ? 'card' : r ? (r.n ? 'isle' : 'home') : state.list ? 'list' : 'world';
    this.mode = kind === 'isle' ? r.k : kind;
    p.hidden = kind === 'world';
    document.body.dataset.mode = kind;
    document.body.classList.toggle('open', !p.hidden);
    $('#open').setAttribute('aria-expanded', kind === 'list');
    this.swap(false);
    for (const b of document.querySelectorAll('#isles .row button')) b.setAttribute('aria-current', b.dataset.r === state.region);
    const title = { card: s?.zh, isle: `${r?.zh}的姐妹校`, list: '找學校', home: '怎麼看' }[kind];
    document.title = `${title ? `${title}｜` : ''}交換島 Exchange Island｜政大姐妹校`;
    if (p.hidden) {
      this.map?.filter(null);
      if (focused) $('#open').focus({ preventScroll: true });
      return;
    }
    p.style.setProperty('--pc', s ? GROUP[s.p[0].g] : r ? ISLE[r.k] : '#ffcf5c');
    if (kind === 'card') this.card(s);
    else if (kind === 'home') p.innerHTML = this.head(welcomeHead()) + `<div class="bd">${welcomeBody(this.regions, this.schools)}</div>`;
    else this.list(r);
    if (was === this.mode && kind !== 'card') return;
    this.sheet(kind === 'list' ? 'full' : 'half');
    p.querySelector('.bd').scrollTop = kind === 'card' ? 0 : this.kept[this.mode] || 0;
    if (focused) p.querySelector('h2').focus({ preventScroll: true });
  }
  head(html, back, share) {
    const tool = (act, icon, text) => `<button class="ic" data-a="${act}">${icon}<span>${text}</span></button>`;
    return `<div class="hd${back ? '' : ' lite'}"><button class="grip" data-a="grip" aria-label="展開看板" aria-expanded="false"><i></i></button>
      <div class="tools">${back ? tool('back', ICON.back, back) : ''}${share ? tool('share', ICON.share, '分享') : ''}
      <button class="ic x" data-a="close" aria-label="關閉，回到全景">${ICON.x}</button></div>${html}</div>`;
  }
  /** 某座島的走訪順序 */
  route(region) {
    return this.schools.filter(s => s.r === region).sort((a, b) => a.step - b.step);
  }
  /** 目前學校的前後一站 */
  neighbours() {
    const s = this.byId[this.state.school];
    if (!s) return [];
    const all = this.route(s.r), i = all.indexOf(s), n = all.length;
    return [all[(i + n - 1) % n].id, all[(i + 1) % n].id];
  }
  card(s) {
    const [prev, next] = this.neighbours().map(id => this.byId[id]), back = this.from === 'list' ? '回搜尋結果' : this.regions[s.r].zh;
    this.panel.innerHTML = `${this.head(cardHead(s), back, true)}<div class="bd">${cardBody(s)}</div>${cardNav(prev, next)}`;
    this.map?.filter(null);
  }
  list(r) {
    if (r?.k !== this.scope) this.finder.clear();
    this.scope = r?.k;
    this.panel.innerHTML = this.head(listHead(r, this.finder.f.q)) + `<div class="bd">${listBody(!r && !this.tall && innerHeight / this.zoom > 850)}</div>`;
    this.refilter();
  }
  refilter() {
    this.panel.querySelector('.fs').innerHTML = filters(this.finder.f, this.scope ? this.route(this.scope) : this.schools);
    this.results();
  }
  results() {
    const F = this.finder, q = F.f.q.trim(), on = !!(F.active || q), list = F.list(this.scope), p = this.panel;
    p.querySelector('.ft summary b').textContent = F.active || '';
    p.querySelector('.num').innerHTML = count(list.length, on);
    p.querySelector('.rs').innerHTML = results(list, F, this.regions, !this.scope && !q);
    this.map?.filter(on ? new Set(list.map(s => s.id)) : null, k => list.filter(s => s.r === k).length);
    this.moved = true;
  }
}
