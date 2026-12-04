import { useEffect, useRef } from "react";
import * as echarts from "echarts";

/**
 * ECharts 通用组件：负责实例的创建/销毁/尺寸自适应。
 * 三个图表组件只传 option，不重复写生命周期代码。
 */
export default function BaseChart({ option, style }) {
  const domRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    const chart = echarts.init(domRef.current);
    chartRef.current = chart;
    // 容器尺寸变化时让图表重绘（响应式布局必需）
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(domRef.current);
    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, []);

  useEffect(() => {
    if (chartRef.current && option) chartRef.current.setOption(option, true);
  }, [option]);

  return <div ref={domRef} style={{ width: "100%", height: "100%", ...style }} />;
}
