/**
 * 统计模块：纯函数，输入检测结果JSON，输出各图表/指标卡需要的数据。
 * 指标卡、柱状图、饼图、折线图全部消费这里的输出 → 数字永远一致。
 *
 * 统计口径（阶段0定稿）：
 * - 类别计数/总检测次数 = 所有帧的检测框数量累加（帧级口径，非去重）
 * - 平均置信度 = 所有检测框置信度的算术平均
 * - 每秒趋势 = 对应秒区间内检测框数量之和
 */

export const CLASSES = ["person", "car", "bus", "truck", "bicycle", "motorcycle"];

export const CLASS_NAMES = {
  person: "行人",
  car: "汽车",
  bus: "公交车",
  truck: "卡车",
  bicycle: "自行车",
  motorcycle: "摩托车",
};

/** 六类固定配色（检测框与图表保持一致） */
export const CLASS_COLORS = {
  person: "#22c55e",
  car: "#3b82f6",
  bus: "#ef4444",
  truck: "#a855f7",
  bicycle: "#f97316",
  motorcycle: "#eab308",
};

/** 指标卡数据 */
export function computeOverview(result) {
  const frames = result?.frames ?? [];
  let totalDetections = 0;
  let confSum = 0;
  for (const f of frames) {
    for (const d of f.detections) {
      totalDetections += 1;
      confSum += d.conf;
    }
  }
  return {
    totalFrames: result?.video_info?.total_frames ?? 0,
    totalDetections,
    avgConf: totalDetections > 0 ? confSum / totalDetections : 0,
    elapsed: result?.elapsed_seconds ?? 0,
  };
}

/** 柱状图/饼图数据：六类固定顺序，未检出的类别为0 */
export function computeClassCounts(result) {
  const counts = Object.fromEntries(CLASSES.map((c) => [c, 0]));
  for (const f of result?.frames ?? []) {
    for (const d of f.detections) {
      if (d.class in counts) counts[d.class] += 1;
    }
  }
  return counts; // {person: 120, car: 0, ...}
}

/**
 * 折线图数据：把每帧检测数聚合到对应秒区间。
 * 返回数组，下标=秒，值=该秒内检测框总数；无检测的秒为0。
 */
export function computeTimeline(result) {
  const duration = result?.video_info?.duration ?? 0;
  const seconds = Math.max(1, Math.ceil(duration));
  const arr = new Array(seconds).fill(0);
  for (const f of result?.frames ?? []) {
    const sec = Math.floor(f.timestamp);
    if (sec >= 0 && sec < seconds) arr[sec] += f.detections.length;
  }
  return arr;
}

/** 时间格式化 66.4秒 -> "01:06" */
export function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
