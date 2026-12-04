import { formatTime } from "../utils/statistics";

/**
 * 检测结果概览（右栏区域③）：四张等宽指标卡。
 * 空数据(未分析)显示 "-" 占位，绝不编造数字。
 */
export default function OverviewCards({ overview }) {
  const cards = [
    {
      icon: "🎞️", color: "#3b82f6", name: "总帧数", unit: "帧",
      value: overview ? overview.totalFrames.toLocaleString() : "-",
    },
    {
      icon: "🎯", color: "#22c55e", name: "累计检测次数", unit: "次",
      value: overview ? overview.totalDetections.toLocaleString() : "-",
    },
    {
      icon: "📐", color: "#a855f7", name: "平均置信度", unit: "",
      value: overview && overview.totalDetections > 0 ? overview.avgConf.toFixed(2) : "-",
    },
    {
      icon: "⏱️", color: "#f97316", name: "处理时长", unit: "秒",
      value: overview ? String(overview.elapsed) : "-",
    },
  ];

  return (
    <div className="card overview-card" id="stats-area">
      <div className="card-title"><span className="title-icon">📊</span>检测结果概览</div>
      <div className="overview-grid">
        {cards.map((c) => (
          <div className="metric-card" key={c.name}>
            <span className="metric-icon" style={{ color: c.color }}>{c.icon}</span>
            <div>
              <div className="metric-name">{c.name}</div>
              <div className="metric-value">
                {c.value}
                {c.value !== "-" && <span className="metric-unit">{c.unit}</span>}
              </div>
            </div>
          </div>
        ))}
      </div>
      {/* 占位说明：未分析时的友好提示（有数据时隐藏） */}
      {!overview && <div className="overview-hint">完成 AI 分析后这里将显示真实统计指标（当前时间 {formatTime(0)}）</div>}
    </div>
  );
}
