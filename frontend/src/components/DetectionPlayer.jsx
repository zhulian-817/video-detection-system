import { useEffect, useRef, useCallback } from "react";
import { CLASS_COLORS } from "../utils/statistics";

/**
 * 视频播放器（左栏区域②）：<video> + 叠加 Canvas 检测框。
 *
 * 【零坐标换算原理】（阶段0 v2定稿，杜绝框偏移）：
 * - Canvas 的 width/height 属性 = video.videoWidth / videoHeight（视频原始像素）
 * - Canvas 的 CSS 尺寸 = 与 video 完全相同的显示区域（absolute铺满）
 * - 检测框 bbox 就是视频原始像素坐标 → 直接画，不做任何换算
 * - 浏览器把两者按同一比例缩放到屏幕 → 框必然对齐目标
 *
 * 【帧同步】优先 requestVideoFrameCallback（每渲染一帧回调一次），
 * 不支持时降级 requestAnimationFrame；seeked/暂停也重绘。
 */
export default function DetectionPlayer({ videoUrl, result, onTimeUpdate }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const frames = result?.frames; // 未完成分析时为 undefined，播放器正常播但绝不伪造框

  /** 二分查找：timestamp 已升序，找最接近当前时间的帧 */
  const findFrame = useCallback((t) => {
    if (!frames?.length) return null;
    let lo = 0,
      hi = frames.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (frames[mid].timestamp < t) lo = mid + 1;
      else hi = mid;
    }
    // lo 是第一个 timestamp >= t 的帧，和前一帧比较谁更近
    if (lo > 0 && t - frames[lo - 1].timestamp <= frames[lo].timestamp - t) {
      return frames[lo - 1];
    }
    return frames[lo];
  }, [frames]);

  /** 把当前帧的检测框画到 canvas（先清空，避免残留旧框） */
  const draw = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!frames) return; // 没有检测结果：保持空白画布

    const frame = findFrame(video.currentTime);
    if (!frame) return;
    // 字号/线宽基于视频原始像素，大视频(1080p+)会自动显得合适
    ctx.font = "bold 16px sans-serif";
    ctx.lineWidth = 2;
    for (const det of frame.detections) {
      const [x1, y1, x2, y2] = det.bbox;
      const color = CLASS_COLORS[det.class] || "#3b82f6";
      ctx.strokeStyle = color;
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
      // 标签：类别+置信度，框上方放不下时挪到框内底部
      const label = `${det.class} ${det.conf.toFixed(2)}`;
      const tw = ctx.measureText(label).width;
      const labelY = y1 >= 22 ? y1 - 20 : Math.min(y2, canvas.height - 2);
      ctx.fillStyle = color;
      ctx.fillRect(x1, labelY, tw + 10, 20);
      ctx.fillStyle = "#fff";
      ctx.fillText(label, x1 + 5, labelY + 15);
    }
  }, [frames, findFrame]);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    if (!videoUrl) return;

    let stopped = false;
    let rvfcId = 0;
    let rafId = 0;

    // ① 视频元数据加载完成 → 初始化 canvas 内部分辨率（关键！）
    const onLoadedMeta = () => {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      draw();
    };
    // ② 拖动进度条/跳转后重绘（rVFC只在播放新帧时触发）
    const onSeeked = () => draw();

    const schedule = () => {
      if (stopped) return;
      if ("requestVideoFrameCallback" in video) {
        rvfcId = video.requestVideoFrameCallback(() => {
          if (stopped) return;
          draw();
          schedule();
        });
      } else {
        // 降级：rAF 每帧重绘（简单可靠，性能足够）
        rafId = requestAnimationFrame(function loop() {
          if (stopped) return;
          draw();
          rafId = requestAnimationFrame(loop);
        });
      }
    };

    video.addEventListener("loadedmetadata", onLoadedMeta);
    video.addEventListener("seeked", onSeeked);
    if (frames) schedule();

    // ③ 清理：取消回调 + 移除监听（防止内存泄漏/重复执行）
    return () => {
      stopped = true;
      if (rvfcId && video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(rvfcId);
      cancelAnimationFrame(rafId);
      video.removeEventListener("loadedmetadata", onLoadedMeta);
      video.removeEventListener("seeked", onSeeked);
    };
  }, [videoUrl, frames, draw]);

  return (
    <div className="player-box">
      {videoUrl ? (
        <div className="player-container">
          {/* video 用自然宽高比撑起容器；canvas 铺满同一区域，pointer-events:none 不挡控制条 */}
          <video
            ref={videoRef}
            src={videoUrl}
            controls
            preload="metadata"
            className="player-video"
            onTimeUpdate={(e) => onTimeUpdate?.(e.target.currentTime)} // 供底部时间轴联动
          />
          <canvas ref={canvasRef} className="player-canvas" />
        </div>
      ) : (
        <div className="player-placeholder">
          <span className="placeholder-icon">📺</span>
          <p>上传视频后将在这里播放</p>
          <p className="sub">AI 分析完成后，播放时自动叠加目标检测框</p>
        </div>
      )}
    </div>
  );
}
