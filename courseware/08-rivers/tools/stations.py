"""武汉、北京 1991—2020 年各月平均降水量（毫米）。
用法：先下载两个文件到任意文件夹，再运行 python3 stations.py 那个文件夹
  https://www.ncei.noaa.gov/data/ghcnm/v4/precipitation/access/CHM00054511.csv   北京
  https://www.ncei.noaa.gov/data/ghcnm/v4/precipitation/access/CHM00057494.csv   武汉
结果写在 ../calc.js 的 BEIJING 和 WUHAN。"""
import os, sys

# 明显录错的月份（例如武汉 2015 年 1 月记成 3306 毫米），不参加平均
BAD = {('CHM00057494', '201501'), ('CHM00054511', '201501'), ('CHM00054511', '201510')}
for sid in ('CHM00054511', 'CHM00057494'):
    months = {k: [] for k in range(1, 13)}
    with open(os.path.join(sys.argv[1], sid + '.csv')) as f:
        for line in f:
            c = [x.strip() for x in line.split(',')]
            ym, v = c[-6], float(c[-5])  # 年月；降水量，单位 0.1 毫米，−1 表示微量
            if '199101' <= ym <= '202012' and v > -9999 and (sid, ym) not in BAD:
                months[int(ym[4:])].append(max(v, 0) / 10)
    mean = [round(sum(v) / len(v), 1) for v in months.values()]
    print(sid, mean, '全年', round(sum(mean)), '各月年数', [len(v) for v in months.values()])
