// 沒有專屬建築的學校用的小校舍。款式依「國家」挑，符合當地；同一座島上沒有兩棟一模一樣。
// 一棟＝款式 × 屋瓦 × 牆色 × 點綴色 × 左右鏡射 × 門口配件 × 後角附屬，由 schools.js 的 dress() 分配。
import { Kit } from './kit.js';
import { P } from './parts.js';
import { EAST } from './houses/east.js';
import { WEST } from './houses/west.js';
import { NORTH } from './houses/north.js';
import { SOUTH } from './houses/south.js';
import { FRONT, BACK } from './houses/extras.js';

const TYPES = { ...EAST, ...WEST, ...NORTH, ...SOUTH };
const { coral, mint, lav, blue, orange, rose, slate, terra, green } = P;
/** 國家 → [款式, 屋瓦, 門與點綴色]。款式可以重複寫，寫越多次越常出現 */
const STYLE = {
  日本: ['eastHall eastShop eastTower campus', [blue, slate, coral, mint, rose], ['#e0655a', '#c98a55', '#5b98ea']],
  韓國: ['eastHall eastTower eastShop campus hall', [lav, blue, mint, coral, slate], ['#5b98ea', '#e0655a', '#46b8a4']],
  香港: ['campus shophouse', [mint, coral, blue], ['#ff8f6b', '#5fb8d8', '#ffc23d']],
  新加坡: ['campus shophouse', [mint, coral], ['#46b8a4', '#ff8f6b']],
  印度尼西亞: ['joglo stilt', [terra, orange], ['#46b8a4', '#e0655a']],
  馬來西亞: ['joglo campus', [mint, terra], ['#ffc23d', '#46b8a4']],
  泰國: ['sala stilt joglo', [orange, coral, green], ['#46b8a4', '#e0655a', '#ffc23d']],
  越南: ['shophouse manor sala', [coral, terra, mint], ['#46b8a4', '#c98a55', '#5fb8d8']],
  菲律賓: ['mission stilt', [terra, mint], ['#46b8c4', '#e0655a']],
  印度: ['domed', [coral], ['#46b8a4']],
  美國: ['bell college redwood hall cottage campus', [coral, blue, mint, lav, slate], ['#5b98ea', '#e0655a', '#57a06c', '#ffc23d']],
  加拿大: ['redwood hall manor campus', [coral, slate, green], ['#e0655a', '#5b98ea']],
  墨西哥: ['mission', [terra], ['#46b8c4']],
  秘魯: ['arcade', [terra], ['#e0655a']],
  智利: ['mission', [orange], ['#e0655a']],
  法國: ['manor cottage college manor', [slate, lav, blue, coral, mint], ['#5b98ea', '#d98ad8', '#57a06c', '#f0916a']],
  英國: ['hall cottage college bell', [slate, coral, blue, mint], ['#5b98ea', '#57a06c', '#e0655a']],
  愛爾蘭: ['cottage', [green], ['#ffc23d']],
  荷蘭: ['mill campus', [coral, terra, blue], ['#5fb8d8', '#ff8f6b']],
  比利時: ['mill', [coral], ['#5fb8d8']],
  德國: ['timber hall onion campus bell', [coral, terra, slate, mint, blue], ['#57a06c', '#e8794f', '#5b98ea']],
  奧地利: ['onion timber', [mint, coral], ['#e8794f']],
  瑞士: ['timber campus onion', [coral, slate, terra], ['#e0655a', '#57a06c']],
  列支敦士登: ['timber', [mint], ['#5b98ea']],
  瑞典: ['redwood boathouse campus', [slate, coral, mint], ['#5b98ea', '#ffc23d']],
  丹麥: ['boathouse campus', [coral, slate], ['#e0655a', '#5b98ea']],
  芬蘭: ['campus redwood', [blue, slate], ['#5b98ea', '#ee7462']],
  挪威: ['boathouse redwood', [lav, coral], ['#f0916a', '#5b98ea']],
  立陶宛: ['onion', [mint], ['#e8794f']],
  波蘭: ['mill onion hall', [coral, mint, lav], ['#e8794f', '#5b98ea']],
  捷克: ['onion mill timber manor', [terra, coral, mint, orange], ['#e8794f', '#57a06c', '#5b98ea']],
  匈牙利: ['onion', [orange], ['#57a06c']],
  西班牙: ['mission arcade villa', [terra, coral, orange], ['#e8794f', '#3fa8d8', '#46b8a4']],
  義大利: ['villa arcade', [terra, coral, orange], ['#57a06c', '#e8794f']],
  土耳其: ['domed villa campus', [blue, terra, mint], ['#3fa8d8', '#e8794f', '#46b8a4']],
};
for (const c in STYLE) STYLE[c][0] = STYLE[c][0].split(' ');
const WALLS = [P.cream, '#ffe2d0', P.milk, P.butter, '#ffe1ea', '#e6f4ff'];

/** 這個國家每一項有幾種可以挑：t 款式、c 屋瓦、w 牆色、a 點綴色、f 門口配件、b 後角附屬 */
export const look = country => {
  const [t, roofs, doors] = STYLE[country] || STYLE.德國;
  return { t: t.length, c: roofs.length, w: WALLS.length, a: doors.length, f: FRONT.length, b: BACK.length, name: i => t[i] };
};
/** 一棟小校舍。各項都是序號；m＝左右鏡射 */
export function house(country, { t, c, w, a, f, b, m }) {
  const [types, roofs, doors] = STYLE[country] || STYLE.德國, k = new Kit();
  TYPES[types[t]](k, roofs[c], WALLS[w], doors[a]);
  FRONT[f]?.(k, f % 2 ? 1 : -1, doors[a]);
  BACK[b]?.(k, b % 2 ? 1 : -1, roofs[c], WALLS[w]);
  if (m) k.flip();
  return k;
}
