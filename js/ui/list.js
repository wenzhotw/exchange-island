// 學校清單：某座島的，或全部（找學校）
import { GROUP } from '../world/palette.js';
import { OFFMAP } from '../data/schools.js';
import { esc, link, short, who, terms, EXAMS } from './text.js';
import { ISLE, ICON, hand } from './theme.js';

const chip = (act, value, text, on, color) => {
  const dot = color ? `<i style="--g:${color}"></i>` : '', style = color ? ` style="--g:${color}"` : '';
  return `<button type="button" class="chip" data-a="${act}" data-v="${value}" aria-pressed="${on}"${style}>${dot}${text}</button>`;
};
const option = (value, text, on) => `<option value="${value}"${on ? ' selected' : ''}>${text}</option>`;
const place = (s, brief) => (s.c === s.city || brief ? s.city : `${s.c}・${s.city}`);

/** 看板標題列與空的內容區 */
export function listHead(r, q) {
  const hint = r ? `在這座島的 ${r.n} 所學校裡找` : '校名、簡稱、城市或國家';
  return `<h2 tabindex="-1">${hand(r ? r.zh : '找學校')}</h2>
    <p class="en" lang="en">${r ? r.en : 'Partner Schools'}</p>
    <form class="q" role="search">${ICON.find}<input id="q" type="search" enterkeyhint="search" autocomplete="off"
      placeholder="${hint}" aria-label="找學校：校名、簡稱、城市或國家" value="${esc(q)}"></form>`;
}
export const listBody = open => `<details class="ft"${open ? ' open' : ''}><summary>篩選<small>身分、組別、語言成績</small><b></b></summary><div class="fs"></div></details>
  <p class="num" role="status"></p><div class="rs"></div>`;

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
    groups.length > 1 ? row('組別', '甄試組別', groups.map(g => chip('g', g, g, f.g.has(g), GROUP[g])).join('')) : '',
    row('我有', '我的語言成績', mine),
    exam ? '<p class="hint">只比對總分或級數；分項成績、其他考試請看各校說明。</p>' : '',
  ].join('');
}

/** 一所學校一列：校名、地點、門檻、名額 */
function item(s, finder, brief) {
  const progs = finder.programs(s), n = progs.reduce((a, p) => a + p.n, 0);
  const dots = [...new Set(progs.map(p => p.g))].map(g => `<i style="--g:${GROUP[g]}"></i>`).join('');
  const needs = [...new Set(progs.map(p => short(p.lang)))].map(x => `<span>${esc(x)}</span>`).join('、');
  return `<li><button data-a="${s.id}"><span class="dots">${dots}</span>
    <span class="nm">${esc(s.zh)}<small>${esc(place(s, brief))}</small><small class="th">${needs}</small></span>
    <span class="n${n ? '' : ' zero'}">${n ? `<b>${n}</b> 名` : '沒有名額'}</span></button></li>`;
}
const items = (list, finder) => {
  const brief = list.length > 1 && list.every(s => s.c === list[0].c);
  return `<ul class="ls">${list.map(s => item(s, finder, brief)).join('')}</ul>`;
};
export function results(list, finder, regions, grouped) {
  if (!list.length) return '<p class="none">沒有符合的學校。換個關鍵字，或放寬篩選條件。</p>';
  if (!grouped) return items(list, finder);
  const parts = Object.values(regions).map(r => {
    const own = list.filter(s => s.r === r.k);
    return own.length ? `<h3><i style="--g:${ISLE[r.k]}"></i>${r.zh}<small>${own.length} 所</small></h3>${items(own, finder)}` : '';
  });
  return parts.join('') + offmap();
}
export const count = (n, on) => {
  const clear = on ? '<button data-a="clear" type="button">清除條件</button>' : '';
  return `<span>${on ? `符合的學校 ${n} 所` : `共 ${n} 所學校`}</span>${clear}`;
};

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
