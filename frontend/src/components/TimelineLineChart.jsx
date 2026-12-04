import BaseChart from "./BaseChart";

/**
 * 目标数量随时间变化：折线图（右栏区域⑥）
 * 横轴=秒，纵轴=该秒区间内的检测框数量（帧级累加口径，非去重）。
 */
export default function TimelineLineChart({ perSecond }) {
  const data = perSecond ?? [];
  const option = {
    grid: { left: 8, right: 16, top: 30, bottom: 0, containLabel: true },
    tooltip: {
      trigger: "axis",
      formatter: (params) => {
        const p = params[0];
        return `第 ${p.dataIndex + 1} 秒：${p.value} 次检测`;
      },
    },
    xAxis: {
      type: "category",
      name: "秒",
      nameLocation: "end",
      data: data.map((_, i) => i + 1),
      boundaryGap: false,
      axisLabel: { color: "#64748b", fontSize: 10 },
      axisLine: { lineStyle: { color: "#dbe4f0" } },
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
        name: "检测目标数量",
        type: "line",
        data,
        smooth: true,
        symbol: "circle",
        symbolSize: 5,
        lineStyle: { color: "#3b82f6", width: 2.5 },
        itemStyle: { color: "#3b82f6" },
        areaStyle: {
          color: {
            type: "linear", x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: "rgba(59,130,246,0.25)" },
              { offset: 1, color: "rgba(59,130,246,0.02)" },
            ],
          },
        },
      },
    ],
  };

  return (
    <div className="card chart-card timeline-chart-card">
      <div className="card-title">
        <span className="title-icon">📈</span>目标数量随时间变化
        <span className="title-legend">● 检测目标数量</span>
      </div>
      <div className="chart-body">
        {data.length === 0 ? (
          <div className="chart-empty">暂无检测数据</div>
        ) : (
          <BaseChart option={option} />
        )}
      </div>
    </div>
  );
}
