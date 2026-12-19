// 岩层的颜色：全课件统一，颜色越深越老，越浅越新。
export const AGE = ['#4d3350', '#7a3f57', '#a5504a', '#c4733f', '#d99c4b', '#e8c673', '#f5eabd'];
export const ROCKS = ['砾岩', '砂岩', '页岩', '石灰岩', '泥岩'];
/** 还不知道新老的时候用的本色 */
export const PLAIN = ['#8d8780', '#a39a8c', '#77797b', '#a9aaa6', '#8f8c86'];
export const MAGMA = ['#2f7470', '#8d4f86']; // 冷却后的岩浆岩：青绿、紫
export const ALLU = ['#9a6a3c', '#bd8a4a', '#d8ac62', '#ebcd88', '#f6e6b4']; // 各期冲积物，也是越深越老
/** n 层岩石里第 i 层的颜色 */
export const ageColor = (i, n) => AGE[n >= AGE.length ? Math.min(i, AGE.length - 1) : Math.round(i * (AGE.length - 1) / Math.max(1, n - 1))];
export const KIND = { 1: '#e0b25a', 2: '#c98ad6', 3: '#ff8a5c', 4: '#7fc08a', 5: '#ff6a4a', 6: '#ff6a4a', 0: '#6f86ab' };
export const NUM = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
/** 深色底用浅字，浅色底用深字 */
export const inkOn = (c) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) > 140 ? '#1c1408' : '#ffffff'; };
