// 政大母島的歡迎看板：這是什麼、怎麼看、圓盤顏色、申請提醒、資料來源
import { TERM } from '../data/schools.js';
import { NOTICES, LIST_DATE, CONTACT } from '../data/notes.js';
import { GROUP } from '../world/palette.js';
import { ISLE, hand } from './theme.js';
import { offmap } from './list.js';

export const welcomeHead = () => `<div class="ti"><h2 tabindex="-1">${hand('歡迎來到交換島')}</h2><p class="en" lang="en">NCCU Partner Schools</p></div>`;

export function welcomeBody(regions, schools) {
  const places = new Set(schools.map(s => s.c)).size, quota = schools.reduce((n, s) => n + s.p.reduce((a, p) => a + p.n, 0), 0);
  const stat = (n, t) => `<div><b>${n}</b><span>${t}</span></div>`, live = Object.values(regions).filter(r => r.n);
  const dots = Object.entries(GROUP).map(([g, c]) => `<li><i style="--g:${c}"></i>${g}</li>`).join('');
  const isles = live.map(r => `<button data-a="r:${r.k}" style="--c:${ISLE[r.k]}">${r.zh}<small>${r.n}</small></button>`).join('');
  return `<p class="lead">政大的姐妹校，都站在自己真正的城市裡。每座島的形狀，就是那個地方的形狀。</p>
    <div class="stats">${stat(schools.length, '所學校')}${stat(places, '個國家與地區')}${stat(quota, '個名額')}</div>
    <h3 class="hh">怎麼看</h3>
    <ol class="how"><li>點一座島，看那裡有哪些學校。</li><li>點一棟建築，看語言門檻、名額和出發時間。</li>
      <li>已經有語言成績？<button data-a="find">用找學校篩選</button></li></ol>
    <h3 class="hh">圓盤的顏色是甄試組別</h3>
    <ul class="legend">${dots}</ul>
    <p class="hint">一所學校有兩個以上的組別時，圓盤用清單上的第一個，看板會列出全部。</p>
    <h3 class="hh">去哪座島</h3><div class="isles">${isles}</div>
    <h3 class="hh">申請提醒</h3>
    <dl class="notice">${NOTICES.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>
    ${offmap()}
    <p class="src">資料來自政大國合處 ${TERM} 交換甄試學校清單，清單標示的更新截止日是 ${LIST_DATE}。名額與條件每期不同，請以國合處最新公告為準。
      有問題請寫信到 ${CONTACT}。島的輪廓取自 Natural Earth。</p>`;
}
