// 學校清單：某座島的，或全部（找學校）
import { GROUP } from '../world/palette.js';
import { OFFMAP } from '../data/schools.js';
import { esc, school, link, short, who, terms, EXAMS } from './text.js';
import { ISLE, ICON, hand } from './theme.js';

const chip = (act, value, text, on, color) => {
  const dot = color ? `<i style="--g:${color}"></i>` : '', style = color ? ` style="--g:${color}"` : '';
  return `<button type="button" class="chip" data-a="${act}" data-v="${value}" aria-pressed="${on}"${style}>${dot}${text}</button>`;
};
const option = (value, text, on) => `<option value="${value}"${on ? ' selected' : ''}>${text}</option>`;

/** 看板標題：名稱、校數，搜尋和篩選並排一列 */
export function listHead(r, q) {
  const hint = r ? '找這座島上的學校' : '校名、簡稱、城市或國家';
  return `<div class="ti"><h2 tabindex="-1">${hand(r ? r.zh : '找學校')}</h2>${r ? `<p class="en" lang="en">${r.en}</p>` : ''}<p class="cnt" role="status"></p></div>
    <form class="q" role="search"><label>${ICON.find}<input id="q" type="search" enterkeyhint="search" autocomplete="off"
      placeholder="${hint}" aria-label="找學校：校名、簡稱、城市或國家" value="${esc(q)}"><button type="button" class="cl" data-a="wipe" aria-label="清除關鍵字" hidden>${ICON.x}</button></label>
      <button type="button" class="fb" data-a="filter" aria-expanded="false" aria-controls="ft">${ICON.filter}<span>篩選</span><b></b></button></form>`;
}
export const listBody = `<div id="ft" hidden><div class="fs"></div><button type="button" class="btn done" data-a="filter"></button></div>
  <p class="picked" hidden></p><div class="rs"></div>`;
/** 已經選了哪些條件：收起篩選之後還看得到，點一下就拿掉 */
export function chosen(f) {
  const off = (act, value, text, color) => {
    const tint = color ? ` style="--g:${color}"` : '', dot = color ? '<i></i>' : '';
    return `<button type="button" class="chip" data-a="${act}" data-v="${value}" aria-label="拿掉條件：${text}"${tint}>${dot}${text}${ICON.x}</button>`;
  };
  return [
    f.lv && off('lv', f.lv, f.lv === 'u' ? '大學部' : '研究所'),
    ...[...f.g].map(g => off('g', g, g, GROUP[g])),
    f.ex && f.sc && off('exam', '', `${EXAMS[f.ex].t} ${f.sc}`),
    '<button type="button" class="wipe" data-a="clear">全部清除</button>',
  ].filter(Boolean).join('');
}

/** 篩選條件 */
export function filters(f, pool) {
  const groups = Object.keys(GROUP).filter(g => pool.some(s => s.p.some(p => p.g === g))), exam = EXAMS[f.ex];
  const row = (label, title, html) => `<div role="group" aria-label="${title}"><span>${label}</span><div>${html}</div></div>`;
  const who = chip('lv', 'u', '大學部', f.lv === 'u') + chip('lv', 'g', '研究所', f.lv === 'g');
  const exams = option('', '選語言考試', !f.ex) + Object.entries(EXAMS).map(([k, e]) => option(k, e.t, f.ex === k)).join('');
  const scores = exam ? option('', '選成績', !f.sc) + exam.lv.map(v => option(v, v, String(v) === f.sc)).join('') : '';
  const mine = `<select name="ex" aria-label="語言考試">${exams}</select>${exam ? `<select name="sc" aria-label="我的成績">${scores}</select>` : ''}`;
  return [
    row('出國時', '出國時的身分', who),
    groups.length > 1 ? row('組別', '甄試組別', groups.map(g => chip('g', g, g.slice(0, -1), f.g.has(g), GROUP[g])).join('')) : '',
    row('我有', '我的語言成績', mine),
    exam ? '<p class="hint">只比對總分或級數；分項成績、其他考試請看各校說明。</p>' : '',
  ].join('');
}

/** 一所學校一列：甄試組別、校名、地點、門檻、名額。where＝地點要寫多細 */
function item(s, finder, where) {
  const progs = finder.programs(s), n = progs.reduce((a, p) => a + p.n, 0), groups = [...new Set(progs.map(p => p.g))];
  const tags = groups.map(g => `<i style="--g:${GROUP[g]}" title="${g}">${g[0]}</i>`).join('');
  const needs = [...new Set(progs.map(p => short(p.lang)))].map(x => `<span>${esc(x)}</span>`).join('、');
  return `<li><button type="button" data-a="${s.id}"><span class="gs" aria-hidden="true">${tags}</span><span class="sr">${groups.join('、')}</span>
    <span class="nm">${school(s.zh)} <small class="nb">${esc(where(s))}</small><small class="th">${needs}</small></span>
    ${n ? `<span class="n"><b>${n}</b><small>名額</small></span>` : '<span class="n zero">沒有<br>名額</span>'}</button></li>`;
}
const items = (list, finder, where) => `<ul class="ls">${list.map(s => item(s, finder, where)).join('')}</ul>`;
const cities = s => s.city, full = s => (s.c === s.city ? s.city : `${s.c}・${s.city}`);
/** 依某個欄位分組，組的順序照第一次出現 */
const split = (list, key) => {
  const out = new Map();
  for (const s of list) out.set(key(s), [...(out.get(key(s)) || []), s]);
  return [...out];
};
const head = (text, n, color = '') => `<h3>${color && `<i style="--g:${color}"></i>`}${text}<small>${n} 所</small></h3>`;
/** 一座島裡有好幾個國家就照國家分，只有一個就直接列 */
function nations(list, finder) {
  const parts = split(list, s => s.c);
  return parts.length < 2 ? items(list, finder, cities) : parts.map(([c, own]) => head(esc(c), own.length) + items(own, finder, cities)).join('');
}
/** flat＝有打關鍵字，最像的排前面，不分組；region＝只看這座島 */
export function results(list, finder, regions, { flat, region }) {
  if (!list.length) return '<div class="none"><p>沒有符合的學校。<br>換個關鍵字，或放寬篩選條件。</p><button type="button" class="btn" data-a="clear">清除條件，重新找</button></div>';
  if (flat) return items(list, finder, full);
  if (region) return nations(list, finder);
  const parts = Object.values(regions).map(r => {
    const own = split(list.filter(s => s.r === r.k), s => s.c).flatMap(([, l]) => l); // 同一國的排在一起
    return own.length ? head(r.zh, own.length, ISLE[r.k]) + items(own, finder, own.every(s => s.c === own[0].c) ? cities : full) : '';
  });
  return parts.join('') + offmap();
}

/** 清單裡有、但不是單一學校的方案（UMAP），放在清單尾端 */
export function offmap() {
  const one = s => {
    const quota = s.p.map(p => `${who(p.who).when} ${p.n} 名`).join('、'), [p] = s.p;
    const when = terms(p.start).map(t => `${t.term}（${t.when}）`).join('、');
    return `<p><b>${esc(s.zh)}</b> <span lang="en">${esc(s.en)}</span></p>
      <p>${p.g}，出國時須為${esc(quota)}。語言門檻 ${esc(p.lang)}。${when}出發，交換 ${esc(p.dur)}。</p><p>${link(p.note)}</p>`;
  };
  return `<section class="umap"><h3>不在島上的方案</h3><p>不是單一學校，所以沒有放在地圖上。</p>${OFFMAP.map(one).join('')}</section>`;
}
