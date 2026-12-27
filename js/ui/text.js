// 把清單上的原文整理成看得懂的短句。原文有額外條件時一律保留原文，不替學校改寫。
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * 長校名換行時照詞意斷，才不會把「大學」拆成兩行。WORDS 是不拆開的詞，要排在它包含的短詞前面；
 * 「大學、學院、分校」跟著前一個詞。清單裡沒有的新校名照字切，至少不會拆開這幾個字尾。
 */
const WORDS =
  '越南|河內|胡志明市|峴港|菲律賓|迪里曼|馬來西亞|秋田|加州|沙加緬度|溪口|柏克萊|布蘭奇沃特|印第安那|布魯明頓|喬治|華盛頓|艾略特|南卡羅來納|英屬|哥倫比亞|' +
  '佛羅里達|紐約|水牛城|秘魯|羅馬|蒙特瑞|瓜達拉哈拉|魯汶|巴黎|格勒諾柏|阿爾卑斯|里昂|漢斯|克姆斯|蘇黎士|杜伊斯堡|埃森|法蘭克福|奧德河畔|新烏爾姆|哈爾姆斯塔德|' +
  '亞當|密茨凱維奇|馬德里|卡洛斯三世|巴塞隆納|卡洛|卡坦尼奧|國家|國立|州立|國際事務|國際|所屬|人文與|社會科學|外國語|經濟|教養|發展|管理|天主教|技術|研究|自治|自由|' +
  '法語|高等|商業|師範|東方|語言|文化|應用科學|應用科技|金融與管理|歐洲';
const word = new RegExp(`${WORDS}|大學|學院|學校|分校|[A-Za-z0-9.]+|[^]`, 'gu');
/** 校名切成不拆開的詞。一個詞最多七個字，最窄的手機才放得下 */
export function phrases(zh) {
  if (zh.length < 8) return [zh];
  return zh.match(word).reduce((out, w) => {
    const last = out[out.length - 1] || '';
    if (last === '－' || (last && /^(大學|學院|學校|分校|[-‧])$/.test(w) && last.length + w.length < 8)) out[out.length - 1] += w;
    else out.push(w);
    return out;
  }, []);
}
export const school = zh => phrases(zh).map(w => `<span class="nb">${esc(w)}</span>`).join('');
/** 網址變成連結，太長的只顯示前面 */
export const link = s =>
  esc(s).replace(/https?:\/\/[^\s<；，。）)]+/g, u => {
    const short = u.replace(/^https?:\/\//, '');
    return `<a href="${u}" target="_blank" rel="noopener">${short.length > 40 ? short.slice(0, 38) + '…' : short}</a>`;
  });

// ───────── 語言
const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const least = (need, mine) => mine >= need;
/** 語言考試。ok(需要的, 我有的)：成績夠不夠 */
export const EXAMS = {
  toefl: { t: 'TOEFL iBT', lv: [60, 72, 80, 83, 90, 100], ok: least },
  ielts: { t: 'IELTS', lv: [5, 5.5, 6, 6.5, 7], ok: least },
  jlpt: { t: '日檢', lv: ['N5', 'N4', 'N3', 'N2', 'N1'], ok: (need, mine) => mine[1] <= need[1] },
  topik: { t: '韓語檢定', lv: ['2 級', '3 級', '4 級', '5 級', '6 級'], ok: (need, mine) => parseInt(mine) >= parseInt(need) },
  de: { t: '德語檢定', lv: CEFR, ok: least },
  fr: { t: '法語檢定', lv: CEFR, ok: least },
  es: { t: '西語檢定', lv: CEFR, ok: least },
  vi: { t: '越語檢定', lv: CEFR, ok: least },
  tr: { t: '土語檢定', lv: CEFR, ok: least },
};
const EXAM_OF = { 韓: 'topik', 德: 'de', 法: 'fr', 西: 'es', 越: 'vi', 土: 'tr' };
const PLAIN_ENGLISH = /^TOEFL(\s*iBT)?\s*\d+\s*或*\s*(或\s*)?IELTS\s*[\d.]+$/i;
const PLAIN_OTHER = /^(日檢N\d|.語檢定([ABC]\d|\d)級以上之?證明|TOEFL iBT \d+)$/;

/** 括號外的「；」：前後各寫了一種考試時，清單是分開列的兩項，不是二選一 */
const PARTS = /[；;](?![^（(]*[）)])/;
/** 有些列把 GPA 寫在語言欄裡 */
const GPA_IN_LANG = /[；;,，\s]*((?:Minimum Cumulative )?GPA.*)$/i;
/**
 * 語言門檻 → { sets, items, only, more }
 * sets：[[{k,t,v}…]…]，同一組裡擇一、不同組分開列；items：全部攤平；only：只收這一種考試；more：原文還有別的條件時的全文
 */
export function lang(raw) {
  const text = raw.replace(GPA_IN_LANG, '').trim(), sets = text.split(PARTS).map(exams).filter(s => s.length);
  const plain = PLAIN_ENGLISH.test(text.replace(/\n/g, '')) || PLAIN_OTHER.test(text);
  return { sets, items: sets.flat(), only: /^僅接受/.test(text), more: plain ? '' : raw.trim() };
}
function exams(raw) {
  const items = [], toefl = raw.match(/TOEFL(\s*iBT)?\s*(\d{2,3})/i), ielts = raw.match(/IELTS(?:\s*Academic)?\s*(\d(?:\.\d)?)/i);
  const jlpt = raw.match(/日檢\s*(N\d)/), other = raw.match(/(韓|越|德|法|西|土)語檢定\s*([ABC][12]|\d)/);
  if (toefl) items.push({ k: 'toefl', t: toefl[1] ? 'TOEFL iBT' : 'TOEFL', v: +toefl[2] });
  if (ielts) items.push({ k: 'ielts', t: 'IELTS', v: +ielts[1] });
  if (jlpt) items.push({ k: 'jlpt', t: '日檢', v: jlpt[1] });
  if (other) items.push({ k: EXAM_OF[other[1]], t: `${other[1]}語檢定`, v: other[2].length === 1 ? `${other[2]} 級` : other[2] });
  return items;
}
/** 清單列用的短寫 */
export function short(raw) {
  const { sets } = lang(raw), one = i => `${i.t.replace(' iBT', '').replace('語檢定', '檢')} ${i.v}`;
  return sets.map(s => s.map(one).join(' 或 ')).join('；') || '見備註';
}
/** 新制托福（115 年 1 月 21 日起的計分）→ { v:分數, more:分項等條件的原文, none:交換校沒有提供 } */
export function toefl2(raw) {
  if (!raw) return { v: '', more: '', none: false };
  if (/^交換校尚?未提供/.test(raw)) return { v: '', more: '', none: true };
  const m = raw.match(/^(?:Min\. of|Overall score:)?\s*(\d(?:\.\d)?)/);
  return { v: m ? m[1] : '', more: /^\d(\.\d)?$/.test(raw) ? '' : raw, none: false };
}

// ───────── 資格、期程、成績
/** 清單的「錄取生交換出國時資格」→ { lv:'u'|'g', unit:大學部或研究所, when:出國時須為… } */
export function who(raw) {
  const s = raw.replace(/\s/g, '').replace('(', '（').replace(')', '）');
  const grad = /碩士|^研究所/.test(s) && !/不含研究所/.test(s);
  if (grad) return { lv: 'g', unit: '研究所', when: s };
  return { lv: 'u', unit: '大學部', when: s.replace('不含研究所', '').replace('&', '、') };
}
/** 出發學期 → [{ term:'116-1', when:'2027 秋季', len:['一年','一學期'] }] */
export function terms(raw) {
  const out = new Map();
  for (const line of raw.split('\n').map(l => l.trim()).filter(Boolean)) {
    const m = line.match(/^(\d+)\.0?(\d)\s*[（(](.*?)[）)]$/);
    if (!m) {
      out.set(line, { term: line, when: '', len: [] });
      continue;
    }
    const key = `${m[1]}-${m[2]}`, year = +m[1] + 1911; // 116 學年第 1 學期＝2027 年秋季
    if (!out.has(key)) out.set(key, { term: key, when: m[2] === '1' ? `${year} 秋季` : `${year + 1} 春季`, len: [] });
    out.get(key).len.push(m[3]);
  }
  return [...out.values()];
}
/** GPA 3 /4 → { v:'3', of:'4', more:其餘條件 }。成績欄空白時，看語言欄裡有沒有寫 */
export function gpa(raw, langRaw = '') {
  const text = raw || langRaw.match(GPA_IN_LANG)?.[1] || '', m = text.match(/^GPA\s*([\d.]+)\s*\/\s*([\d.]+)/i), over = text.match(/GPA must be over (\d+%)/i);
  if (m) return { v: m[1], of: m[2], more: text.slice(m[0].length).trim() };
  return { v: over ? over[1] : '', of: '', more: text };
}

// ───────── 備註裡的限制
const LIMIT = /^僅|^限|^不得|^不可|^不受理|僅可|僅限|不得修|不可修|不受理|不開放|僅開放|已停止|限女性|Only |only (open|available)|cannot take/;
/** 從備註挑出「只能修什麼、誰不能申請」的句子，照原文 */
export function limits(note) {
  const parts = note.split(/\n|；|(?<=。)(?=[^）)])/).map(s => s.replace(/^\s*\d+\s*\.+\s*/, '').trim());
  return parts.filter(s => s.length > 1 && LIMIT.test(s)).map(s => s.replace(/[；;。]$/, ''));
}
