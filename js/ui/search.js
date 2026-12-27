// 搜尋與篩選：中文、英文、國家、城市、簡稱都找得到
import { EXAMS, lang, who } from './text.js';

// 國家的其他叫法。正式的英文國名在資料的 cEn
const COUNTRY = {
  日本: 'jp', 韓國: 'korea kr 南韓', 香港: 'hk', 印度尼西亞: '印尼', 馬來西亞: '大馬', 新加坡: 'sg 星國', 美國: 'usa us united states of america', 秘魯: '祕魯',
  英國: 'uk england scotland wales britain', 荷蘭: 'holland', 捷克: 'czech republic', 土耳其: 'turkey turkiye', 義大利: '意大利',
};
// 常用簡稱與別名（英文縮寫多半能由校名自動取首字母，這裡只補取不出來的）
const ALIAS = {
  北海道大學: '北大 hokudai', 秋田國際教養大學: 'aiu 國際教養大學', 東北大學: 'tohokudai', 筑波大學: 'tsukuba', 日本大學: '日大', 國際基督教大學: 'icu', 東京外國語大學: 'tufs 東外大', 青山學院大學: 'agu 青學',
  慶應義塾大學: '慶應 keio 庆应', 橫濱國立大學: 'ynu', 名古屋大學: '名大', 關西學院大學: 'kgu 關學', 立命館亞太大學: 'apu', 韓國外國語大學: 'hufs 韓外大', 慶熙大學: 'khu', 漢陽大學: 'hyu', 延世大學: 'yonsei',
  梨花女子大學: '梨大 ewha', 西江大學: 'sogang', 淑明女子大學: '淑大', 首爾大學: 'snu 首爾國立大學', 中央大學: 'cau', 韓國天主教大學: 'cuk', 慶北大學: 'knu', 全北大學: 'jbnu', 香港教育大學: 'eduhk 教大',
  香港城市大學: 'cityu 城大', 香港浸會大學: 'hkbu 浸大', 香港科技大學: 'hkust 科大', 香港中文大學: 'cuhk 中大', 國立印尼大學: 'ui', 建國比娜大學: 'binus', 國立日惹大學: 'ugm 加札馬達', 國立法政大學: 'tu 泰國法政',
  國立發展管理學院: 'nida', 朱拉隆功大學: 'chula cu 朱大', 農業大學: 'ku', 馬來亞大學: 'um', 馬來西亞國立大學: 'ukm', 拉曼大學: 'utar', 新加坡管理大學: 'smu', 新加坡國立大學: 'nus 國大', 金德爾全球大學: 'jgu',
  雅典耀大學: 'admu', 德拉薩大學: 'dlsu', 國立菲律賓大學迪里曼分校: 'upd up diliman', 越南河內國家大學所屬人文與社會科學大學: 'ussh vnu', 越南河內國立大學所屬經濟大學: 'ueb vnu',
  越南河內國家大學所屬外國語大學: 'ulis vnu', 胡志明巿國家大學所屬人文與社會科學大學: 'ussh vnu-hcm 胡志明市國家大學', 峴港大學所屬經濟大學: 'due 岘港', 英屬哥倫比亞大學: 'ubc 卑詩大學', 蒙特婁大學: 'udem 蒙特利爾',
  蒙特婁商學院: 'hec 蒙特利爾', 西蒙菲莎大學: 'sfu', 康乃狄克大學: 'uconn 康涅狄格', 密西西比大學: 'ole miss', 喬治華盛頓大學: 'gwu gw', 喬治華盛頓大學艾略特國際事務學院: 'gwu gw elliott',
  佛羅里達州立大學: 'fsu', 聖地牙哥大學: 'usd', 維吉尼亞大學: 'uva', 加州州立大學沙加緬度分校: 'csus sac state', 加州州立大學溪口分校: 'csuc chico state',
  加州大學柏克萊分校: 'ucb uc berkeley cal 伯克利', 印第安那大學布魯明頓分校: 'iu iub', 紐約州立大學水牛城分校: 'suny buffalo ub', '南卡羅來納大學－哥倫比亞': 'usc',
  蒙特瑞技術研究學院: 'itesm tec de monterrey', 瓜達拉哈拉自治大學: 'uag', 瓜達拉哈拉大學: 'udg', 秘魯羅馬天主教大學: 'pucp', 發展大學: 'udd', 法語天主教魯汶大學: 'ucl uclouvain 魯汶',
  根特大學: 'ugent', 巴黎政治大學: 'sciences po 巴黎政治學院', 艾克斯馬賽大學: 'amu', 巴黎高等商業學校: 'isc', 里昂高等師範學院: 'ens', 東方語言文化學院: 'inalco', 格勒諾柏阿爾卑斯大學: 'uga',
  倫敦大學學院: 'ucl', 蘭開夏大學: 'uclan', 卡地夫大學: '卡迪夫', 鹿特丹大學: 'eur 伊拉斯姆斯', 萊登大學: '萊頓大學', 柏林自由大學: 'fu fu berlin', 柏林洪堡大學: 'hu hu berlin',
  蘇黎士應用科學大學: 'zhaw 蘇黎世', 巴賽爾大學: '巴塞爾', 曼漢姆大學: '曼海姆', 維爾茨堡大學: '符茲堡 würzburg', 哥廷根大學: 'göttingen', 奧德河畔法蘭克福歐洲大學: 'viadrina', 新烏爾姆應用科技大學: 'hnu',
  維也納大學: 'wien', 南丹麥大學: 'sdu', 維陶瑪納大學: 'vmu', 亞捷隆大學: '雅捷隆 krakow', 亞當密茨凱維奇大學: 'amu', 查理士大學: 'cuni 布拉格查理大學', 馬薩里克大學: 'muni', 居里夫人大學: 'umcs',
  科曲大學: 'koç', 海峽大學: 'boğaziçi 博斯普魯斯', 薩班哲大學: 'sabancı', 馬德里卡洛斯三世大學: 'uc3m', 巴塞隆納自治大學: 'uab', 拉曼魯爾大學: 'url esade iqs', '卡洛‧卡坦尼奧自由大學': 'liuc',
  羅馬國際社會科學自由大學: 'luiss',
};
const norm = s =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/臺/g, '台')
    .replace(/巿/g, '市')
    .replace(/['’.,‧・()（）-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const NICK = Object.fromEntries(Object.entries(ALIAS).map(([k, v]) => [norm(k), v]));
/** 英文校名的首字母縮寫：大寫字開頭的一組、去掉 the 的一組 */
function initials(en) {
  const words = en.replace(/\(.*?\)/g, '').split(/[\s,;/-]+/).filter(Boolean), first = list => list.map(w => w[0]).join('');
  return `${first(words.filter(w => /^[A-Z]/.test(w)))} ${first(words.filter(w => !/^the$/i.test(w)))}`;
}
const COMMON = /^(university|of|the|and|college|state|national)$/;
const HAN = /[\u4e00-\u9fff]/;

export class Finder {
  constructor(schools) {
    this.all = schools;
    this.clear();
    this.index = new Map(schools.map(s => [s.id, this.entry(s)]));
  }
  entry(s) {
    const progs = s.p.map(p => ({ g: p.g, lv: who(p.who).lv, items: lang(p.lang).items }));
    const alias = ` ${norm(`${NICK[norm(s.zh)] || ''} ${initials(s.en)}`)} `, place = norm(`${s.c} ${s.city} ${s.cEn || ''} ${s.cityEn || ''} ${COUNTRY[s.c] || ''}`);
    return { zh: norm(s.zh), en: norm(s.en), alias, place, progs };
  }
  /** q 關鍵字、g 組別、lv 出國時身分、ex 考試、sc 我的成績 */
  clear() {
    this.f = { q: '', g: new Set(), lv: '', ex: '', sc: '' };
  }
  get active() {
    return this.f.g.size + !!this.f.lv + !!(this.f.ex && this.f.sc);
  }
  /** 這個方案符不符合篩選 */
  fits(p) {
    const { g, lv, ex, sc } = this.f;
    if ((g.size && !g.has(p.g)) || (lv && p.lv !== lv)) return false;
    if (!ex || !sc) return true;
    const need = p.items.find(i => i.k === ex), exam = EXAMS[ex];
    return !!need && exam.ok(need.v, exam.lv.find(v => String(v) === sc));
  }
  /** 某校符合篩選的方案 */
  programs(s) {
    const { progs } = this.index.get(s.id);
    return this.active ? s.p.filter((_, i) => this.fits(progs[i])) : s.p;
  }
  /** 一個字詞有多像這所學校，0＝不像 */
  score(w, i) {
    const has = (text, part) => ` ${text}`.includes(` ${part}`);
    if (w.length > 1 && !COMMON.test(w) && ` ${i.en} `.includes(` ${w} `)) return 10;
    if (i.alias.includes(` ${w} `)) return 9;
    if (i.zh.startsWith(w)) return 8;
    if (i.zh.includes(w)) return 7;
    if (has(i.en, w)) return 6;
    if (has(i.place, w) || (HAN.test(w) && i.place.includes(w))) return 5;
    if (w.length > 3 && i.en.includes(w)) return 4;
    return w.length > 2 && i.alias.includes(w) ? 3 : 0;
  }
  rank(s) {
    const i = this.index.get(s.id), q = norm(this.f.q);
    if (!i.progs.some(p => this.fits(p))) return 0;
    if (!q) return 1;
    const scores = q.split(' ').map(w => this.score(w, i));
    return scores.includes(0) ? 0 : scores.reduce((a, b) => a + b);
  }
  /** 符合的學校，最像的排前面 */
  list(region) {
    const own = this.all.filter(s => !region || s.r === region).map(s => [this.rank(s), s]);
    return own.filter(([r]) => r).sort((a, b) => b[0] - a[0] || a[1].step - b[1].step).map(([, s]) => s);
  }
}
