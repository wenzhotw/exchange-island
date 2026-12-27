// 介面總管：標誌、工具列、選島、看板的開關與手勢。看板內容在 list.js、card.js、welcome.js
import { ISLE, ICON } from './theme.js';
import { Finder } from './search.js';
import { listHead, listBody, filters, results, chosen } from './list.js';
import { cardHead, cardBody, cardNav, cardStep } from './card.js';
import { welcomeHead, welcomeBody } from './welcome.js';
import { GROUP } from '../world/palette.js';

const $ = s => document.querySelector(s);
const CONTS = {
  europe: ['歐洲', ['weurope', 'german', 'nordic', 'ceurope', 'med']],
  asia: ['亞洲', ['japan', 'korea', 'seasia']],
  america: ['美洲', ['namerica', 'latam']],
};
const HALF = 0.56; // 直式看板拉到一半時佔畫面幾成
const STRIP = 58; // 直式看板拉到最高時，上面留給標誌多少
const EDGE = 16; // 橫式看板離畫面邊緣多遠
const touch = () => matchMedia('(pointer: coarse)').matches;
/** 瀏海、圓角佔掉的範圍（t、r、b、l），從 CSS 讀 */
const inset = k => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--sa${k}`)) || 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class UI {
  constructor({ regions, schools, go, onCont, onPoint, onSheet, kiosk }) {
    Object.assign(this, { regions, schools, go, onCont, onPoint, onSheet, color: ISLE, map: null, built: new Set(), moved: true });
    this.byId = Object.fromEntries(schools.map(s => [s.id, s]));
    this.finder = new Finder(schools);
    this.state = {};
    this.mode = '';
    this.size = 'half'; // 直式看板現在拉到哪：peek 只露標題、half 一半、full 最高
    this.peek = 130;
    this.kept = {}; // 每個看板捲到哪裡
    this.panel = $('#panel');
    document.body.classList.toggle('kiosk', kiosk);
    this.resize();
    this.buildNav();
    this.listen();
    this.drag();
    this.blink();
  }
  buildNav() {
    const places = new Set(this.schools.map(s => s.c)).size, total = keys => keys.reduce((n, k) => n + this.regions[k].n, 0);
    const isle = k => `<button type="button" data-r="${k}" style="--c:${ISLE[k]}">${this.regions[k].zh}<small>${this.regions[k].n}</small></button>`;
    $('#sum').innerHTML = `<b>${this.schools.length}</b> 所學校<i></i><b>${places}</b> 個國家與地區`;
    $('#swap').innerHTML = `${ICON.isle}<span>選一座島</span>`;
    $('#rows').innerHTML = ['asia', 'europe', 'america']
      .map(c => `<div role="group" aria-label="${CONTS[c][0]}"><span>${CONTS[c][0]}</span><div>${CONTS[c][1].map(isle).join('')}</div></div>`)
      .join('');
    $('#conts').innerHTML = Object.entries(CONTS).map(([k, [t, keys]]) => `<button type="button" data-c="${k}">${t}<small>${total(keys)}</small></button>`).join('');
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
      if (b?.id === 'swap') this.swap($('#rows').hidden);
      else if (b?.dataset.c) this.onCont(b.dataset.c);
      else if (b) this.go(b.dataset.r);
    });
    addEventListener('pointerdown', e => !e.target.closest?.('#isles') && this.swap(false), true); // 點別的地方就收起選島
    addEventListener('keydown', e => {
      const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName);
      if (e.key === 'Escape') {
        if ($('#rows').hidden) return this.close();
        this.swap(false);
        $('#swap').focus({ preventScroll: true });
      } else if (e.key === '/' && !typing) {
        e.preventDefault();
        this.find(true);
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
      const rows = p.querySelectorAll('.ls button');
      if (touch() && rows.length > 1) document.activeElement.blur(); // 手機按「搜尋」是想看結果，不是直接打開第一所
      else rows[0]?.click();
    });
    // 手機打字時把看板拉到最高，鍵盤才不會蓋住結果；開始捲清單就收起鍵盤
    p.addEventListener('focusin', e => e.target.id === 'q' && this.tall && this.size !== 'full' && this.sheet('full'));
    p.addEventListener('touchmove', e => e.target.closest('.bd') && document.activeElement?.id === 'q' && document.activeElement.blur(), { passive: true });
  }
  /** 標誌上的藍鵲偶爾眨眼 */
  blink() {
    const lid = $('#logo i');
    const next = () => setTimeout(() => {
      if (!document.hidden && !document.body.classList.contains('still')) lid.animate?.([{ opacity: 1 }, { opacity: 1 }], { duration: 130 });
      next();
    }, 3500 + Math.random() * 5000);
    next();
  }

  // ───────── 動作
  /** 左下角的選島清單 */
  swap(open) {
    const rows = $('#rows');
    if (rows.hidden === !open) return;
    rows.hidden = !open;
    $('#swap').setAttribute('aria-expanded', open);
    if (open) (rows.querySelector('[aria-current=true]') || rows.querySelector('button')).focus({ preventScroll: true });
  }
  /** 開搜尋。觸控不自動叫出鍵盤，免得一開就遮住半個清單 */
  find(type = !touch()) {
    this.go(null, null, undefined, { list: true });
    (type ? $('#q') : this.panel.querySelector('h2'))?.focus({ preventScroll: true });
  }
  point(id) {
    if (id === this.pointed || this.state.school) return;
    this.panel.querySelector('.ls .at')?.classList.remove('at');
    if (id) this.panel.querySelector(`.ls [data-a="${id}"]`)?.classList.add('at');
    this.pointed = id;
    this.onPoint(id);
  }
  /** 直式：學校看板往下捲就自動拉高；島的清單捲動時，地圖指向第一所完整露出的學校 */
  scrolled() {
    if (!this.tall || this.waiting) return;
    const bd = this.panel.querySelector('.bd');
    if (this.state.school) return void (this.size === 'half' && bd.scrollTop > 36 && this.sheet('full'));
    if (!this.state.region || matchMedia('(hover: hover)').matches) return;
    this.waiting = setTimeout(() => {
      this.waiting = 0;
      if (!bd.isConnected || this.state.school) return;
      const top = bd.getBoundingClientRect().top + (bd.querySelector('.rs h3')?.offsetHeight || 0) * this.zoom;
      const row = [...bd.querySelectorAll('.ls button')].find(b => b.getBoundingClientRect().top >= top - 4);
      if (row) this.point(bd.scrollTop < 8 ? null : row.dataset.a);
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
      grip: () => this.dragged || this.sheet(this.size === 'half' ? 'full' : 'half', true),
      filter: () => this.sift($('#ft').hidden),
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
      exam: () => {
        Object.assign(f, { ex: '', sc: '' });
        this.refilter();
      },
      wipe: () => {
        $('#q').value = this.finder.f.q = '';
        this.results();
        $('#q').focus({ preventScroll: true });
      },
      clear: () => {
        this.finder.clear();
        $('#q').value = '';
        this.refilter();
      },
    };
    if (acts[a]) {
      acts[a]();
      if (v && a !== 'more') this.panel.querySelector(`#ft:not([hidden]) [data-a="${a}"][data-v="${v}"]`)?.focus({ preventScroll: true });
    } else if (a.startsWith('r:')) this.go(a.slice(2));
    else if (this.byId[a]) this.visit(a);
  }
  /** 打開或收起篩選條件 */
  sift(open) {
    $('#ft').hidden = !open;
    this.panel.querySelector('.fb').setAttribute('aria-expanded', open);
    this.panel.querySelector('.picked').hidden = open || !this.finder.active;
    if (open && this.tall) this.sheet('full');
    this.panel.querySelector('.bd').scrollTop = 0;
  }
  visit(id) {
    if (this.state.list) this.from = 'list';
    else if (!this.state.school) this.from = 'isle';
    this.kept[this.mode] = this.panel.querySelector('.bd')?.scrollTop || 0;
    this.go(this.byId[id].r, id);
  }
  async share(b) {
    const { zh } = this.byId[this.state.school], url = `${location.href.split(/[?#]/)[0]}#${this.state.school}`, label = b.lastElementChild;
    const say = text => (label.textContent = text, b.classList.toggle('said', text !== '分享'));
    try {
      if (navigator.share && touch()) return await navigator.share({ title: `${zh}｜交換島`, url });
      await navigator.clipboard.writeText(url);
      say('已複製');
    } catch (e) {
      if (e.name === 'AbortError') return;
      say('請複製網址列');
    }
    setTimeout(() => say('分享'), 1800);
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
    this.flat = true;
    const p = Object.assign(document.createElement('p'), { id: 'nogl', textContent: '這台裝置無法顯示 3D 地圖，改用文字清單，學校資訊完整相同。' });
    $('#top').after(p);
  }
  /** 展場自動巡島中的小牌子 */
  touring(on, stop) {
    $('#tour').hidden = !on;
    document.body.classList.toggle('touring', on); // 巡島時先收起工具列，提示牌才有地方放
    $('#tour button').onclick = stop;
  }

  // ───────── 版面。看板的寬高都在這裡算好再交給 CSS，鏡頭用的留白才會和看到的一致
  resize() {
    const w = innerWidth, h = innerHeight, { classList: is } = document.body;
    this.tall = w / h <= 20 / 21 || (w <= 700 && h > 520); // 直式：手機、平板、直立看板
    this.short = !this.tall && h < 520; // 橫著拿的手機
    this.zoom = Math.max(1, this.tall ? Math.min(w / 600, h / 1080) : Math.min(w / 1560, h / 860)); // 大螢幕整體放大
    this.side = Math.min(430, (w * (this.short ? 0.5 : 0.4)) / this.zoom);
    this.half = Math.round((h * HALF) / this.zoom);
    this.full = Math.round((h - inset('t')) / this.zoom) - STRIP;
    this.edge = this.short ? Math.max(8, inset('r')) : EDGE;
    is.toggle('tall', this.tall);
    is.toggle('short', this.short);
    is.toggle('mini', this.tall || this.short || this.side < 370); // 看板很窄就用手機的標題排法
    for (const [k, v] of [['zoom', this.zoom], ['side', `${this.side}px`], ['half', `${this.half}px`], ['full', `${this.full}px`]]) document.documentElement.style.setProperty(`--${k}`, v);
    this.measure();
    this.moved = true;
  }
  /** 只露標題時的高度：看板標題有多高就多高 */
  measure() {
    const hd = this.panel.querySelector('.hd');
    if (!hd || this.panel.hidden) return;
    this.peek = Math.round(hd.getBoundingClientRect().height / this.zoom) + 4;
    this.panel.style.setProperty('--peek', `${this.peek}px`);
  }
  /** 上緣按鈕列的下緣（像素），氣球會避開 */
  bar() {
    return $('#acts').getBoundingClientRect().bottom;
  }
  /**
   * 介面蓋住的範圍，鏡頭會把主角放在剩下的區域中央。
   * 用算的，不量看板：看板剛打開時還在滑進來，量到的是動畫的第一格。
   */
  pad() {
    const open = !this.panel.hidden, z = this.zoom;
    if (this.tall) {
      const low = this.size === 'peek' ? Math.min(this.peek, this.half) : this.half;
      return { l: 0, r: 0, t: (open ? 54 : 84) * z + inset('t'), b: open ? low * z : $('#isles').getBoundingClientRect().height + 4 };
    }
    const low = this.short ? 10 : this.state.school ? 74 : 18; // 看學校時底下多留一點，主角才不會太滿，四周放得下佈置
    return { l: 0, r: open ? (this.side + this.edge) * z : 0, t: (this.short ? 12 : 22) * z, b: low * z };
  }
  /** 按鈕和標誌在畫面上的範圍 [左, 上, 右, 下]，牌子和佈置會避開 */
  huds() {
    const all = ['#brand', '#acts', '#pick', '#tour'].map(q => $(q).getBoundingClientRect());
    return all.filter(b => b.width).map(b => [b.left, b.top, b.right, b.bottom]);
  }
  contOf(region) {
    return Object.keys(CONTS).find(k => CONTS[k][1].includes(region));
  }
  cont(c) {
    for (const b of document.querySelectorAll('#conts button')) b.setAttribute('aria-pressed', b.dataset.c === c);
    this.moved = true;
  }
  /** 直式看板拉到哪裡。aim＝鏡頭也要跟著重新擺（拉到最高時地圖幾乎看不到，就不用） */
  sheet(size, aim = false) {
    const was = this.size;
    this.size = this.panel.dataset.size = size;
    const grip = this.panel.querySelector('.grip');
    grip?.setAttribute('aria-expanded', size === 'full');
    grip?.setAttribute('aria-label', size === 'half' ? '展開看板' : size === 'full' ? '縮小看板' : '打開看板');
    if (aim && this.tall && (was === 'peek') !== (size === 'peek')) this.onSheet();
  }
  /** 直式：看板跟著手指上下拉，放開後停在最近的一段；拉到底就退一層 */
  drag() {
    const p = this.panel;
    let at = null;
    p.addEventListener('pointerdown', e => {
      this.dragged = false;
      if (!this.tall || this.flat || !e.target.closest('.hd') || e.target.closest('button:not(.grip),input,select,a')) return;
      at = { grip: !!e.target.closest('.grip'), y: e.clientY, h: p.getBoundingClientRect().height / this.zoom, last: e.clientY, t: e.timeStamp, v: 0 };
      at.now = at.h;
    });
    addEventListener('pointermove', e => {
      if (!at) return;
      if (Math.abs(e.clientY - at.y) > 5) this.dragged = true;
      if (!this.dragged) return;
      at.v = at.v * 0.5 + ((e.clientY - at.last) / Math.max(1, e.timeStamp - at.t)) * 0.5;
      Object.assign(at, { last: e.clientY, t: e.timeStamp, now: clamp(at.h - (e.clientY - at.y) / this.zoom, 24, this.full) });
      p.classList.add('drag');
      p.style.height = `${at.now}px`;
    });
    const up = e => {
      if (!at) return;
      const { now, h, v, t, grip } = at, aim = now - ((e.timeStamp - t > 80 ? 0 : v) * 160) / this.zoom; // 甩一下就多走一點
      at = null;
      p.classList.remove('drag');
      p.style.height = '';
      if (!this.dragged) return void (this.size === 'peek' && !grip && e.type === 'pointerup' && this.sheet('half', true)); // 點把手由 click 處理
      setTimeout(() => (this.dragged = false), 60);
      const order = ['peek', 'half', 'full'], near = order.map(k => Math.abs(this[k] - aim)), was = order.indexOf(this.size);
      let to = near.indexOf(Math.min(...near));
      if (to === was && Math.abs(now - h) > 40) to += Math.sign(now - h); // 拉的距離不長，但方向很明確
      if (to < 0 || aim < this.peek * 0.6) this.close();
      else this.sheet(order[Math.min(to, 2)], true);
    };
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }

  // ───────── 看板內容
  show(state) {
    this.state = { ...state };
    this.moved = true;
    this.pointed = null;
    const p = this.panel, s = this.byId[state.school], r = this.regions[state.region], was = this.mode, shut = p.hidden, focused = p.contains(document.activeElement);
    const kind = s ? 'card' : r ? (r.n ? 'isle' : 'home') : state.list ? 'list' : 'world';
    this.mode = kind === 'isle' ? r.k : kind;
    p.hidden = kind === 'world';
    document.body.dataset.mode = kind;
    document.body.classList.toggle('open', !p.hidden);
    $('#open').setAttribute('aria-expanded', kind === 'list');
    $('#swap span').textContent = r ? '換一座島' : '選一座島';
    this.swap(false);
    for (const b of document.querySelectorAll('#rows button')) b.setAttribute('aria-current', b.dataset.r === state.region);
    const title = { card: s?.zh, isle: `${r?.zh}的姐妹校`, list: '找學校', home: '怎麼看' }[kind];
    document.title = `${title ? `${title}｜` : ''}交換島 Exchange Island｜政大姐妹校`;
    if (p.hidden) {
      this.map?.filter(null);
      if (focused) $('#open').focus({ preventScroll: true });
      return;
    }
    p.style.setProperty('--pc', s ? GROUP[s.p[0].g] : r ? ISLE[r.k] : '#ffcf5c');
    p.dataset.kind = kind;
    if (kind === 'card') this.card(s);
    else if (kind === 'home') p.innerHTML = this.head(welcomeHead()) + `<div class="bd">${welcomeBody(this.regions, this.schools)}</div>`;
    else this.list(r);
    this.measure();
    if (was === this.mode && kind !== 'card') return;
    if (was !== 'card' || kind !== 'card' || shut) this.sheet(kind === 'list' ? 'full' : 'half'); // 一所接一所看的時候，看板停在使用者拉的高度
    else this.sheet(this.size);
    p.querySelector('.bd').scrollTop = kind === 'card' ? 0 : this.kept[this.mode] || 0;
    if (focused) p.querySelector('h2').focus({ preventScroll: true });
  }
  /** 看板標題。card＝學校看板才有的 { 回哪裡, 前後一站 } */
  head(html, card) {
    const tool = (act, icon, text) => `<button type="button" class="ic" data-a="${act}">${icon}<span>${text}</span></button>`;
    return `<div class="hd${card ? '' : ' lite'}"><button type="button" class="grip" data-a="grip" aria-label="展開看板" aria-expanded="false"><i></i></button>
      <div class="tools">${card ? tool('back', ICON.back, card.back) + tool('share', ICON.share, '分享') : ''}
      <button type="button" class="ic x" data-a="close" aria-label="關閉，回到全景">${ICON.x}</button></div>${html}${card ? card.step : ''}</div>`;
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
    const [prev, next] = this.neighbours().map(id => this.byId[id]), { zh } = this.regions[s.r];
    const back = this.from === 'list' ? '搜尋結果' : zh.length > 5 && document.body.classList.contains('mini') ? '回島上' : zh; // 手機放不下太長的島名
    this.panel.innerHTML = `${this.head(cardHead(s, back), { back, step: cardStep(prev, next) })}<div class="bd">${cardBody(s)}</div>${cardNav(prev, next)}`;
    this.map?.filter(null);
  }
  list(r) {
    if (r?.k !== this.scope) this.finder.clear();
    this.scope = r?.k;
    this.panel.innerHTML = this.head(listHead(r, this.finder.f.q)) + `<div class="bd">${listBody}</div>`;
    this.refilter();
    if (!r && !this.tall && innerHeight / this.zoom > 850) this.sift(true);
  }
  refilter() {
    this.panel.querySelector('.fs').innerHTML = filters(this.finder.f, this.scope ? this.route(this.scope) : this.schools);
    this.results();
  }
  results() {
    const F = this.finder, q = F.f.q.trim(), on = !!(F.active || q), list = F.list(this.scope), p = this.panel, all = this.scope ? this.regions[this.scope].n : this.schools.length;
    p.querySelector('.fb b').textContent = F.active || '';
    p.querySelector('.cl').hidden = !F.f.q;
    p.querySelector('.cnt').innerHTML = on ? `符合 <b>${list.length}</b> 所` : `<b>${all}</b> 所`;
    p.querySelector('.done').textContent = list.length ? `看${on ? '符合的' : '全部'} ${list.length} 所` : '沒有符合的學校';
    p.querySelector('.picked').innerHTML = chosen(F.f);
    p.querySelector('.picked').hidden = !F.active || !$('#ft').hidden;
    p.querySelector('.rs').innerHTML = results(list, F, this.regions, { flat: !!q, region: this.scope });
    this.map?.filter(on ? new Set(list.map(s => s.id)) : null, k => list.filter(s => s.r === k).length);
    this.moved = true;
  }
}
