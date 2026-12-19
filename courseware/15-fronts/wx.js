// 天气符号：照《气温与降水》的画法（courseware/04-weather/symbols.js）抄来一份，只留用得到的，另加一个沙尘暴。
const SUN = '#ffb52e', CLOUD = '#ffffff', GREY = '#8fa3bd', RAIN = '#4fb0ff', SNOW = '#ffffff', BOLT = '#ffd23f', EDGE = '#1c2b40';
const cloud = (x, y, k, fill) => `<path transform="translate(${x} ${y}) scale(${k})" d="M20 52a17 17 0 0 1 1.500-33.900A22 22 0 0 1 63 15.500a18.300 18.300 0 0 1 14 36.500z" fill="${fill}" stroke="${EDGE}" stroke-width="${3 / k}" stroke-linejoin="round"/>`;
const sun = (x, y, r, w = 5) => Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); return `<path d="M${(x + c * r * 1.38).toFixed(1)} ${(y + s * r * 1.38).toFixed(1)}L${(x + c * r * 1.82).toFixed(1)} ${(y + s * r * 1.82).toFixed(1)}" stroke="${SUN}" stroke-width="${w}" stroke-linecap="round"/>`; }).join('') + `<circle cx="${x}" cy="${y}" r="${r}" fill="${SUN}" stroke="${EDGE}" stroke-width="3"/>`;
const drop = (x, y, k = 1) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0-11C4-4 7 0 7 4.500A7 7 0 0 1-7 4.500C-7 0-4-4 0-11z" fill="${RAIN}" stroke="${EDGE}" stroke-width="2.600"/>`;
const flake = (x, y, r = 10) => [4.6, 2.4].map((w, k) => `<g stroke="${k ? SNOW : EDGE}" stroke-width="${k ? 3.6 : 7.4}" stroke-linecap="round">${[0, 60, 120].map((a) => `<path d="M${(x - r * Math.cos(a * Math.PI / 180 + .52)).toFixed(1)} ${(y - r * Math.sin(a * Math.PI / 180 + .52)).toFixed(1)}L${(x + r * Math.cos(a * Math.PI / 180 + .52)).toFixed(1)} ${(y + r * Math.sin(a * Math.PI / 180 + .52)).toFixed(1)}"/>`).join('')}</g>`).join('');
const bolt = (x, y) => `<path transform="translate(${x} ${y})" d="M5-15L-9 4H0L-5 17 10-3H1z" fill="${BOLT}" stroke="${EDGE}" stroke-width="2.600" stroke-linejoin="round"/>`;
const ball = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#eaf4ff" stroke="${EDGE}" stroke-width="3"/>`;
const at = { 1: [[50, 80]], 2: [[37, 80], [63, 80]], 3: [[26, 76], [50, 84], [74, 76]], 5: [[18, 72], [34, 85], [50, 72], [66, 85], [82, 72]] };
const C = cloud(1.5, 4, 1, GREY), small = sun(68, 25, 13, 4.4) + cloud(4, 16, .84, CLOUD);
const WX = {
  sunny: ['晴', sun(50, 50, 24, 6.5)], cloudy: ['多云', `${sun(66, 34, 16, 5)}${cloud(4, 32, .92, CLOUD)}`], overcast: ['阴', cloud(0, 20, 1.03, GREY)],
  shower: ['阵雨', small + drop(30, 80) + drop(53, 80)], thunder: ['雷阵雨', C + bolt(38, 77) + drop(66, 78)],
  rain1: ['小雨', C + at[1].map((p) => drop(...p)).join('')], rain2: ['中雨', C + at[2].map((p) => drop(...p)).join('')], rain4: ['暴雨', C + at[5].map((p) => drop(...p, .9)).join('')],
  snow1: ['小雪', C + at[1].map((p) => flake(...p)).join('')], snow2: ['中雪', C + at[2].map((p) => flake(...p)).join('')],
  dust: ['沙尘暴', [26, 46, 66].map((y, i) => `<path d="M${10 + i * 5} ${y}q10-11 20 0t20 0t20 0t${18 - i * 4} 0" fill="none" stroke="${EDGE}" stroke-width="12" stroke-linecap="round"/><path d="M${10 + i * 5} ${y}q10-11 20 0t20 0t20 0t${18 - i * 4} 0" fill="none" stroke="#e2a24a" stroke-width="7" stroke-linecap="round"/>`).join('') + [[24, 86], [44, 84], [64, 88]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.500" fill="#e2a24a" stroke="${EDGE}" stroke-width="2"/>`).join('')],
};
export const wxName = (id) => WX[id][0], wxBody = (id) => WX[id][1];
export const wxSvg = (id) => `<svg class="sym" viewBox="0 0 100 100" aria-hidden="true">${WX[id][1]}</svg>`;
