// 场景 5：应急包里放什么；五种灾害来了怎么做。
import { grid, button, tip } from '../../../shared/shell/ui.js';
import { ctx, h, mode, note, overlay, flatOk, say, clip } from '../common.js';
import { ICONS } from '../icons.js';
import { roomView } from '../room-view.js';

// 名称、用处、说明
const ITEMS = [['water', '饮用水', '喝水', '停水时先保证喝水。留意保质期，定期更换。'], ['food', '压缩饼干', '充饥', '不用加热就能吃。留意保质期，定期更换。'], ['torch', '手电筒', '照明', '停电时照明，也能发信号。电池要定期更换。'], ['aid', '急救用品', '治伤', '纱布、创可贴和常用药，受了伤能先处理。'], ['whistle', '救生哨', '求救', '被困时吹哨子，比喊叫省力。'], ['radio', '收音机', '听消息', '停电断网时，还能收听灾情和通知。'],
  ['blanket', '保温毯', '保暖', '夜里冷，裹在身上保暖。'], ['mask', '口罩', '防尘防病', '灰尘多、人多的地方戴上。'], ['raincoat', '雨衣', '挡雨', '下雨时穿，两只手还能做事。'], ['power', '充电宝', '给手机充电', '停电时给手机充电，保持联系。'], ['card', '证件和现金', '备用', '身份证件的复印件和一些现金。'], ['knife', '多功能小刀', '切割', '剪绳子、开包装。用时注意安全。']];
const svg = (k) => h('span', { html: ICONS[k], style: { display: 'contents' } });
const start = () => { flatOk(false); mode('none'); };

function pack() {
  start(); const { shell } = ctx; let bag = [];
  const slots = Array.from({ length: 6 }, (_, i) => h('div.slot', { onClick: () => { if (bag[i]) tap(bag[i]); } })), cards = ITEMS.map((it) => h('button.item', { type: 'button', onClick: () => tap(it) }, svg(it[0]), h('span', null, it[1]))), box = overlay(h('div.kit', null, h('div.shelf', null, cards), h('div.bag', null, h('div.cap', null, '应急包'), h('div.slots', null, slots))));
  const text = say(''), needs = h('div.needs'), draw = (it) => {
    cards.forEach((c, i) => { c.classList.toggle('in', bag.includes(ITEMS[i])); c.classList.toggle('now', ITEMS[i] === it); }); slots.forEach((s, i) => { const k = bag[i] ? bag[i][0] : ''; if (s.k !== k) { s.k = k; s.innerHTML = k ? ICONS[k] : ''; s.classList.toggle('full', !!k); } });
    needs.replaceChildren(...slots.map((_, i) => h('div', { class: bag[i] ? 'ok' : '' }, bag[i] ? bag[i][2] : '　'))); text.innerHTML = it ? `<b>${it[1]}</b>：${it[3]}` : '应急包空了。点一样东西，放进去。';
  };
  const tap = (it) => { play.stop(); if (bag.includes(it)) bag = bag.filter((b) => b !== it); else if (bag.length < 6) bag.push(it); else { box.classList.remove('bump'); void box.offsetWidth; box.classList.add('bump'); draw(it); text.innerHTML = `<b>${it[1]}</b>：${it[3]}包满了，先拿出一样。`; return; } draw(it); };
  let last = -1; const play = clip(13, (t) => { const n = Math.min(6, Math.floor(t * 6.2) + 1); if (n !== last) { last = n; bag = ITEMS.slice(0, n); draw(ITEMS[n - 1]); } }, { label: '自动演示' }); play.onplay = () => { last = -1; };
  shell.controls(text, h('p.tip', null, '包里的东西能用来：'), needs, grid(2, play, button('清空', () => { play.seek(0); bag = []; draw(); }))); note('参考：应急管理部等部门公布的家庭应急物资清单'); draw(); return () => flatOk(true);
}

const DIS = [['typhoon', '台风', '关紧门窗，收好阳台上的东西，不外出，更不去海边。', '台风来了'], ['flood', '洪涝', '往高处转移，不蹚水，离电线杆远一点。地下车库进水，快走楼梯上来。', '水涨上来了'], ['cold', '寒潮', '添衣保暖，小心路面结冰。生火取暖一定要通风，防止煤气中毒。', '寒潮来了'], ['class', '地震', '先躲避：躲到桌下，护住头。震动停了，再有秩序地走楼梯下楼。', '地震了'], ['valley', '泥石流', '往两侧山坡的高处跑，不留在沟底，不顺着沟跑，不爬树。', '泥石流来了']];
function act() {
  start(); const { shell } = ctx, V = roomView(), icon = { class: 'quake', valley: 'debris' }; let cur = 0; V.box.classList.add('slow');
  const tabs = DIS.map(([k, n], i) => { const b = button(n, () => pick(i)); b.prepend(h('span.ic', { html: ICONS[icon[k] || k] })); return b; }), text = say(''), play = clip(5, (t) => { const k = DIS[cur]; V.state(t > .34, k[0] === 'class' && t > .5 && t < 1).alarm(k[3], t > .34 ? 'calm' : 'ring'); }, { label: '再放一遍' });
  const pick = (i) => { cur = i; tabs.forEach((b, k) => b.classList.toggle('on', k === i)); text.textContent = DIS[i][2]; V.show(DIS[i][0]); play.restart(); };
  shell.controls(text, tip('点画面上的圆点看讲解。'), grid(2, ...tabs, play)); note('示意图'); pick(0); return () => flatOk(true);
}
export default {
  title: '应急准备', question: '看应急包里放什么，五种灾害来了怎么做', enter() { mode('none'); }, steps: [
    { title: '应急包里\n备好这些物品', text: '<p>灾害来了，可能停水、停电，救援要过一段时间才到。点东西，放进去或拿出来。</p>', enter: pack },
    { title: '五种灾害，\n这样避险', text: '', enter: act },
  ],
};
