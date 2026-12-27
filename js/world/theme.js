// 每座島的主題色。同一座島只有一種主收邊色；各國之間只在同色系裡微調。
//   rim   收邊的兩個漸變色            wall  海岸牆 [上, 中, 下]      hill  高地牆 [上, 中, 下]
//   grass 草色的倍率（1＝原色）。每座島的草都要亮，只差一點冷暖；主題靠收邊、牆和裝飾表現
//   gem   牆面裝飾 star／gem／flower，以及它的 [深, 淺] 兩組顏色
const PINK = ['#ffcac4', '#ffb3ba', '#ffa4b7'],
  PEACH = ['#ffd191', '#ffbb72', '#ffa67e'],
  CREAM = ['#fff0d6', '#ffe0c4', '#ffcdbb'];

export const THEME = {
  // 政大母島：橘邊粉牆配青綠星星，最接近參考畫面的一組
  home: { rim: ['#ff9152', '#ffb06f'], wall: PINK, hill: PEACH, grass: [1, 1, 1], gem: 'star', jewel: [['#1fcfbf', '#74f6e8']] },
  // 日本：櫻花粉
  japan: {
    rim: ['#ff8ab2', '#ffb3cd'],
    wall: ['#ffe6d2', '#ffd3c2', '#ffbdbd'],
    hill: PINK,
    grass: [1.03, 1.02, 1.03],
    gem: 'flower',
    jewel: [
      ['#ff8db6', '#ffc6da'],
      ['#fff0f4', '#ffffff'],
    ],
  },
  // 韓國：薰衣草
  korea: {
    rim: ['#a98bf0', '#cdb8ff'],
    wall: ['#ffd3dd', '#ffbfd0', '#f7afca'],
    hill: ['#e6dcff', '#d3c6fb', '#c4b4f3'],
    grass: [0.98, 1.02, 1.07],
    gem: 'gem',
    jewel: [
      ['#9f7cf0', '#e0d0ff'],
      ['#ff7fd0', '#ffd0ef'],
    ],
  },
  // 東南亞：青綠與棕櫚
  seasia: {
    rim: ['#25bfa8', '#7be3cd'],
    wall: ['#ffdf9f', '#ffcb80', '#ffb585'],
    hill: PEACH,
    grass: [0.95, 1.04, 0.88],
    gem: 'star',
    jewel: [
      ['#ff8a5c', '#ffd0a0'],
      ['#ffc93f', '#fff0a6'],
    ],
  },
  // 北美：楓葉橘紅
  namerica: {
    rim: ['#f4693c', '#ff9a5c'],
    wall: ['#ffd9a8', '#ffc58f', '#ffae8c'],
    hill: ['#ffc7a0', '#ffb088', '#fb9c80'],
    grass: [1.08, 1.03, 0.89],
    gem: 'star',
    jewel: [
      ['#ffb52e', '#ffe58a'],
      ['#2ec6d8', '#a2f2f2'],
    ],
  },
  // 拉丁美洲：陽光黃
  latam: {
    rim: ['#ffc02e', '#ffe077'],
    wall: ['#ffb79a', '#ff9f8c', '#ff8f92'],
    hill: ['#ffc99a', '#ffb088', '#ff9c8a'],
    grass: [1.15, 1.06, 0.87],
    gem: 'flower',
    jewel: [
      ['#1fcfbf', '#8ef5e4'],
      ['#ff6fa8', '#ffc2da'],
    ],
  },
  // 西歐：玫瑰與葡萄園
  weurope: {
    rim: ['#e85c86', '#ff93ae'],
    wall: CREAM,
    hill: ['#ffd6de', '#ffc0cd', '#f9adc4'],
    grass: [1.04, 1.02, 0.97],
    gem: 'flower',
    jewel: [
      ['#f2648f', '#ffb3ca'],
      ['#8f7be8', '#d3c9ff'],
    ],
  },
  // 德語區：松林與木桁
  german: {
    rim: ['#b9713f', '#e0a068'],
    wall: ['#ffe6bd', '#ffd3a2', '#f7bd97'],
    hill: ['#f6cfa0', '#eab98a', '#dda27e'],
    grass: [0.97, 1.01, 1],
    gem: 'gem',
    jewel: [
      ['#4fb4e8', '#cdf0ff'],
      ['#ff8a5c', '#ffd9b8'],
    ],
  },
  // 北歐：冰藍
  nordic: {
    rim: ['#6cc6f7', '#bfeaff'],
    wall: ['#f6f6ff', '#e0e6ff', '#d3d0fb'],
    hill: ['#e3f1ff', '#cfe2fa', '#bfd2f2'],
    grass: [1, 1.02, 1.18],
    gem: 'gem',
    jewel: [
      ['#4aa8ec', '#d6f3ff'],
      ['#ff7f9c', '#ffd3dc'],
    ],
  },
  // 中東歐：紅瓦紫
  ceurope: {
    rim: ['#8350d2', '#b487f0'],
    wall: ['#ffc4ae', '#ffab9b', '#fb9797'],
    hill: ['#ffd3b4', '#ffbd9c', '#fba78e'],
    grass: [1.06, 1.02, 0.99],
    gem: 'star',
    jewel: [
      ['#ffc02e', '#ffeb9c'],
      ['#f0567c', '#ffb0c2'],
    ],
  },
  // 地中海：白牆藍邊
  med: {
    rim: ['#3f8fe8', '#86c2ff'],
    wall: ['#ffffff', '#fdf3ea', '#f7e2dc'],
    hill: CREAM,
    grass: [1.11, 1.02, 1.03],
    gem: 'star',
    jewel: [
      ['#3f9df0', '#b8e2ff'],
      ['#ffc93f', '#fff0a6'],
    ],
  },
};

/** 同一座島上各國草地的微調，國界看得出來就好 */
export const COUNTRY = [
  [1, 1, 1],
  [1.1, 1.04, 0.9],
  [0.95, 1.0, 1.06],
  [1.18, 1.06, 0.88],
  [1.02, 1.05, 0.95],
];
/** 填空國家（沒有姐妹校，只把輪廓補完整）用淡一點的草 */
export const FILLER = [1.3, 1.02, 1.5];

/** 直式畫面一次看一洲的分法 */
export const CONTINENT = {
  europe: ['weurope', 'german', 'nordic', 'ceurope', 'med'],
  asia: ['home', 'japan', 'korea', 'seasia'],
  america: ['namerica', 'latam'],
};
