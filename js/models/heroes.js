// 專屬代表建築總表。key＝學校中文名；name、note 會顯示在看板上，src 是查證時看過的出處。
// 原則：先看照片再動手，抓住「遠看就認得」的輪廓與配色，細節玩具化。查不到照片的學校不做，沿用地區小校舍。
import { JAPAN } from './heroes/japan.js';
import { ASIA } from './heroes/asia.js';
import { AMERICA } from './heroes/america.js';
import { GERMAN } from './heroes/german.js';
import { BRITISH } from './heroes/british.js';
import { EUROPE } from './heroes/europe.js';

export const HEROES = { ...JAPAN, ...ASIA, ...AMERICA, ...GERMAN, ...BRITISH, ...EUROPE };
