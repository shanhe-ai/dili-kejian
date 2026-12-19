// 地震预警的计算（示意）：地震波每秒走 3.5 千米，地震发生后 7 秒发出预警，电波的传播时间忽略不计。
// 各地监测台站疏密不同，盲区没有统一数字；这里取 7 秒，盲区约 25 千米，落在公开资料说的 20—30 千米之间。
export const V = 3.5, ISSUE = 7;
export const arrive = (km) => km / V; // 地震波到达，秒
export const lead = (km) => arrive(km) - ISSUE; // 预警比震动早多少秒，负数就是来不及
export const BLIND = V * ISSUE; // 千米
