// 展場模式：沒人碰的時候自動巡島，走遍每一所學校。網址加 ?kiosk 開啟，?kiosk=30 表示閒置 30 秒後開始。
const STAY = { world: 6000, isle: 6000, school: 8000 };
const KEY = 'exchange-island-tour'; // 走到第幾站，存在這台機器上；被打斷或重開都從下一站接著走，後面的學校才輪得到

export class Tour {
  /** go(島, 學校)：換畫面；isles：[{ region, schools:[代號…] }]；onChange(是否正在巡) */
  constructor({ go, isles, wait, onChange }) {
    Object.assign(this, { go, wait: wait * 1000, onChange, running: false, off: false, stopped: -1e4 });
    // 全景 → 一座島 → 島上每一所學校（照步道順序）→ 全景 → 下一座島
    this.route = isles.flatMap(({ region, schools }) => [['world'], ['isle', region], ...schools.map(id => ['school', region, id])]);
    this.at = recall() % this.route.length;
    for (const type of ['pointerdown', 'wheel', 'touchstart']) addEventListener(type, e => this.wake(e), { passive: true, capture: true });
    for (const type of ['keydown', 'click']) addEventListener(type, e => this.wake(e), true);
    this.rest();
  }
  /** 巡島時的第一下只負責停下來，不會順便按到底下的東西 */
  wake(e) {
    if (e.type === 'click') {
      if (performance.now() - this.stopped < 700) swallow(e);
      return;
    }
    if (this.running) {
      if (e.target.closest?.('#tour button')) return;
      if (e.type === 'keydown') swallow(e);
      else this.stopped = performance.now();
    }
    this.touch();
  }
  /** 有人碰就停下來，過一陣子沒動靜再開始 */
  touch() {
    if (this.running) this.set(false);
    this.rest();
  }
  rest() {
    clearTimeout(this.timer);
    if (!this.off) this.timer = setTimeout(() => this.start(), this.wait);
  }
  start() {
    if (document.hidden) return this.rest();
    this.set(true);
    this.next();
  }
  /** 關掉自動巡島，直到重新整理 */
  stop() {
    this.off = true;
    clearTimeout(this.timer);
    this.set(false);
  }
  set(on) {
    this.running = on;
    this.onChange(on);
  }
  next() {
    if (!this.running) return;
    const [kind, region = null, id = null] = this.route[this.at];
    this.at = (this.at + 1) % this.route.length;
    remember(this.at);
    this.go(region, id);
    this.timer = setTimeout(() => this.next(), STAY[kind]);
  }
}
// 有些環境不給用 localStorage，那就從頭走
function recall() {
  try {
    return Math.max(0, parseInt(localStorage.getItem(KEY)) || 0);
  } catch {
    return 0;
  }
}
function remember(at) {
  try {
    localStorage.setItem(KEY, at);
  } catch {
    /* 存不了就算了 */
  }
}
function swallow(e) {
  e.preventDefault();
  e.stopImmediatePropagation();
}
