// 地面高度。獨立成一個不依賴 three 的小檔，載入中的輪廓圖（ui/sketch.js）和 3D 才會用同一組數字。
// 全站的高度（包括著色器裡的）都從這裡算，不要寫死數字。
export const H = 3.4; // 平地
export const T1 = 1.7; // 第一層高地比平地高多少
export const T2 = 1.5; // 第二層高地再高多少
/** 第 l 層的地面高度：0＝平地、1＝第一層高地、2＝第二層高地 */
export const levelY = l => H + (l > 0 ? T1 : 0) + (l > 1 ? T2 : 0);
