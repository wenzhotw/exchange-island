// 單一學校的看板：先給重點（資格、語言、名額、GPA、限制、出發時間），細節往下
import { TERM, FEES, SCHOOLS } from '../data/schools.js';
import { LINKS } from '../data/links.js';
import { GROUP } from '../world/palette.js';
import { HEROES } from '../data/heroes.js';
import { esc, school, link, lang, who, terms, gpa, toefl2, limits } from './text.js';
import { ICON, hand } from './theme.js';

const OIC = 'https://oic.nccu.edu.tw/';
const NONE = '<small>未列</small>';
const LONG = 150; // 限制的文字超過這個長度，重點區只放第一句

/** 大多數學校適用的費用規定；不一樣的才在重點區提醒 */
const USUAL = (() => {
  const n = FEES.map(() => 0);
  for (const s of SCHOOLS) for (const p of s.p) n[p.fee]++;
  return n.indexOf(Math.max(...n));
})();
const parse = (p, i) => ({ ...p, i, L: lang(p.lang), W: who(p.who), T: terms(p.start), G: gpa(p.gpa, p.lang), N: toefl2(p.toefl), X: limits(p.note) });
const tag = p => `<i class="gp" style="--g:${GROUP[p.g]}">${p.g}</i>`;
/** 重點只寫總分，分項或附加條件用這顆小標提醒，點了捲到原文 */
const cond = (p, text) => `<a class="cond" href="#pg-${p.i}" data-a="more" data-v="${p.i}">${text}</a>`;

/** 語言門檻。同一組擇一（或），不同組照清單分開列（；）。新制托福是同一個考試的新計分，跟舊分數放一起 */
function needs(p) {
  const { sets, only, more } = p.L;
  if (!sets.length) return cond(p, '看清單說明');
  const extra = p.N.v ? `<small class="new">新制 ${p.N.v}</small>` : '';
  const one = x => `<span class="sc"><small>${x.t}</small><b>${x.v}</b>${x.k === 'toefl' ? extra : ''}</span>`;
  const alone = p.N.v && !p.L.items.some(x => x.k === 'toefl') ? [`<span class="sc"><small>TOEFL</small>${extra}</span>`] : []; // 只列了新制分數
  const text = [...sets.map(s => s.map(one).join('<em>或</em>')), ...alone].join('<em>；</em>');
  return `${only ? '<small class="only">僅接受</small>' : ''}${text}${more || p.N.more ? cond(p, '另有條件') : ''}`;
}
const quota = p => (p.n ? `<span class="qn"><b>${p.n}</b> 名</span>` : '<span class="qn zero nb">沒有名額</span>');
function grade(p) {
  const { v, of, more } = p.G;
  if (!v) return more ? cond(p, '看清單說明') : NONE;
  return `<span class="gr">${of ? `<b>${v}</b><small> ／ ${of}</small>` : `<small>超過 </small><b>${v}</b>`}</span>${more ? cond(p, '另有條件') : ''}`;
}

/** 只有一個方案 */
const single = p => `<div class="key"><div class="wide"><h3>語言門檻</h3><p>${needs(p)}</p></div>
  <div><h3>名額</h3><p>${quota(p)}</p></div><div><h3>GPA</h3><p>${grade(p)}</p></div></div>`;
/** 多個方案並排比較 */
function compare(s, progs) {
  const row = (title, f) => `<tr><th scope="row">${title}</th>${progs.map(p => `<td>${f(p)}</td>`).join('')}</tr>`;
  const sub = p => [p.W.when !== p.W.unit && p.W.unit, p.campus].filter(Boolean).map(x => `<small>${esc(x)}</small>`).join('');
  const head = p => `<th scope="col">${tag(p)}<span${p.W.when.length < 7 ? ' class="nb"' : ''}>${esc(p.W.when)}</span>${sub(p)}</th>`, graded = progs.some(p => p.G.v || p.G.more);
  return `<div class="cmp n${progs.length}" tabindex="0" role="region" aria-label="各方案比較"><table>
    <caption class="sr">${esc(s.zh)}的 ${progs.length} 個方案</caption>
    <thead><tr><th scope="col">出國時<br>須為</th>${progs.map(head).join('')}</tr></thead>
    <tbody>${row('語言', needs)}${row('名額', quota)}${graded ? row('GPA', grade) : ''}</tbody></table></div>`;
}

/** 備註裡的限制，提到重點區 */
function limitBox(progs) {
  const same = progs.every(p => p.X.join() === progs[0].X.join()), rows = (same ? [progs[0]] : progs).filter(p => p.X.length);
  if (!rows.length) return '';
  const text = p => {
    const all = p.X.join('；'), [head] = p.X;
    if (all.length <= LONG) return esc(all);
    return `${esc(head.slice(0, LONG))}${head.length > LONG ? '…' : ''} ${cond(p, '其他限制')}`;
  };
  const line = p => `<p>${same ? '' : `${tag(p)}<small>${p.W.unit}</small> `}${text(p)}</p>`;
  return `<div class="lim"><h3>修課與申請限制</h3>${rows.map(line).join('')}</div>`;
}
/** 費用和大多數學校不同時，直接顯示 */
function feeBox(progs) {
  const odd = [...new Set(progs.map(p => p.fee))].filter(k => k !== USUAL);
  return odd.length ? `<div class="lim"><h3>費用和其他學校不同</h3>${odd.map(k => `<p>${esc(FEES[k])}。</p>`).join('')}</div>` : '';
}

function termList(list) {
  const item = t => `<li><b>${esc(t.term)}</b><span>${t.when}</span>${t.len.length ? `<small>可去${t.len.map(esc).join('、')}</small>` : ''}</li>`;
  return `<ul class="tm">${list.map(item).join('')}</ul>`;
}

/** 清單原文與其他條件 */
function details(p, one, sameTerm, base) {
  const rows = [
    ['語言說明', p.L.more],
    ['新制托福', p.N.more || (p.N.none && '交換校還沒有提供新制標準')],
    ['成績說明', p.G.more],
    ['校區', one && p.campus],
    ['交換期程', !sameTerm && p.dur],
    ['獎學金', p.aid],
    ['備註', p.note],
    ['甄試學期', p.term !== base && `清單寫的是 ${p.term.replace('-0', '-')}`],
  ].filter(([, v]) => v);
  if (!rows.length && sameTerm) return '';
  const title = one ? '' : `<h4>${tag(p)}${p.W.unit}</h4>`, list = rows.map(([t, v]) => `<dt>${t}</dt><dd>${link(v)}</dd>`).join('');
  return `<section class="pg" id="pg-${p.i}">${title}<dl>${list}</dl>${sameTerm ? '' : termList(p.T)}</section>`;
}
function links(id) {
  const [page, site] = LINKS[id] || [], more = page ? '<p>國合處的頁面有簽約紀錄，部分學校還放了簡章可以下載。</p>' : '';
  const own = site ? `<a class="btn alt" href="${esc(site)}" target="_blank" rel="noopener">學校網站${ICON.out}</a>` : '';
  const oic = page ? `<a class="btn" href="${OIC}ContractSchool/${page}" target="_blank" rel="noopener">國合處學校頁${ICON.out}</a>` : '';
  return `<div class="lk out">${oic}${own}${more}</div>`;
}
/** 島上那棟代表建築的介紹。沒有代表建築就不放，直接進資訊 */
function building(zh) {
  const hero = HEROES[zh];
  if (!hero) return '';
  const src = hero.src ? ` <a class="out" href="${esc(hero.src)}" target="_blank" rel="noopener">資料來源</a>` : '';
  return `<div class="here"><b>${esc(hero.name)}</b><p>${esc(hero.note || '')}${src}</p></div>`;
}

/** back＝回上一層按鈕上的字；和國家一樣時（日本、韓國），手機就不重複寫國家 */
export function cardHead(s, back) {
  const p = parse(s.p[0], 0), nation = s.cEn || '', unit = p.W.lv === 'u' ? '（大學部）' : '';
  const city = esc(s.city).replace(/州(?=.)|河畔/, '$&<wbr>'); // 長地名放不下時從中間斷：維吉尼亞州／夏綠蒂鎮
  const where = s.c === s.city ? esc(s.c) : `<i${back === s.c ? ' class="twice"' : ''}>${esc(s.c)}・</i>${city}`;
  const only = `<p class="for">${tag(p)}<span>出國時須為<b>${esc(p.W.when)}</b>${unit}</span></p>`;
  return `<h2 tabindex="-1"${s.zh.length > 12 ? ' class="xl"' : ''}>${hand(s.zh)}</h2>
    <p class="en" lang="en">${esc(s.en)}</p>
    <p class="where"><b>${where}</b><span lang="en">${esc(s.cityEn && s.cityEn !== nation ? `${s.cityEn}, ${nation}` : nation)}</span></p>${s.p.length === 1 ? only : ''}`;
}
export function cardBody(s) {
  const progs = s.p.map(parse), one = progs.length === 1, [first] = progs, [year, half] = TERM.split('-');
  const sameTerm = progs.every(p => p.start === first.start && p.dur === first.dur);
  const dur = `<p class="dur">交換 ${esc(first.dur.replace('一年', '1年'))}</p>`;
  const when = sameTerm ? `<section class="wave go"><h3 class="hh">什麼時候出發</h3>${dur}${termList(first.T)}</section>` : '';
  const more = progs.map(p => details(p, one, sameTerm, `${year}-0${half}`)).join('');
  const fees = [...new Set(s.p.map(p => p.fee))].map(k => `<p>${esc(FEES[k])}。</p>`).join('');
  const side = limitBox(progs) + feeBox(progs) + building(s.zh); // 重點永遠排第一，寬的看板分兩欄
  return `<div class="facts n${progs.length}"><div>${one ? single(first) : compare(s, progs)}</div>${side && `<div>${side}</div>`}</div>${when}
    ${more ? `<h3 class="hh" id="more">清單上的完整說明</h3>${more}` : ''}
    <section class="wave end"><h3 class="hh">申請之前</h3>
    <p class="warn"><b>通過甄試不等於交換校錄取。</b>甄試取得的是政大的推薦及提名資格；語言成績是最低門檻，不保證入學。
      <button data-a="home">看申請提醒</button></p>
    ${links(s.id)}
    <details class="fee"><summary>費用怎麼算</summary>${fees}</details>
    <p class="src">資料來自國合處 ${TERM} 交換甄試學校清單，名額與條件會變動，申請前請看<a href="${OIC}" target="_blank" rel="noopener">國合處</a>最新公告。</p></section>`;
}
/** 手機的上一站、下一站：放在校名旁邊，不佔看板底部 */
export const cardStep = (prev, next) => `<div class="step"><button type="button" data-a="${prev.id}" aria-label="上一站：${esc(prev.zh)}">${ICON.back}</button>
  <button type="button" data-a="${next.id}" aria-label="下一站：${esc(next.zh)}">${ICON.next}</button></div>`;
/** 大畫面的上一站、下一站。校名完整顯示，太長就縮小字、分兩三行 */
export function cardNav(prev, next) {
  const name = s => `<span${s.zh.length > 9 ? ' class="long"' : ''}>${school(s.zh)}</span>`;
  return `<div class="nav"><button type="button" data-a="${prev.id}" aria-label="上一站：${esc(prev.zh)}">${ICON.back}${name(prev)}</button>
    <button type="button" data-a="${next.id}" aria-label="下一站：${esc(next.zh)}">${name(next)}${ICON.next}</button></div>`;
}
