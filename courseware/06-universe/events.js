// 人类太空探索的大事。日期按来源页面核对过，网址见 EVENTS 每条的 src。不依赖 three，tests/06-universe.test.mjs 会检查。
// t：日期（用来排序和定位）；show：画面上写的日期；who：world 世界、cn 我国；model、bg：画面上的模型和背景。
export const KINDS = { sat: ['人造卫星', '#ffc846'], man: ['载人航天与空间站', '#ff8f6b'], moon: ['月球探测', '#d5dbe6'], planet: ['行星际与火星探测', '#f0654e'], look: ['太空观测', '#5ccbff'] };
const N = 'https://www.nasa.gov/', S = 'https://science.nasa.gov/', C = 'https://www.cnsa.gov.cn/';
export const EVENTS = [
  ['1957-10-04', 'world', 'sat', '第一颗人造地球卫星', '苏联发射，是个直径 58 厘米的金属球，带 4 根天线。', 'sputnik', 'earth', N + 'history/65-years-ago-sputnik-ushers-in-the-space-age/'],
  ['1959-09-14', 'world', 'moon', '探测器第一次到达月球', '苏联的“月球2号”撞上月球表面。', 'luna', 'moon', S + 'deep-space-exploration/'],
  ['1961-04-12', 'world', 'man', '人类第一次进入太空', '苏联航天员加加林乘“东方1号”飞船绕地球飞行，全程 108 分钟。', 'vostok', 'earth', S + 'resource/yuri-gagarin-first-human-in-space/'],
  ['1962-12-14', 'world', 'planet', '第一次成功探测别的行星', '美国的“水手2号”从金星旁边飞过。', 'mariner', 'venus', S + 'mission/mariner-2/'],
  ['1969-07-20', 'world', 'moon', '人类第一次登上月球', '美国“阿波罗11号”的两名航天员走上月面。', 'apollo', 'moonGround', N + 'history/apollo-11-mission-overview/'],
  ['1971-04-19', 'world', 'man', '第一个空间站', '苏联发射“礼炮1号”，航天员可以在太空里住上一段时间。', 'salyut', 'earth', N + 'missions/station/50-years-ago-launch-of-salyut-the-worlds-first-space-station/'],
  ['1976-07-20', 'world', 'planet', '“海盗1号”在火星着陆', '美国发射，是第一个在火星成功着陆并长期工作的探测器，一直工作到 1982 年。', 'viking', 'marsGround', S + 'mission/viking-1/'],
  ['1977-09-05', 'world', 'planet', '“旅行者1号”出发', '美国发射。它飞过木星和土星，2012 年进入星际空间，是飞得最远的探测器。', 'voyager', 'deep', S + 'mission/voyager/voyager-1/'],
  ['1990-04-24', 'world', 'look', '“哈勃”空间望远镜升空', '在大气层外观测，看得更清楚、更远。', 'hubble', 'earth', N + 'mission/sts-31/'],
  ['1998-11-20', 'world', 'man', '国际空间站开始建造', '多个国家合作，一段一段送上太空，再拼装起来。', 'iss', 'earth', N + 'history/25-years-ago-nasa-partners-begin-space-station-assembly/'],
  ['2012-08-06', 'world', 'planet', '“好奇号”在火星着陆', '美国的火星车，大小和一辆小汽车差不多。', 'curiosity', 'marsGround', S + 'mission/msl-curiosity/'],
  ['2021-12-25', 'world', 'look', '“韦布”空间望远镜升空', '多国合作。它的镜面由 18 块小镜子拼成，能看到非常遥远的星系。', 'webb', 'deep', S + 'mission/webb/'],
  ['2026-04-01', 'world', 'moon', '“阿尔忒弥斯2号”载人绕月', '美国发射，4 名航天员绕过月球，再返回地球，没有登月。', 'orion', 'moon', N + 'centers-and-facilities/johnson/artemis-ii-mission-milestones-an-image-and-video-recap/'],

  ['1970-04-24', 'cn', 'sat', '我国第一颗人造地球卫星', '“东方红一号”发射成功。外形接近球体，有 72 个面，直径约 1 米。', 'dfh', 'earth', C + 'n6758968/n6758972/c10004149/content.html'],
  ['1999-11-20', 'cn', 'man', '“神舟一号”发射', '我国第一艘试验飞船，没有载人，第二天返回地面。', 'shenzhouOld', 'earth', 'https://www.cmse.gov.cn/fxrw/sz12/mtjj/202106/t20210620_48205.html'],
  ['2003-10-15', 'cn', 'man', '我国首次载人航天', '杨利伟乘“神舟五号”进入太空。', 'shenzhouOld', 'earth', 'https://www.cmse.gov.cn/fxrw/sz12/mtjj/202106/t20210620_48205.html'],
  ['2007-10-24', 'cn', 'moon', '“嫦娥一号”发射', '我国第一个月球探测器，绕着月球飞行和探测。', 'orbiter', 'moon', C + 'n6758823/n6758844/n6760026/n6760032/c6804701/content.html'],
  ['2008-09-27', 'cn', 'man', '我国首次太空行走', '“神舟七号”航天员翟志刚走出飞船。', 'walker', 'earth', C + 'n6758823/n6758844/n6760209/n6760215/c6809241/content.html'],
  ['2013-12-14', 'cn', 'moon', '我国首次在月面软着陆', '“嫦娥三号”平稳落在月面，随后“玉兔号”月球车驶上月面。', 'change', 'moonGround', C + 'n6758823/n6758844/n6760209/n6760215/c6809247/content.html'],
  ['2015-12-17', 'cn', 'look', '“悟空”号卫星发射', '在太空里寻找暗物质的线索。', 'watcher', 'earth', C + 'n6758968/n6758972/c6798570/content.html'],
  ['2016-09-25', 'cn', 'look', '“中国天眼”落成启用', '500 米口径球面射电望远镜，建在贵州平塘，接收来自宇宙深处的电磁波。', 'fast', 'karst', C + 'n6758824/n6759218/c6797107/content.html'],
  ['2019-01-03', 'cn', 'moon', '人类首次在月球背面软着陆', '“嫦娥四号”落在月球背面，在地球上看不到那里。', 'change', 'moonFar', C + 'n6758823/n6758838/c6805034/content.html'],
  ['2020-07-31', 'cn', 'sat', '北斗三号系统开通', '我国建成的全球卫星导航系统，为全世界提供定位和导航。', 'beidou', 'earth', 'https://www.gov.cn/xinwen/2020-07/31/content_5531676.htm'],
  ['2020-12-17', 'cn', 'moon', '我国首次带回月球样品', '“嫦娥五号”带着约 1731 克月球样品回到地球。', 'sampler', 'moonGround', C + 'n6758823/n6758844/n6760243/n6760244/c6810939/content.html'],
  ['2021-04-29', 'cn', 'man', '开始建造中国空间站', '“天和”核心舱发射成功。', 'tianhe', 'earth', 'https://www.gov.cn/xinwen/2021-04/29/content_5603771.htm'],
  ['2021-05-15', 'cn', 'planet', '我国首次着陆火星', '“天问一号”着陆成功，随后“祝融号”火星车开始巡视。', 'zhurong', 'marsGround', C + 'n6758823/n6758838/c6812001/content.html'],
  ['2021-10-14', 'cn', 'look', '“羲和号”发射', '我国首颗太阳探测科学技术试验卫星。', 'sunsat', 'sun', C + 'n6758823/n6758838/c6812709/content.html'],
  ['2022-12-31', 'cn', 'man', '中国空间站全面建成', '“天和”“问天”“梦天”三个舱组成 T 字形，航天员长期驻留。', 'tiangong', 'earth', 'https://www.gov.cn/gongbao/content/2023/content_5736705.htm', '2022 年'],
  ['2022-10-09', 'cn', 'look', '“夸父一号”发射', '综合性太阳探测卫星，观测太阳活动。', 'sunsat2', 'sun', 'https://www.cas.cn/zt/kjzt/cxcg/kfyh/kfyhmtyh/202210/t20221009_4850274.shtml'],
  ['2024-06-25', 'cn', 'moon', '人类首次从月背采样返回', '“嫦娥六号”带回 1935.3 克月球背面的样品。', 'sampler', 'moonFar', C + 'n6758823/n6758844/n10518102/n10518157/c10570600/content.html'],
  ['2025-05-29', 'cn', 'planet', '“天问二号”发射', '前往小行星 2016HO3 采样，2026 年 12 月首次采样成功。', 'tianwen2', 'asteroid', 'http://english.news.cn/20250529/60abb91bc07b4e26bbd5b2129ccf084c/c.html'],
  ['2026-11-25', 'cn', 'man', '“神舟二十四号”发射', '送来第一位进驻中国空间站的外籍航天员。', 'shenzhou', 'earth', 'https://www.news.cn/tech/20261125/d46374e7422e4d9a9c04213487f8ef32/c.html'],
].map(([t, who, kind, title, text, model, bg, src, show]) => { const [y, m, d] = t.split('-').map(Number); return { t, y, who, kind, title, text, model, bg, src, show: show || `${y} 年 ${m} 月 ${d} 日`, at: y + (Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) }; });
export const listOf = (who) => EVENTS.filter((e) => e.who === who).sort((a, b) => a.at - b.at);
/** 时间轴上的点：横向按真实年份，挨得太近的往上叠。gap：同一层最少隔几年 */
export function stack(list, gap) { const last = []; return list.map((e) => { let k = 0; while (last[k] !== undefined && e.at - last[k] < gap) k++; last[k] = e.at; return k; }); }
/** 太空探索的意义（课本的五条），各配一个例子 */
export const MEANING = [
  ['推动科技进步', '卫星导航、天气预报，都用上了太空技术。', 'beidou', 'earth'],
  ['促进新资源开发', '月球和小行星上，也可能有能利用的资源。', 'sampler', 'moonGround'],
  ['了解宇宙的起源与演化，探索生命的起源', '望远镜能看到非常遥远的星系；火星车在火星上寻找生命存在过的线索。', 'webb', 'deep'],
  ['认识宇宙环境对地球的影响', '太阳活动强烈时，会影响地球上的通信。', 'sunsat2', 'sun'],
  ['更好地保护地球家园', '从太空观察云、海洋和森林，能及时发现地球的变化。', 'watcher', 'earth'],
];
