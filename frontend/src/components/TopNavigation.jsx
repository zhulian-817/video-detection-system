import { useState } from "react";

/**
 * 顶部导航栏：品牌 | 菜单（锚点滚动）| 用户区（静态）
 */
const MENU = [
  { key: "home", label: "首页", target: "top", icon: "🏠" },
  { key: "detect", label: "检测分析", target: "detect-area", icon: "🔍" },
  { key: "stats", label: "统计可视化", target: "stats-area", icon: "📊" },
];

export default function TopNavigation() {
  const [active, setActive] = useState("home");

  const jump = (item) => {
    setActive(item.key);
    const el = document.getElementById(item.target);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <header className="navbar">
      <div className="navbar-brand" onClick={() => jump(MENU[0])}>
        <span className="brand-icon">🎥</span>
        <span className="brand-title">AI视频目标检测与统计可视分析系统</span>
      </div>
      <nav className="navbar-menu">
        {MENU.map((m) => (
          <button
            key={m.key}
            className={`menu-item ${active === m.key ? "active" : ""}`}
            onClick={() => jump(m)}
          >
            <span>{m.icon}</span> {m.label}
          </button>
        ))}
      </nav>
      <div className="navbar-user">
        <span className="avatar">👨‍🎓</span>
        <span className="username">学生用户</span>
        <span className="caret">▾</span>
      </div>
    </header>
  );
}
