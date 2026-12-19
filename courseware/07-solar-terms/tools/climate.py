#!/usr/bin/env python3
"""郑州 1991—2020 年：各月、各节气期间的平均气温和降水量，生成 ../climate.js。
用法：python3 -I climate.py CHM00057083.dly（NOAA GHCN-Daily，网址见 ../assets/SOURCES.md） 逐月降水.csv（GHCN-Monthly v4）
节气期间：从节气当天到下一个节气的前一天。
降水：2013—2019 年的原始资料只登记有雨的日子，缺的日子按无雨处理；逐日值大于同月逐月总量的视为录入错误，剔除；
然后把这七年每个月的逐日值按同一比例缩放，使合计等于 GHCN-Monthly 的月总量。剔除后一天也不剩、月总量又不是 0 的月份，把月总量平均分到每一天。"""
import sys, re, csv, json, calendar, datetime, collections, pathlib
here = pathlib.Path(__file__).resolve().parent.parent
T = [(n, int(m), int(d)) for n, m, d in re.findall(r"\['(..)', (\d+), (\d+), '", (here / 'terms.js').read_text('utf-8'))]
assert len(T) == 24
monthly = {}
for r in csv.reader(open(sys.argv[2])):
    ym, v = r[5].strip(), int(r[6])
    if v >= 0: monthly[int(ym[:4]), int(ym[4:6])] = v / 10
temp, rain, drop, wetdays = collections.defaultdict(list), collections.defaultdict(float), [], {}
days = [datetime.date(2001, 1, 1) + datetime.timedelta(i) for i in range(365)]
for l in open(sys.argv[1]):
    y, m, e = int(l[11:15]), int(l[15:17]), l[17:21]
    if not 1991 <= y <= 2020 or e not in ('TAVG', 'PRCP'): continue
    for k in range(31):
        v, q = int(l[21 + 8 * k:26 + 8 * k]), l[27 + 8 * k]
        if v == -9999 or q != ' ': continue
        key = (m, k + 1)
        if e == 'TAVG': temp[key].append(v / 10)
        else:
            if (y, m) in monthly and v / 10 > monthly[y, m] * 1.1 + 1: drop.append((y, m, k + 1, v / 10, monthly[y, m])); continue
            wetdays[datetime.date(y, m, k + 1)] = v / 10
log = []
for y in range(2013, 2020):
    for m in range(1, 13):
        ds, want = [d for d in wetdays if (d.year, d.month) == (y, m)], monthly.get((y, m))
        have = sum(wetdays[d] for d in ds)
        if want is None: log.append((y, m, '没有月总量，不校正', round(have, 1))); continue
        if have > 0:
            for d in ds: wetdays[d] *= want / have
        elif want > 0:
            n = calendar.monthrange(y, m)[1]
            for k in range(n): wetdays[datetime.date(y, m, k + 1)] = want / n
            log.append((y, m, '逐日没有雨，月总量平均分', want))
for d, v in wetdays.items(): rain[d.month, d.day] += v
def window(i):
    a, (_, m, d) = datetime.date(2001, T[i][1], T[i][2]), T[(i + 1) % 24]
    b = datetime.date(2001, m, d)
    if b <= a: b = b.replace(year=2002)
    return [((a + datetime.timedelta(j)).month, (a + datetime.timedelta(j)).day) for j in range((b - a).days)]
mean = lambda ks: round(sum(sum(temp[k]) for k in ks) / sum(len(temp[k]) for k in ks), 1)
wet = lambda ks: round(sum(rain[k] for k in ks) / 30, 1)
W = [window(i) for i in range(24)]
MM = [[(d.month, d.day) for d in days if d.month == m] for m in range(1, 13)]
MM[1].append((2, 29))
daily = [sum(temp[d.month, d.day]) / len(temp[d.month, d.day]) for d in days]
smooth = [sum(daily[(i + j) % 365] for j in range(-7, 8)) / 15 for i in range(365)]
out = dict(termT=[mean(w) for w in W], termP=[wet(w) for w in W], monthT=[mean(w) for w in MM], monthP=[wet(w) for w in MM])
hot, cold = days[smooth.index(max(smooth))], days[smooth.index(min(smooth))]
js = '// 由 tools/climate.py 生成，不要手改。郑州（34.7°N，113.7°E）1991—2020 年平均。资料：NOAA GHCN-Daily，处理方法见 assets/SOURCES.md。\n'
js += '/** 各节气期间（从当天到下一个节气前一天）的平均气温 ℃、降水量 毫米，从立春起 */\n'
js += f"export const TERM_T = {json.dumps(out['termT'])};\nexport const TERM_P = {json.dumps(out['termP'])};\n/** 各月平均气温、降水量 */\nexport const MONTH_T = {json.dumps(out['monthT'])};\nexport const MONTH_P = {json.dumps(out['monthP'])};\n"
js += f"/** 15 天滑动平均最高、最低的日子 */\nexport const HOTTEST = [{hot.month}, {hot.day}], COLDEST = [{cold.month}, {cold.day}];\n"
(here / 'climate.js').write_text(js, 'utf-8')
print(js); print('剔除', drop); print('特殊月份', log); print('年降水', sum(out['monthP']), 'GHCN-M', round(sum(sum(v for (y, m), v in monthly.items() if m == k and 1991 <= y <= 2020) / max(1, sum(1 for (y, m) in monthly if m == k and 1991 <= y <= 2020)) for k in range(1, 13)), 1))
for (n, *_), w, t, p in zip(T, W, out['termT'], out['termP']): print(n, len(w), t, p, round(p / len(w), 2))
