// 交換島：進入點。先讓看板和搜尋能用，3D 舞台另外載入。畫面和看板都跟著網址走，上一頁可用。
//   #japan 島　#japan-11 學校　#list 找學校　#home 歡迎看板
import { REGIONS } from './data/geo.js';
import { SCHOOLS } from './data/schools.js';
import { UI } from './ui/ui.js';
import { Sketch } from './ui/sketch.js';
import { Tour } from './app/tour.js';

const query = new URLSearchParams(location.search), SHOT = query.has('shot');
const still = query.has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const byId = Object.fromEntries(SCHOOLS.map(s => [s.id, s])), regions = Object.fromEntries(REGIONS.map(r => [r.k, r]));
const state = { region: null, school: null, list: false, cont: 'asia' };
let stage = null, textOnly = false;
/** 精簡模式：?lite 一律開、?lite=0 一律不開，沒寫就看裝置（見 app/pace.js） */
const lite = query.has('lite') ? query.get('lite') !== '0' : null;
if (SHOT || still) document.body.classList.add('still');

const ui = new UI({ regions, schools: SCHOOLS, go, onCont: setCont, onPoint: id => stage?.point(id), onSheet: () => stage?.refit(), kiosk: query.has('kiosk') });
const sketch = new Sketch(document.getElementById('sketch'), regions);
/** 第一次進站、直接看全景：從母島拉遠 */
const opening = !SHOT && !still && !location.hash && !visited();

const depth = s => (s.school ? 2 : s.region || s.list ? 1 : 0);
/** 換畫面。region＝島，id＝學校；都不給就是全景。push：true 記上一頁、'replace' 只改網址、false 不動網址 */
function go(region, id = null, instant = still, { list = false, push = true } = {}) {
  if (region === 'list') [region, list] = [null, true];
  else if (region && !regions[region]) region = null;
  if (textOnly && !region && !id) list = true; // 文字版沒有地圖可看，停在清單
  const prev = { ...state };
  Object.assign(state, { region, school: id, list: list && !id });
  if (region) ui.cont((state.cont = ui.contOf(region) || state.cont)); // 退回全景時，下面的洲要跟著
  if (push) address(prev, push === 'replace');
  ui.show(state);
  if (stage) stage.go(prev, instant);
  else if (!textOnly) sketch.draw(state, ui, opening);
}
/** 把目前畫面寫進網址。往下一層才新增上一頁紀錄 */
function address(prev, quiet) {
  const hash = '#' + (state.school || (state.list ? 'list' : state.region) || '');
  if (location.hash === hash || (!location.hash && hash === '#')) return;
  const url = hash === '#' ? location.pathname + location.search : hash;
  history[!quiet && depth(state) !== depth(prev) ? 'pushState' : 'replaceState'](null, '', url);
}
function route(instant) {
  const h = decodeURIComponent(location.hash.slice(1)), o = { push: false };
  if (byId[h]) go(byId[h].r, h, instant, o);
  else go(h === 'list' ? null : h || null, null, instant, { ...o, list: h === 'list' });
}
addEventListener('popstate', () => route(still));
addEventListener('resize', () => {
  if (stage) return; // 3D 好了之後由舞台自己處理
  ui.resize();
  sketch.draw(state, ui, opening);
});
/** 直式畫面換洲 */
function setCont(cont, instant = still) {
  state.cont = cont;
  ui.cont(cont);
  if (state.region || state.list) go(null, null, instant);
  else if (stage) stage.home(instant);
  else sketch.draw(state, ui);
}

/** 沒有 WebGL 就只給文字版清單，資訊一樣完整 */
function text() {
  textOnly = true;
  stage = null;
  sketch.remove();
  document.body.classList.add('nogl');
  ui.plain();
  route(true);
  ui.ready();
  window.__ready = true;
}
function hasWebGL() {
  try {
    return !query.has('text') && !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}
/** 這次開瀏覽器有沒有來過。有些環境不給用 sessionStorage，就當作來過 */
function visited() {
  try {
    const seen = sessionStorage.getItem('seen');
    sessionStorage.setItem('seen', 1);
    return !!seen;
  } catch {
    return true;
  }
}
/** ?kiosk：閒置一陣子後自動巡島，每一所學校都會走到 */
function kiosk() {
  if (!query.has('kiosk') || still) return;
  const isles = REGIONS.filter(r => r.n).map(r => ({ region: r.k, schools: ui.route(r.k).map(s => s.id) }));
  const tour = new Tour({
    go: (r, id) => go(r, id, false, { push: 'replace' }),
    onChange: on => ui.touring(on, () => tour.stop()),
    isles,
    wait: +query.get('kiosk') || 60,
  });
}

route(true);
if (!hasWebGL()) text();
else {
  import('./app/stage.js')
    .then(m => {
      const canvas = document.getElementById('scene'), onReady = () => sketch.remove();
      stage = m.makeStage({ canvas, regions, schools: SCHOOLS, byId, state, go, setCont, ui, SHOT, still, lite, opening, onReady });
      kiosk();
    })
    .catch(e => {
      console.error(e);
      text();
    });
}
