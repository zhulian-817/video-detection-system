import BaseChart from "./BaseChart";
import { CLASSES, CLASS_NAMES, CLASS_COLORS } from "../utils/statistics";

/**
 * 类别占比：环形饼图（右栏区域⑤）
 * 数据与柱状图同源（同一个counts）；总数为0时显示空状态。
 */
export default function CategoryPieChart({ counts }) {
  const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : 0;

  const option = {
    tooltip: { trigger: "item", formatter: "{b}: {c}次 ({d}%)" },
    legend: {
      orient: "vertical",
      right: 0,
      top: "center",
      itemWidth: 12,
      itemHeight: 12,
      textStyle: { color: "#475569", fontSize: 11 },
      // 图例显示 中文+百分比（legend传回的是中文名，需反查英文key）
      formatter: (name) => {
        const en = Object.keys(CLASS_NAMES).find((k) => CLASS_NAMES[k] === name);
        const v = counts?.[en] ?? 0;
        const p = total > 0 ? ((v / total) * 100).toFixed(1) : "0.0";
        return `${name}  ${p}%`;
      },
    },
    series: [
      {
        type: "pie",
        radius: ["52%", "78%"],
        center: ["32%", "50%"],
        avoidLabelOverlap: true,
        itemStyle: { borderColor: "#fff", borderWidth: 2, borderRadius: 4 },
        label: { show: false },
        // 中心显示总检测次数
        graphic: [
          {
            type: "text", left: "32%", top: "46%", textAlign: "center",
            style: { text: String(total), fill: "#1e3a8a", font: "bold 22px sans-serif" },
          },
          {
            type: "text", left: "32%", top: "56%", textAlign: "center",
            style: { text: "总检测次数", fill: "#94a3b8", font: "11px sans-serif" },
          },
        ],
        data: CLASSES.map((c) => ({
          name: CLASS_NAMES[c],
          value: counts ? counts[c] : 0,
          itemStyle: { color: CLASS_COLORS[c] },
        })),
      },
    ],
  };

  return (
    <div className="card chart-card">
      <div className="card-title"><span className="title-icon">🥧</span>类别占比</div>
      <div className="chart-body">
        {total === 0 ? (
          <div className="chart-empty">暂无检测数据</div>
        ) : (
          <BaseChart option={option} />
        )}
      </div>
    </div>
  );
}
