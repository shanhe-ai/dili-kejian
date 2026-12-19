"""把 NOAA 台站资料算成 data.js 里的数字，直接打印。只用标准库。
用法：python -I stations.py CRN逐时文件目录 GHCN-Monthly降水文件目录
  CRN：USCRN hourly02，IL_Champaign_9_SW，2011—2020 年，每年一个 .txt
  GHCN-Monthly v4 降水：CHM00054511.csv（北京）、USW00094728.csv（纽约中央公园）
"""
import glob, os, sys

day = {h: [] for h in range(24)}
for f in glob.glob(os.path.join(sys.argv[1], "*.txt")):
    for line in open(f):
        c = line.split(); t = float(c[8])  # 当地标准时，该整点前 5 分钟的平均气温
        if c[3][4:6] == "07" and t > -90: day[int(c[4][:2])].append(t)
print("DAY", [round(sum(v) / len(v), 1) for v in day.values()])

BAD = {("CHM00054511", "201501"), ("CHM00054511", "201510")}  # 3270 毫米和 329 毫米，明显录错
for name in ("CHM00054511", "USW00094728"):
    m = {k: [] for k in range(1, 13)}
    for line in open(os.path.join(sys.argv[2], name + ".csv")):
        c = [x.strip() for x in line.split(",")]; ym = c[-6]; v = float(c[-5])
        if "199101" <= ym <= "202012" and v > -9999 and (name, ym) not in BAD: m[int(ym[4:])].append(max(v, 0) / 10)  # -1 是微量，按 0 算
    r = [round(sum(v) / len(v), 1) for v in m.values()]; print(name, r, round(sum(r)), [len(v) for v in m.values()])
