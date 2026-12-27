// 介面共用的顏色與圖示
import { phrases } from './text.js';

/** 各島的代表色：框線、按鈕、螢光筆 */
export const ISLE = {
  home: '#ff5f86', japan: '#ff7fae', korea: '#a98bee', seasia: '#23c9ae', namerica: '#ff914d', latam: '#f2ae1c',
  weurope: '#5b93ff', german: '#f08a3c', nordic: '#35b3ee', ceurope: '#c47be6', med: '#1fbfa6',
};
/**
 * 看板標題的手作感：每個字歪一點點、高低差一點點，底下一條兩端圓頭的螢光筆。
 * 角度由字和位置決定，同一個標題每次長得一樣。報讀器念的是沒拆開的原文。
 */
export function hand(text) {
  let i = 0;
  const part = w => {
    const n = (w.codePointAt(0) * 7 + i++ * 13) % 9;
    return /\s/.test(w) ? ' ' : `<i style="--r:${(n - 4) * 0.75}deg;--y:${((n * 5) % 7) - 3}">${w}</i>`;
  };
  const safe = text.replace(/&/g, '＆').replace(/</g, '＜'), letters = w => w.match(/[A-Za-z0-9.]+|\s|[^]/gu).map(part).join('');
  return `<span class="sr">${safe}</span><mark aria-hidden="true">${phrases(safe).map(w => `<span class="nb">${letters(w)}</span>`).join('')}</mark>`;
}
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const ICON = {
  find: svg('<circle cx="10.5" cy="10.5" r="6.3"/><path d="M15.4 15.4 20 20"/>'),
  x: svg('<path d="m6 6 12 12M18 6 6 18"/>'),
  back: svg('<path d="M14.5 5.5 8 12l6.5 6.5"/>'),
  next: svg('<path d="M9.5 5.5 16 12l-6.5 6.5"/>'),
  share: svg('<path d="M12 15V4.5M8 8l4-4 4 4M5 13v6h14v-6"/>'),
  isle: svg('<path d="M3 17.5c3-2.6 6-2.6 9 0s6 2.6 9 0M6 13c1-4.6 3.4-7 6-7s5 2.4 6 7"/>'),
  filter: svg('<path d="M4 7h16M7 12.2h10M10 17.4h4"/>'),
  out: svg('<path d="M13.5 5H19v5.5M19 5l-8 8M10 6H5v13h13v-5"/>'),
};
