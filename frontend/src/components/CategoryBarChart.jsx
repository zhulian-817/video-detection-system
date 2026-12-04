import BaseChart from "./BaseChart";
import { CLASSES, CLASS_NAMES, CLASS_COLORS } from "../utils/statistics";

/**
 * 目标类别统计：柱状图（右栏区域④）
 * 六类固定显示，未检出的类别为0；数据与饼图同源。
 */
export default function CategoryBarChart({ counts }) {
  const option = {
    grid: { left: 8, right: 12, top: 30, bottom: 0, containLabel: true },
    tooltip: { trigger: "axis" },
    xAxis: {
      type: "category",
      data: CLASSES.map((c) => CLASS_NAMES[c]),
      axisLabel: { color: "#64748b", fontSize: 11 },
      axisLine: { lineStyle: { color: "#dbe4f0" } },
      axisTick: { show: false },
    },
    yAxis: {
      type: "value",
      name: "检测次数",
      nameTextStyle: { color: "#94a3b8" },
      axisLabel: { color: "#64748b" },
      splitLine: { lineStyle: { color: "#e8eef7" } },
    },
    series: [
      {
        type: "bar",
        barWidth: "55%",
        data: CLASSES.map((c) => ({
          value: counts ? counts[c] : 0,
          itemStyle: { color: CLASS_COLORS[c], borderRadius: [4, 4, 0, 0] },
        })),
        label: { show: true, position: "top", color: "#334155", fontSize: 11 },
      },
    ],
  };

  return (
    <div className="card chart-card">
      <div className="card-title"><span className="title-icon">📊</span>目标类别统计</div>
      <div className="chart-body"><BaseChart option={option} /></div>
    </div>
  );
}
