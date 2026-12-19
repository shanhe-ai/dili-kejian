// 岩石标本的照片和说明。照片来自 GeoDIL（北达科他大学），CC0；页岩来自 USGS，公有领域；化石照片见 assets/SOURCES.md。
import granite from './assets/granite.webp'; import basalt from './assets/basalt.webp'; import pumice from './assets/pumice.webp';
import conglomerate from './assets/conglomerate.webp'; import sandstone from './assets/sandstone.webp'; import shale from './assets/shale.webp'; import limestone from './assets/limestone2.webp';
import marble from './assets/marble.webp'; import slate from './assets/slate.webp'; import quartzite from './assets/quartzite.webp'; import gneiss from './assets/gneiss.webp';
/** k：种类（i 岩浆岩、s 沉积岩、t 变质岩）；at：在立体模型剖面上的位置 [x, y]；look 特征；how 怎样形成 */
export const ROCKS = {
  granite: { n: '花岗岩', k: 'i', sub: '侵入岩', url: granite, at: [-.2, -.22], look: '晶体大，肉眼看得清', how: '岩浆侵入岩石圈，在地下慢慢冷却、凝固' },
  basalt: { n: '玄武岩', k: 'i', sub: '喷出岩', url: basalt, at: [-.79, .22], look: '颜色深，晶体细小，常有气孔', how: '岩浆喷出地表，很快冷却、凝固' },
  pumice: { n: '浮岩', k: 'i', sub: '喷出岩', url: pumice, at: [-1.05, .2], look: '布满气孔，很轻', how: '含气体多的岩浆喷发时，急剧冷却形成' },
  conglomerate: { n: '砾岩', k: 's', url: conglomerate, at: [.62, -.09], look: '看得见一颗颗砾石', how: '砾石堆积以后，被压实、固结' },
  sandstone: { n: '砂岩', k: 's', url: sandstone, at: [.62, -.288], look: '由沙粒组成，摸起来粗糙', how: '沙粒堆积以后，被压实、固结' },
  shale: { n: '页岩', k: 's', url: shale, by: 'USGS，公有领域（油页岩标本）', at: [.95, -.368], look: '颗粒极细，能一层层剥开', how: '泥堆积以后，被压实、固结' },
  limestone: { n: '石灰岩', k: 's', url: limestone, at: [.95, -.302], look: '常含有化石', how: '由化学沉淀物或生物遗体堆积而成' },
  marble: { n: '大理岩', k: 't', from: 'limestone', url: marble, at: [.3, -.46], look: '晶粒明显，化石消失', how: '石灰岩在高温、高压下变质形成' },
  slate: { n: '板岩', k: 't', from: 'shale', url: slate, at: [.75, -.52], look: '能劈成平整的薄板', how: '页岩在高温、高压下变质形成' },
  quartzite: { n: '石英岩', k: 't', from: 'sandstone', url: quartzite, at: [-.55, -.5], look: '颗粒紧密咬合，非常坚硬', how: '砂岩在高温、高压下变质形成' },
  gneiss: { n: '片麻岩', k: 't', url: gneiss, at: [1.05, -.56], look: '矿物排成深浅相间的条带', how: '在地下深处的高温、高压下变质形成' },
};
