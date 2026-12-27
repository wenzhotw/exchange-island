// 更新率與解析度：動的時候全速、靜止時降速，裝置跟不上就降解析度，有餘裕再升回來。
const MAX_PIXELS = 5e6; // 4K 展場螢幕也不超過五百萬像素
const LOWEST = 0.7; // 解析度最低降到幾倍
// 什麼時候自動切到精簡模式（畫面上少畫什麼，見 stage.js 的 slim）
const WEAK = { cores: 2, memory: 2 }; // 開場就判斷：處理器核心數、記憶體（GB）在這個數字以下，或沒有顯示卡
const SLOW = { frame: 40, times: 3 }; // 執行中判斷：解析度已經降到最低，一幀的中位數還是超過 40 毫秒，連續 3 次（每次看 28 幀）

/** 這台裝置一看就很慢嗎 */
export function weak(renderer) {
  const { hardwareConcurrency: cores = 8, deviceMemory: memory = 8 } = navigator, gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info'), name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  return cores <= WEAK.cores || memory <= WEAK.memory || /swiftshader|llvmpipe|software|basic render/i.test(name);
}

export class Pace {
  constructor(renderer, max) {
    this.r = renderer;
    this.top = max;
    this.gaps = [];
    this.lastRaf = this.lastDraw = this.good = this.bad = 0;
    this.cost = 16; // 畫一幀大約要幾毫秒
    this.drew = false;
    this.on = true;
    this.fit();
  }
  /** 解析度上限改成 top 倍 */
  limit(top) {
    this.top = Math.min(this.top, top);
    this.fit();
  }
  /** 依視窗大小決定解析度上下限；視窗改變時呼叫 */
  fit() {
    this.max = Math.min(this.top, Math.sqrt(MAX_PIXELS / (innerWidth * innerHeight)));
    this.min = Math.min(this.max, this.max > 1.4 ? 1 : LOWEST);
    this.set(Math.min(this.ratio || this.max, this.max));
  }
  /**
   * 每次 requestAnimationFrame 呼叫；回傳這一幀要不要畫。
   * busy＝鏡頭或物件正在動，idle＝多久沒人操作（毫秒），loading＝還在蓋島：畫一幀很貴的裝置就少畫幾幀，時間留給蓋島
   */
  draw(now, busy, idle, still, loading) {
    const gap = now - this.lastRaf;
    this.lastRaf = now;
    if (this.drew) this.cost += (Math.min(900, gap) - this.cost) * 0.3; // 剛畫完那一幀到下一次呼叫，就是一幀的成本
    this.drew = false;
    if (loading && idle > 400 && this.cost > 50 && now - this.lastDraw < this.cost * 4) return false;
    if (busy && this.wasBusy && gap < 400) this.watch(gap);
    this.wasBusy = busy;
    const every = busy ? 13 : still ? Infinity : idle < 12000 ? 32 : 62;
    if (now - this.lastDraw < every - 2) return false;
    this.lastDraw = now;
    return (this.drew = true);
  }
  /** 每 28 幀看一次中位數：太慢降解析度，夠快再慢慢升回來 */
  watch(gap) {
    if (!this.on || this.gaps.push(gap) < 28) return;
    const mid = this.gaps.sort((a, b) => a - b)[14];
    this.gaps.length = 0;
    if (mid > 25) {
      this.good = 0;
      if (this.ratio > this.min + 0.01) this.set(Math.max(this.min, this.ratio * (mid > 45 ? 0.7 : 0.84)));
      else if (mid > SLOW.frame && ++this.bad >= SLOW.times) this.onSlow?.();
    } else if (mid < 18 && ++this.good > 10 && this.ratio < this.max - 0.01) {
      this.good = 0;
      this.set(Math.min(this.max, this.ratio * 1.12));
    }
  }
  set(ratio) {
    this.ratio = ratio;
    this.r.setPixelRatio(ratio);
    this.changed = true;
  }
}

/** 把一長串工作切成小段（每段約 budget 毫秒），中間讓畫面和觸控先跑 */
export function work(steps, done, budget = 12) {
  const run = () => {
    const start = performance.now();
    let step;
    do step = steps.next();
    while (!step.done && performance.now() - start < budget);
    step.done ? done?.() : setTimeout(run, 4);
  };
  setTimeout(run, 0);
}
